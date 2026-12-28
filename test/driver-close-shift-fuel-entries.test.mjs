/**
 * Второй вход закрытия смены: после закрытия заказа «Куда дальше?» → «На стоянку»/«Уже на стоянке».
 * Если askRefuel уже спрашивали в этом закрытии — не спрашиваем второй раз; иначе — тот же шаг, без дубля топлива.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { closedOrder, ready, tick } from './driver-close-shift-fuel-harness.mjs';

test('«Закрыть заказ → На стоянку»: askRefuel уже спрашивали — второй раз не спрашиваем, сразу одометр', async () => {
  const ord = closedOrder({ closedAt: null, status: 'in_progress', departOdometer: 100000, departAt: '2026-12-28T06:10:00.000Z', arrivedAt: '2026-12-28T07:00:00.000Z', loadedAt: '2026-12-28T07:30:00.000Z', loadedDepartAt: '2026-12-28T07:40:00.000Z', endOdometer: 100030, refueled: undefined, fuelLiters: null, fuelPricePerLiter: null, fuelTotalCost: null });
  const sb = await ready([ord]);
  sb.state.draft = { closingOrderId: ord.id, closeOdo: 100030, endAt: '2026-12-28T10:05:00.000Z' };
  sb.state.orderStep = 'askRefuel';
  sb.answerRefuel(false);
  assert.equal(sb.state.orderStep, 'postCloseWhere');
  assert.equal(sb.state.draft.closeRefuelAsked, true, 'след, что заправку спрашивали');
  sb.finishPostCloseWhere('parking');
  assert.equal(sb.state.orderStep, 'closeShiftParking');
  assert.equal(sb.state.shift.messages.some((m) => /Заправляли машину после последнего заказа/.test(m.text)), false);
  assert.equal(sb.state.draft.closeShiftSuggestOdo, 100030);
});

test('«Закрыть заказ → На стоянку»: заправку не спрашивали — вопрос задаётся и запись идёт в заказ', async () => {
  const ord = closedOrder({ closedAt: '2026-12-28T09:00:00.000Z' });
  const sb = await ready([ord]);
  const shiftId = sb.state.shift.id;
  sb.state.draft = { postCloseOrderId: ord.id, closeOdo: 100030 };
  sb.state.orderStep = 'postCloseWhere';
  sb.finishPostCloseWhere('parking');
  assert.equal(sb.state.orderStep, 'closeShiftFuelAsk');
  sb.answerYesNo(true);
  sb.__numEl.value = '60';
  sb.submitNumber();
  sb.__numEl.value = '25';
  sb.submitNumber();
  sb.answerYesNo(true);
  assert.equal(sb.state.orderStep, 'closeShiftParking');
  sb.__numEl.value = '100070';
  sb.submitNumber();
  await tick();
  assert.equal(sb.state.error, '');
  assert.ok(sb.state.shifts.find((s) => s.id === shiftId).endedAt);
  const got = sb.state.orders.find((o) => o.id === 'ord-cf-last');
  assert.equal(got.fuelLiters, 45);
  assert.equal(got.fuelTotalCost, 1600 + 1500);
  assert.equal(got.refuelOdometer, 100070);
});

test('«Закрыть заказ → Уже на стоянке»: заправку не спрашивали — вопрос, затем закрытие без одометра', async () => {
  const ord = closedOrder({ closedAt: '2026-12-28T09:00:00.000Z' });
  const sb = await ready([ord]);
  const shiftId = sb.state.shift.id;
  sb.state.draft = { postCloseOrderId: ord.id, closeOdo: 100030 };
  sb.state.orderStep = 'postCloseWhere';
  sb.finishPostCloseWhere('here');
  assert.equal(sb.state.orderStep, 'closeShiftFuelAsk');
  sb.answerYesNo(false);
  await tick();
  assert.equal(sb.state.error, '');
  assert.ok(sb.state.shifts.find((s) => s.id === shiftId).endedAt);
  assert.equal(sb.state.orders.find((o) => o.id === 'ord-cf-last').fuelLiters, 20, 'без «Да» топливо не добавилось');
});

test('«Закрыть заказ → На стоянку» после «Да» на закрытии заказа: литры/сумма не задваиваются', async () => {
  const ord = closedOrder({ closedAt: null, status: 'in_progress', departOdometer: 100000, departAt: '2026-12-28T06:10:00.000Z', arrivedAt: '2026-12-28T07:00:00.000Z', loadedAt: '2026-12-28T07:30:00.000Z', loadedDepartAt: '2026-12-28T07:40:00.000Z', endOdometer: 100030, refueled: undefined, fuelLiters: null, fuelPricePerLiter: null, fuelTotalCost: null });
  const sb = await ready([ord]);
  const shiftId = sb.state.shift.id;
  sb.state.draft = { closingOrderId: ord.id, closeOdo: 100030, endAt: '2026-12-28T10:05:00.000Z' };
  sb.state.orderStep = 'askRefuel';
  sb.answerRefuel(true);
  sb.__numEl.value = '70';
  sb.submitNumber();
  sb.__numEl.value = '15';
  sb.submitNumber();
  assert.equal(sb.state.orderStep, 'postCloseWhere');
  const closed = sb.state.orders.find((o) => o.id === 'ord-cf-last');
  assert.equal(closed.fuelLiters, 15);
  assert.equal(closed.fuelTotalCost, 1050);
  assert.equal(sb.state.draft.closeRefuelAsked, true);
  sb.finishPostCloseWhere('parking');
  assert.equal(sb.state.orderStep, 'closeShiftParking', 'второй раз не спрашиваем');
  sb.__numEl.value = '100080';
  sb.submitNumber();
  await tick();
  assert.equal(sb.state.error, '');
  assert.ok(sb.state.shifts.find((s) => s.id === shiftId).endedAt);
  const got = sb.state.orders.find((o) => o.id === 'ord-cf-last');
  assert.equal(got.fuelLiters, 15, 'литры не задвоены');
  assert.equal(got.fuelTotalCost, 1050, 'сумма не задвоена');
});
