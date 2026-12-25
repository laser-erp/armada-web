// «Топливо»: запись без своей цены показывает цену по фолбэку (как «Итоги»: заказ → последняя заправка → 80 ₽/л),
// а не «₽/л —»; сумма считается по цене.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function sandbox() {
  const sb = {
    console, Math, JSON, Object, Array, String, Number, Date, Set, Map, Promise, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite,
    state: { orders: [], shifts: [] },
    esc: (v) => String(v == null ? '' : v),
    document: { getElementById: () => null },
  };
  vm.runInNewContext(readFileSync(path.join(WP, 'core/order/order-money-check.js'), 'utf8'), sb, { filename: 'order-money-check.js' });
  vm.runInNewContext(readFileSync(path.join(WP, 'fuel/fuel-screen.js'), 'utf8'), sb, { filename: 'fuel-screen.js' });
  return sb;
}
const order = (extra = {}) => ({
  id: 'o-history', sequentialNumber: 16, vehiclePlate: 'А111АА77', driverName: 'Водитель',
  closedAt: '2026-12-15T18:00:00+03:00', status: 'closed', ...extra,
});
const shift = (extra = {}) => ({
  id: '12a7eceb', vehiclePlate: 'А111АА77', driverName: 'Водитель', startedAt: '2026-12-24T05:00:00Z',
  endedAt: '2026-12-24T15:35:00Z', fuelLiters: 60, ...extra,
});

test('смена без цены: 60 л × 84,3 из последней заправки машины, сумма 5 058 ₽', () => {
  const sb = sandbox();
  sb.state.orders = [order({ fuelPricePerLiter: 84.3 })];
  sb.state.shifts = [shift()];
  const rec = sb.fuelScreenRecords().find((r) => r.kind === 'ЕТО');
  assert.equal(rec.price, 84.3);
  assert.equal(rec.sum, 5058);
});
test('смена без цены и без истории: 60 л × 80 ₽/л, сумма 4 800 ₽', () => {
  const sb = sandbox();
  sb.state.shifts = [shift()];
  const rec = sb.fuelScreenRecords().find((r) => r.kind === 'ЕТО');
  assert.equal(rec.price, 80);
  assert.equal(rec.sum, 4800);
});
test('заказ без цены: фолбэк по машине, а не прочерк; своя цена важнее', () => {
  const sb = sandbox();
  sb.state.orders = [
    order({ id: 'o-hist', fuelPricePerLiter: 84.3 }),
    order({ id: 'o-no-price', sequentialNumber: 32, fuelLiters: 60 }),
    order({ id: 'o-own', sequentialNumber: 33, fuelLiters: 20, fuelPricePerLiter: 90, fuelTotalCost: 1800 }),
  ];
  const recs = sb.fuelScreenRecords();
  const noPrice = recs.find((r) => r.ref === '№32');
  const own = recs.find((r) => r.ref === '№33');
  assert.equal(noPrice.price, 84.3);
  assert.equal(noPrice.sum, 5058);
  assert.equal(own.price, 90);
  assert.equal(own.sum, 1800);
});

test('одометр заправки из бота (refuelOdometer) важнее одометра смены/заказа', () => {
  const sb = sandbox();
  sb.state.orders = [order({ id: 'o-refuel', sequentialNumber: 19, fuelLiters: 50, fuelPricePerLiter: 84.3, fuelTotalCost: 4215, endOdometer: 284999, refuelOdometer: 284502 })];
  sb.state.shifts = [shift({ id: 's-refuel', fuelLiters: 60, fuelPricePerLiter: 84.5, fuelTotalCost: 5070, odometer: 286007, refuelOdometer: 286147 })];
  const recs = sb.fuelScreenRecords();
  assert.equal(recs.find((r) => r.kind === 'заказ').odo, 284502);
  assert.equal(recs.find((r) => r.kind === 'ЕТО').odo, 286147);
});
