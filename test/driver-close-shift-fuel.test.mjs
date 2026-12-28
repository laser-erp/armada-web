/**
 * Закрытие смены /v,/o («Закрыть смену»): «Заправляли машину после последнего заказа?» → цена → литры → «Залили до полного бака?» → одометр стоянки.
 * Запись — в последний закрытый заказ смены (добавляя к его топливу), без заказов — в смену; shift.fuelLiters (утренняя ЕТО) не затирается.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { closedOrder, ready, tick, fuelScreenRecords, WP } from './driver-close-shift-fuel-harness.mjs';
import { driverCabinetBlockPaths } from './driver-cabinet-harness.mjs';

test('Да: вопрос → цена → литры → «до полного?» → одометр; запись добавляется к последнему заказу, смена закрыта', async () => {
  const old = closedOrder({ id: 'ord-cf-old', sequentialNumber: 40, closedAt: '2026-12-28T08:00:00.000Z', fuelLiters: 10, fuelPricePerLiter: 80, fuelTotalCost: 800 });
  const last = closedOrder();
  const sb = await ready([old, last]);
  const shiftId = sb.state.shift.id;

  sb.startCloseShift();
  assert.equal(sb.state.orderStep, 'closeShiftFuelAsk');
  assert.match(sb.closeShiftFuelQuestionHtml('closeShiftFuelAsk'), /Заправляли машину после последнего заказа\?/);
  assert.equal(sb.state.shift.messages.at(-1).text, 'Заправляли машину после последнего заказа?');

  sb.answerYesNo(true);
  assert.equal(sb.state.orderStep, 'closeShiftFuelPrice');
  assert.equal(sb.driverNumInputAriaLabel(), 'Стоимость литра, ₽');
  sb.__numEl.value = '0';
  sb.submitNumber();
  assert.match(sb.state.error, /стоимость литра/i);
  assert.equal(sb.state.orderStep, 'closeShiftFuelPrice');
  assert.equal(sb.state.draft.closeShiftFuel.priceRaw, '0');
  assert.match(sb.closeShiftFuelInputHtml('closeShiftFuelPrice'), /value="0"/);

  sb.__numEl.value = '56,5';
  sb.submitNumber();
  assert.equal(sb.state.error, '');
  assert.equal(sb.state.draft.closeShiftFuel.price, 56.5);
  assert.equal(sb.state.orderStep, 'closeShiftFuelLiters');
  assert.equal(sb.driverNumInputAriaLabel(), 'Сколько литров заправили?');
  sb.__numEl.value = '0';
  sb.submitNumber();
  assert.match(sb.state.error, /литров/i);
  assert.equal(sb.state.orderStep, 'closeShiftFuelLiters');
  assert.equal(sb.state.draft.closeShiftFuel.litersRaw, '0');

  sb.__numEl.value = '30';
  sb.submitNumber();
  assert.equal(sb.state.orderStep, 'closeShiftFuelFull');
  assert.match(sb.closeShiftFuelQuestionHtml('closeShiftFuelFull'), /Залили до полного бака\?/);
  sb.answerYesNo(true);
  assert.equal(sb.state.orderStep, 'closeShiftParking');
  assert.equal(sb.state.draft.closeShiftFuel.full, true);

  sb.__numEl.value = '100080';
  sb.submitNumber();
  await tick();
  assert.equal(sb.state.error, '');
  const stored = sb.state.shifts.find((s) => s.id === shiftId);
  assert.ok(stored.endedAt, 'смена закрыта');

  const got = sb.state.orders.find((o) => o.id === 'ord-cf-last');
  const untouched = sb.state.orders.find((o) => o.id === 'ord-cf-old');
  assert.equal(untouched.fuelLiters, 10, 'ранний заказ не тронут');
  assert.equal(got.fuelLiters, 50);
  assert.equal(got.fuelTotalCost, 3295);
  assert.equal(got.fuelPricePerLiter, 65.9);
  assert.equal(got.refuelFull, true);
  assert.equal(got.refuelOdometer, 100080);
  assert.equal(got.refueled, true);
  assert.equal(got.fuelType, 'ДТ');
  assert.equal(stored.fuelLiters, 50, 'утренняя ЕТО-заправка смены не затёрта');
  assert.equal(stored.orders.find((o) => o.id === 'ord-cf-last').fuelLiters, 50, 'копия в смене обновлена');
  const rec = fuelScreenRecords(sb).find((r) => r.kind === 'заказ' && r.ref === '№41');
  assert.equal(rec.liters, 50);
  assert.equal(rec.sum, 3295);
  assert.equal(rec.odo, 100080);
});

test('Нет: сразу «Одометр на стоянке», заправка не пишется, смена закрывается', async () => {
  const sb = await ready([closedOrder()]);
  const shiftId = sb.state.shift.id;
  sb.startCloseShift();
  sb.answerYesNo(false);
  assert.equal(sb.state.orderStep, 'closeShiftParking');
  assert.match(sb.state.shift.messages.at(-1).text, /одометра по возвращении на стоянку/i);
  sb.__numEl.value = '100080';
  sb.submitNumber();
  await tick();
  assert.equal(sb.state.error, '');
  assert.ok(sb.state.shifts.find((s) => s.id === shiftId).endedAt);
  const o = sb.state.orders[0];
  assert.equal(o.fuelLiters, 20, 'топливо заказа не изменилось');
  assert.equal(o.fuelTotalCost, 1600);
  assert.equal(o.refuelOdometer, undefined);
  assert.equal(sb.state.draft.closeShiftFuel, undefined);
});

test('В смене нет заказов — заправка добавляется к смене (как бот в колонку K ЕТО)', async () => {
  const sb = await ready([]);
  const shiftId = sb.state.shift.id;
  sb.startCloseShift();
  sb.answerYesNo(true);
  sb.__numEl.value = '60';
  sb.submitNumber();
  sb.__numEl.value = '40';
  sb.submitNumber();
  sb.answerYesNo(false);
  sb.__numEl.value = '100090';
  sb.submitNumber();
  await tick();
  assert.equal(sb.state.error, '');
  const stored = sb.state.shifts.find((s) => s.id === shiftId);
  assert.ok(stored.endedAt);
  assert.equal(stored.fuelLiters, 90);
  assert.equal(stored.fuelTotalCost, 5200);
  assert.equal(stored.fuelPricePerLiter, 57.78);
  assert.equal(stored.refuelFull, false);
  assert.equal(stored.refuelOdometer, 100090);
  assert.equal(stored.etoRefueled, true);
  assert.equal(stored.fuelRemainingLiters, 90);
});

test('Сбой сохранения смены: повторное закрытие не добавляет заправку второй раз', async () => {
  const sb = await ready([closedOrder()]);
  const shiftId = sb.state.shift.id;
  let push = { ok: false, message: 'Нет связи' };
  sb.driverFlushPersistAndPushServer = async () => push;
  sb.startCloseShift();
  sb.answerYesNo(true);
  sb.__numEl.value = '50';
  sb.submitNumber();
  sb.__numEl.value = '10';
  sb.submitNumber();
  sb.answerYesNo(true);
  sb.__numEl.value = '100080';
  sb.submitNumber();
  await tick();
  assert.match(sb.state.error, /Нет связи/);
  assert.equal(sb.state.shift.endedAt, null, 'смена осталась открытой');
  assert.equal(sb.state.orders[0].fuelLiters, 30, 'заправка применена один раз');

  push = { ok: true };
  sb.__numEl.value = '100080';
  sb.submitNumber();
  await tick();
  assert.equal(sb.state.error, '');
  assert.ok(sb.state.shifts.find((s) => s.id === shiftId).endedAt, 'смена закрыта со второй попытки');
  assert.equal(sb.state.orders[0].fuelLiters, 30, 'повтор не задвоил литры');
  assert.equal(sb.state.orders[0].fuelTotalCost, 1600 + 500);
});

test('/v и /o используют общий поток: новый модуль в DRIVER_EMPLOYEE, driver.js на обоих входах', () => {
  const files = driverCabinetBlockPaths();
  assert.ok(files.includes('cabinets/driver-employee/blocks/driver-cabinet-part12-close-fuel.js'));
  const root = path.join(WP, 'cabinets/boot');
  for (const f of ['boot-driver.js', 'boot-owner.js']) {
    const src = readFileSync(path.join(root, f), 'utf8');
    assert.match(src, /'driver\.js'/, f + ' подключает общий кабинет водителя');
  }
});

