/** 28.12.2026: «Топливо» (/a) — ручная заправка задним числом (форма, валидация, запись в заказ/смену,
 *  средняя цена, одометр, «до полного», без дублей, удаление, «Итог за дня»/расходы). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadF1KmSandbox } from './f1-km-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');

function closed(id, number, closedAt, extra = {}) {
  return {
    id, sequentialNumber: number, vehiclePlate: 'А111АА77', driverName: 'Иванов Иван', customer: 'ООО Ромашка',
    createdAt: '2026-12-28T06:00:00.000Z', closedAt, status: 'closed', date: '2026-12-28',
    fuelLiters: 20, fuelPricePerLiter: 80, fuelTotalCost: 1600, fuelType: 'ДТ', refueled: true,
    refuelFull: false, refuelOdometer: 100030, fuelRemainingLiters: 50, ...extra,
  };
}
function makeSb(orders = [], shifts = []) {
  let n = 0;
  const sb = {
    console, Math, JSON, Object, Array, String, Number, Date, Set, Map, Promise, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite,
    state: { orders, shifts },
    round2: (v) => Math.round(Number(v) * 100) / 100,
    esc: (v) => String(v == null ? '' : v),
    uuid: () => 'e' + (++n),
    currentAdmin: { name: 'Тест' },
    window: {},
    document: { getElementById: () => null },
  };
  vm.runInNewContext(read('core/order/order-money-check.js'), sb, { filename: 'order-money-check.js' });
  vm.runInNewContext(read('fuel/fuel-manual-add.js'), sb, { filename: 'fuel-manual-add.js' });
  vm.runInNewContext(read('fuel/fuel-manual-form.js'), sb, { filename: 'fuel-manual-form.js' });
  vm.runInNewContext(read('fuel/fuel-screen.js'), sb, { filename: 'fuel-screen.js' });
  return sb;
}
const parse = (sb, over = {}) => sb.fuelManualParse({
  liters: '30,5', price: '56,5', full: true, odometer: '100080', date: '2026-12-28', ...over,
});

test('цели: по умолчанию последний закрытый заказ; отменённые и смена с заказами не предлагаются', () => {
  const old = closed('o-old', 40, '2026-12-28T08:00:00.000Z');
  const last = closed('o-last', 41, '2026-12-28T10:00:00.000Z');
  const cancel = closed('o-cancel', 42, '2026-12-28T11:00:00.000Z', { cancelledAt: '2026-12-28T11:30:00.000Z' });
  const sb = makeSb([old, last, cancel], [
    { id: 's-with', startedAt: '2026-12-28T05:00:00Z', endedAt: '2026-12-28T15:00:00Z', orders: [old] },
    { id: 's-empty', startedAt: '2026-12-28T05:00:00Z', endedAt: '2026-12-28T15:00:00Z', orders: [] },
    { id: 's-open', startedAt: '2026-12-28T05:00:00Z', orders: [] },
  ]);
  const keys = sb.fuelManualTargets().map((t) => t.key);
  assert.equal(keys[0], 'order:o-last', 'последний закрытый');
  assert.ok(!keys.includes('order:o-cancel'));
  assert.ok(keys.includes('shift:s-empty'));
  assert.ok(!keys.includes('shift:s-with'), 'смена с заказами — пишем в заказ');
  assert.ok(!keys.includes('shift:s-open'), 'открытая смена не цель');
});

test('валидация: запятая/точка, > 0, дата, одометр; ошибка и введённое не теряются в форме', () => {
  const sb = makeSb([closed('o1', 41, '2026-12-28T10:00:00.000Z')]);
  const ok = parse(sb, { liters: '40,5', price: '56.5', odometer: '100080' });
  assert.equal(ok.ok, true);
  assert.equal(ok.liters, 40.5);
  assert.equal(ok.price, 56.5);
  assert.match(parse(sb, { liters: '0' }).error, /литров/);
  assert.match(parse(sb, { price: '-5' }).error, /цену/);
  assert.match(parse(sb, { price: 'abc' }).error, /цену/);
  assert.match(parse(sb, { odometer: 'много' }).error, /Одометр/);
  assert.match(parse(sb, { date: '' }).error, /дату/);
  vm.runInNewContext("FUEL_MANUAL_UI.liters='0';FUEL_MANUAL_UI.price='56';FUEL_MANUAL_UI.odometer='100080';FUEL_MANUAL_UI.date='2026-12-28';FUEL_MANUAL_UI.error='Введите количество литров числом больше 0';", sb);
  const t = sb.fuelManualTargets()[0];
  const html = sb.fuelManualFormHtml([t], t);
  assert.match(html, /id="fuel-add-liters"[^>]*value="0"/, 'введённые литры остались');
  assert.match(html, /id="fuel-add-search"/);
  assert.match(html, /id="fuel-add-full"/);
  assert.match(html, /id="fuel-add-error"[^>]*>Введите количество литров/);
  assert.match(html, /id="fuel-add-date"[^>]*value="2026-12-28"/);
});

test('запись в заказ: литры/сумма/средняя/одометр/«до полного»/остаток, дубль отклоняется, старый заказ не тронут', () => {
  const old = closed('o-old', 40, '2026-12-28T08:00:00.000Z');
  const last = closed('o-last', 41, '2026-12-28T10:00:00.000Z');
  const sb = makeSb([old, last]);
  const p = parse(sb);
  const r = sb.fuelManualApply(last, 'order', p);
  assert.equal(r.ok, true);
  assert.equal(last.fuelLiters, 50.5);
  assert.equal(last.fuelTotalCost, 3323.25);
  assert.equal(last.fuelPricePerLiter, 65.81);
  assert.equal(last.refuelOdometer, 100080);
  assert.equal(last.refuelFull, true);
  assert.equal(last.refueled, true);
  assert.equal(last.fuelRemainingLiters, 80.5);
  assert.equal(last.fuelManualEntries.length, 1);
  const dup = sb.fuelManualApply(last, 'order', p);
  assert.equal(dup.ok, false);
  assert.match(dup.error, /уже внесена/);
  assert.equal(last.fuelLiters, 50.5, 'повтор не задвоил литры');
  const rec = sb.fuelScreenRecords().find((x) => x.ref === '№41');
  assert.equal(rec.liters, 50.5);
  assert.equal(rec.sum, 3323.25);
  assert.equal(rec.odo, 100080);
  assert.equal(old.fuelLiters, 20, 'старый заказ не тронут');
  assert.equal(old.fuelTotalCost, 1600);
});

test('без заказов — запись в смену (ЕТО): литры/сумма/средняя/остаток/метка', () => {
  const sh = { id: 's1', startedAt: '2026-12-28T05:00:00Z', endedAt: '2026-12-28T15:00:00Z', vehiclePlate: 'А111АА77',
    driverName: 'Иванов Иван', orders: [], fuelLiters: 20, fuelPricePerLiter: 80, fuelTotalCost: 1600, fuelRemainingLiters: null };
  const sb = makeSb([], [sh]);
  assert.equal(sb.fuelManualTargets()[0].key, 'shift:s1');
  const r = sb.fuelManualApply(sh, 'shift', parse(sb, { liters: '40', price: '60', full: false, odometer: '100090' }));
  assert.equal(r.ok, true);
  assert.equal(sh.fuelLiters, 60);
  assert.equal(sh.fuelTotalCost, 4000);
  assert.equal(sh.fuelPricePerLiter, 66.67);
  assert.equal(sh.etoRefueled, true);
  assert.equal(sh.fuelRemainingLiters, 60, 'остаток увеличился с нуля до литров');
  const rec = sb.fuelScreenRecords().find((x) => x.kind === 'ЕТО');
  assert.equal(rec.liters, 60);
  assert.equal(rec.sum, 4000);
  assert.equal(rec.odo, 100090);
});

test('удаление: средняя = сумма/литры (не цена последней), остаток и метаданные возвращаются', () => {
  const o = closed('o-m', 41, '2026-12-28T10:00:00.000Z', {
    fuelLiters: null, fuelPricePerLiter: null, fuelTotalCost: null, fuelRemainingLiters: null,
    refuelFull: null, refuelOdometer: null, refueled: false,
  });
  const sb = makeSb([o]);
  sb.fuelManualApply(o, 'order', parse(sb, { liters: '10', price: '80', full: false, odometer: '100040' }));
  sb.fuelManualApply(o, 'order', parse(sb, { liters: '20', price: '90', full: true, odometer: '100080' }));
  assert.equal(o.fuelLiters, 30);
  assert.equal(o.fuelTotalCost, 2600);
  assert.equal(o.fuelPricePerLiter, 86.67, 'средняя 2600/30');
  const first = o.fuelManualEntries[0];
  sb.fuelManualRemove(o, 'order', first.id);
  assert.equal(o.fuelLiters, 20);
  assert.equal(o.fuelTotalCost, 1800);
  assert.equal(o.fuelPricePerLiter, 90);
  assert.equal(o.refuelOdometer, 100080);
  assert.equal(o.refuelFull, true);
  const second = o.fuelManualEntries[0];
  sb.fuelManualRemove(o, 'order', second.id);
  assert.equal(o.fuelLiters, null);
  assert.equal(o.fuelTotalCost, null);
  assert.equal(o.fuelPricePerLiter, null);
  assert.equal(o.refuelOdometer, null);
  assert.equal(o.refueled, false);
  assert.equal(o.fuelManualEntries.length, 0);
});

test('удаление единственной ручной записи возвращает прежние метки заказа (закрытие/бот не теряются)', () => {
  const o = closed('o-1', 42, '2026-12-28T10:00:00.000Z', { refuelFull: false, refuelOdometer: 100030, refueled: true });
  const sb = makeSb([o]);
  sb.fuelManualApply(o, 'order', parse(sb));
  const id = o.fuelManualEntries[0].id;
  sb.fuelManualRemove(o, 'order', id);
  assert.equal(o.fuelLiters, 20);
  assert.equal(o.fuelTotalCost, 1600);
  assert.equal(o.fuelPricePerLiter, 80);
  assert.equal(o.refuelOdometer, 100030);
  assert.equal(o.refuelFull, false);
  assert.equal(o.refueled, true);
});

test('последствия: «Итог за дня»/расходы заказа — ГСМ и расходы растут на сумму заправки', () => {
  const sb = loadF1KmSandbox('qa-f1-km-co');
  vm.runInNewContext(read('core/order/order-money-check.js'), sb, { filename: 'order-money-check.js' });
  vm.runInNewContext(read('fuel/fuel-manual-add.js'), sb, { filename: 'fuel-manual-add.js' });
  const o = {
    id: 'o-fm', sequentialNumber: 34, vehiclePlate: 'А111АА77', ownCompanyId: 'qa-f1-km-co',
    closedAt: '2026-12-28T10:00:00+03:00', status: 'closed', executorType: 'own', paymentForm: 'cash',
    emptyKmBefore: 0, loadedKm: 100, emptyKmAfter: 0, rateCash: 15000, payrollRate: 15000,
    driverPercent: 30, salaryBonus: 0, vehicleRent: 0, date: '2026-12-28',
    fuelLiters: 20, fuelPricePerLiter: 80, fuelTotalCost: 1600,
  };
  sb.state.orders = [o];
  const before = sb.sumOrderMoney([o]);
  const r = sb.fuelManualApply(o, 'order', sb.fuelManualParse({ liters: '40', price: '60', full: false, odometer: '100040', date: '2026-12-28' }));
  assert.equal(r.ok, true);
  const after = sb.sumOrderMoney([o]);
  assert.equal(before.fuel, 1600);
  assert.equal(after.fuel, 4000);
  assert.equal(after.expenses, before.expenses + 2400, 'расходы выросли на 2400 ₽');
});

test('модули ≤ 200 строк, подключены в boot-loader, поле в merge prefer', () => {
  for (const f of ['fuel/fuel-manual-add.js', 'fuel/fuel-manual-form.js']) {
    assert.ok(read(f).split('\n').length <= 200, `${f} ≤ 200 строк`);
  }
  const boot = read('boot-loader.js');
  assert.match(boot, /'fuel\/fuel-manual-add\.js'/);
  assert.match(boot, /'fuel\/fuel-manual-form\.js'/);
  assert.match(read('core/order/guards/ogd-merge-order-fields.js'), /'fuelManualEntries'/);
});
