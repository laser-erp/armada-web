/** 28.12.2026: единая база ЗП — /v («Заработок», карточка, История), «Проверка денег» и Бухгалтерия
 *  считают от одной базы (payrollOrderBase): percentBase водителя, бот → priceForClient.
 *  Заказ №33: бот, priceForClient 10000, ставок нет → ЗП 3000 (30%) в обоих местах. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadF0Sandbox, seedF0World } from './f0-eto-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CO = 'co-f0-own';
const PERIOD = '2026-12-2';

function botOrder(extra = {}) {
  return {
    id: 'o33', sequentialNumber: 33, source: 'bot', priceForClient: 10000,
    rateCash: null, rateWithVat: null, rateWithoutVat: null, freight: null,
    earnings: null, driverPercent: 30, salaryBonus: null,
    driverId: 'drv-staff', driverName: 'Иванов Иван', ownCompanyId: CO,
    vehiclePlate: 'А111АА77', closedAt: '2026-12-28T10:50:00.000Z',
    ...extra,
  };
}
function makeSb(order, { percentBase, percent = 30 } = {}) {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  const drv = sb.state.drivers.find(d => d.id === 'drv-staff');
  if (percentBase) drv.payScheme = { percentOn: true, percent, percentBase, salaryOn: false, shiftOn: false, hourOn: false, kmOn: false };
  sb.state.orders = [order];
  return { sb, drv };
}

test('бот-заказ №33: ЗП 3000 на /v, в «Проверке денег» и в Бухгалтерии', () => {
  const o = botOrder();
  const { sb, drv } = makeSb(o);
  const m = sb.metrics(o);
  assert.equal(m.driverPay, 3000);
  assert.equal(m.cushion, 500, 'подушка от той же базы 10000');
  assert.equal(sb.effectivePay(o), 3000);
  assert.equal(sb.driverPayText(o), 'ЗП: 3000 ₽');
  assert.equal(sb.payrollOrderBase(o, 'cash'), 10000);
  assert.equal(sb.payrollForDriver(drv, PERIOD).accrued, 3000, 'Бухгалтерия — те же 3000');
  // «Проверка денег» берёт metrics.driverPay — теперь не «—»
  vm.runInNewContext(readFileSync(path.join(WP, 'core/order/order-money-check.js'), 'utf8'), sb, { filename: 'order-money-check.js' });
  const row = sb.orderMoneyCheck(o).money.find(x => x.k === 'ЗП водителя');
  assert.equal(row.v.replace(/\s/g, ''), '3000₽');
});

test('Главная /v: плитка «Заработок» = 3000 у закрытого бот-заказа', () => {
  const o = botOrder();
  const { sb } = makeSb(o);
  sb.state.shift = { id: 'sh1', startedAt: '2026-12-28T08:00:00.000Z', driverId: 'drv-staff',
    driverName: 'Иванов Иван', ownCompanyId: CO, vehiclePlate: 'А111АА77', orders: [o] };
  assert.equal(sb.driverHomeStats().pay, 3000);
});

test('обычный заказ со ставкой: 30% от rateCash, как раньше', () => {
  const o = botOrder({ id: 'o34', source: 'admin', priceForClient: 99999, rateCash: 8000 });
  const { sb, drv } = makeSb(o);
  assert.equal(sb.metrics(o).driverPay, 2400);
  assert.equal(sb.effectivePay(o), 2400);
  assert.equal(sb.payrollOrderBase(o, 'cash'), 8000);
  assert.equal(sb.payrollForDriver(drv, PERIOD).accrued, 2400);
});

test('база % по настройке percentBase: с НДС и без НДС', () => {
  const withVat = botOrder({ id: 'ov', source: 'admin', priceForClient: null, rateCash: 10000, rateWithVat: 12500, rateWithoutVat: 10100 });
  const a = makeSb(withVat, { percentBase: 'withVat' });
  assert.equal(a.sb.payrollOrderBase(withVat, 'withVat'), 12500);
  assert.equal(a.sb.metrics(withVat).driverPay, 3750);
  assert.equal(a.sb.metrics(withVat).cushion, 625);
  assert.equal(a.sb.payrollForDriver(a.drv, PERIOD).accrued, 3750);

  const withoutVat = botOrder({ id: 'on', source: 'admin', priceForClient: null, rateCash: 10000, rateWithVat: 12500, rateWithoutVat: 10100 });
  const b = makeSb(withoutVat, { percentBase: 'withoutVat' });
  assert.equal(b.sb.payrollOrderBase(withoutVat, 'withoutVat'), 10100);
  assert.equal(b.sb.metrics(withoutVat).driverPay, 3030);
  assert.equal(b.sb.payrollForDriver(b.drv, PERIOD).accrued, 3030);
});

test('премия из заказа добавляется к ЗП', () => {
  const o = botOrder({ id: 'ob', source: 'admin', priceForClient: null, rateCash: 10000, salaryBonus: 500 });
  const { sb, drv } = makeSb(o);
  assert.equal(sb.metrics(o).driverPay, 3500);
  assert.equal(sb.payrollForDriver(drv, PERIOD).accrued, 3500);
});

test('явное earnings — приоритет; без базы ЗП по-прежнему «ожидает расчёта»', () => {
  const o = botOrder();
  const { sb } = makeSb(o);
  assert.equal(sb.effectivePay({ ...o, earnings: 1234.5 }), 1234.5);
  assert.equal(sb.driverPayText({ ...o, earnings: 1234.5 }), 'ЗП: 1234.50 ₽');
  const noRate = botOrder({ id: 'o35', source: 'admin', priceForClient: null, rateCash: null });
  assert.equal(sb.effectivePay(noRate), null);
  assert.equal(sb.driverPayText(noRate), 'ЗП: ожидает расчёта администратора');
});
