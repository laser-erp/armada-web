// «Итог за день»: ГСМ по цене литра как в «Итогах» и литрам из заказа/смены (заказ №32: 60 л × 84,3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadF1KmSandbox } from './f1-km-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CO = 'qa-f1-km-co';
function sbWithMoney() {
  const sb = loadF1KmSandbox(CO);
  vm.runInNewContext(readFileSync(path.join(WP, 'core/order/order-money-check.js'), 'utf8'), sb, {
    filename: 'order-money-check.js',
  });
  return sb;
}
function order(extra = {}) {
  return {
    id: 'o32',
    sequentialNumber: 32,
    vehiclePlate: 'А111АА77',
    ownCompanyId: CO,
    closedAt: '2026-12-24T15:35:00+03:00',
    status: 'closed',
    executorType: 'own',
    emptyKmBefore: 0,
    loadedKm: 140,
    emptyKmAfter: 0,
    rateCash: 15000,
    payrollRate: 15000,
    driverPercent: 30,
    salaryBonus: 0,
    vehicleRent: 0,
    ...extra,
  };
}
const shift = { id: '12a7eceb', vehiclePlate: 'А111АА77', fuelLiters: 60, startedAt: '2026-12-24T05:00:00Z', endedAt: '2026-12-24T15:35:00Z' };

test('ГСМ: цена последней заправки машины (84,3) для литров из смены', () => {
  const sb = sbWithMoney();
  const history = order({ id: 'o26', closedAt: '2026-12-15T18:00:00+03:00', fuelPricePerLiter: 84.3, loadedKm: 100 });
  sb.state.orders = [history, order()];
  const tot = sb.sumOrderMoney([order()], shift);
  assert.equal(tot.fuel, 5058);
  assert.equal(tot.expenses, 10308);
  assert.equal(tot.profit, 4692);
});
test('ГСМ: без цены и истории — крайний фолбэк 80 ₽/л', () => {
  const sb = sbWithMoney();
  sb.state.orders = [order()];
  const tot = sb.sumOrderMoney([order()], shift);
  assert.equal(tot.fuel, 4800);
  assert.equal(tot.expenses, 10050);
  assert.equal(tot.profit, 4950);
});
test('ГСМ: литры смены учитываются один раз на группу, литры заказа — свои', () => {
  const sb = sbWithMoney();
  sb.state.orders = [order(), order({ id: 'o33' })];
  const tot = sb.sumOrderMoney([order(), order({ id: 'o33' })], shift);
  assert.equal(tot.fuelLiters, 60);
  const own = sb.sumOrderMoney([order({ fuelLiters: 25, fuelPricePerLiter: 90 })], shift);
  assert.equal(own.fuelLiters, 85);
  assert.equal(own.fuel, 25 * 90 + 60 * 90);
});
