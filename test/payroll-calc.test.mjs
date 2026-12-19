/** ЗП водителя за период (Евгений 18.11): полмесяца 1–15 / 16–конец; способ оплаты = сумма частей; без настроек — % как раньше. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = vm.createContext({});
vm.runInContext(readFileSync(path.join(root, 'core/payroll/payroll-calc.js'), 'utf8'), sb);
const C = (code) => vm.runInContext(code, sb);
const j = (x) => JSON.parse(JSON.stringify(x));

// периоды
assert.deepEqual(j(C(`payrollPeriodOf('2026-11-15')`)).key, '2026-11-1');
assert.equal(C(`payrollPeriodOf('2026-11-16').to`), '2026-11-30');
assert.equal(C(`payrollPeriodOf('2026-02-20').to`), '2026-02-28', 'февраль 28');
assert.equal(C(`payrollPeriodOf('2028-02-20').to`), '2028-02-29', 'високосный 29');
assert.equal(C(`payrollPeriodOf('2026-12-31').to`), '2026-12-31');
assert.equal(C(`payrollPeriodOf('2026-11-15T22:30:00Z').key`), '2026-11-2', '01:30 МСК 16-го — уже второй период');
assert.equal(C(`payrollPeriodOf('2026-11-16').label`), '16–30 ноября');
assert.equal(C(`payrollPeriodStep('2026-12-2', 1).key`), '2027-01-1');
assert.equal(C(`payrollPeriodStep('2026-01-1', -1).key`), '2025-12-2');

// без настроек — % водителя от ставки (как бот и прежняя АРМАДА) + доплата
sb.P = C(`payrollPeriodByKey('2026-11-2')`);
const base = (o, b) => (b === 'cash' ? o.rateCash : b === 'withVat' ? o.rateWithVat : o.rateWithoutVat);
sb.base = base;
const orders = [
  { closedAt: '2026-11-17T10:00:00Z', rateCash: 10000, rateWithVat: 12200, salaryBonus: 500 },
  { closedAt: '2026-11-20T10:00:00Z', rateCash: 20000, rateWithVat: 24400 },
  { closedAt: '2026-11-10T10:00:00Z', rateCash: 99999 }, // другой период
  { closedAt: '2026-11-21T10:00:00Z', rateCash: 50000, cancelledAt: '2026-11-21' }, // отменён
];
const shifts = [
  { startedAt: '2026-11-17T05:00:00Z', endedAt: '2026-11-17T15:00:00Z', odometer: 1000, parkingOdometer: 1200 },
  { startedAt: '2026-11-20T05:00:00Z', endedAt: '2026-11-20T13:30:00Z', odometer: 1200, parkingOdometer: 1350 },
  { startedAt: '2026-11-21T05:00:00Z', completedAt: '2026-11-21T06:00:00Z', status: 'open' }, // ЕТО есть, смена не закрыта
  { startedAt: '2026-11-22T05:00:00Z', endedAt: '2026-11-22T06:00:00Z', draft: true },
];
sb.orders = orders; sb.shifts = shifts;
let r = j(C(`payrollCompute({ driver:{ salaryPercent:25 }, shifts, orders, payments:[], period:P, orderBase:base })`));
assert.equal(r.orders, 2); assert.equal(r.shifts, 2);
assert.equal(r.parts.percent, 7500, '25% от 30 000');
assert.equal(r.parts.bonus, 500);
assert.equal(r.accrued, 8000);
assert.equal(r.hours, 18.5); assert.equal(r.km, 350);

// все части вместе (коллаборации): оклад + смена + час + км + % от «с НДС» + выплаты
sb.drv = { payScheme: { salaryMonth: '40 000', perShift: 2000, perHour: 100, perKm: 5, percent: 10, percentBase: 'withVat' } };
sb.pays = [{ amount: 3000, paidAt: '2026-11-25T09:00:00Z' }, { amount: 9999, paidAt: '2026-11-05' }];
r = j(C(`payrollCompute({ driver:drv, shifts, orders, payments:pays, period:P, orderBase:base })`));
assert.deepEqual(r.parts, { salary: 20000, shift: 4000, hour: 1850, km: 1750, percent: 3660, bonus: 500 });
assert.equal(r.accrued, 31760);
assert.equal(r.paid, 3000, 'выплата из другого периода не считается');
assert.equal(r.due, 28760);

// выключенная часть не считается
sb.drv2 = { payScheme: { salaryMonth: 40000, salaryOn: false, perShift: 2000 } };
r = j(C(`payrollCompute({ driver:drv2, shifts, orders, payments:[], period:P, orderBase:base })`));
assert.equal(r.parts.salary, 0); assert.equal(r.parts.shift, 4000); assert.equal(r.parts.percent, 0);
// смена из АРМАДЫ приходит с draft:{ } — это не черновик
sb.emptyDraftShifts=shifts.concat([{ startedAt:'2026-11-23T05:00:00Z', endedAt:'2026-11-23T06:00:00Z', draft:{} }]);
assert.equal(j(C(`payrollCompute({ driver:{ salaryPercent:25 }, shifts: emptyDraftShifts, orders, payments:[], period:P, orderBase:base })`)).shifts, 3);
console.log('payroll-calc.test.mjs: OK');

// данные из state: по id и по ФИО, выплаты водителя, итоги кабинета
{
  const sb2 = vm.createContext({
    state: {
      drivers: [{ id: 'd1', name: 'Иванов И.', spaceId: 's1', salaryPercent: 20 }, { id: 'd2', name: 'Петров П.', spaceId: 's1', payScheme: { perShift: 1000 } }],
      orders: [{ driverId: 'd1', closedAt: '2026-11-18T10:00:00Z', rateCash: 10000 }, { driverName: 'Иванов И.', closedAt: '2026-11-19T10:00:00Z', rateCash: 5000 }],
      shifts: [{ driverName: 'Петров П.', startedAt: '2026-11-18T05:00:00Z', endedAt: '2026-11-18T12:00:00Z' }],
      driverPayments: [{ driverId: 'd1', amount: 1000, paidAt: '2026-11-20' }],
    },
  });
  vm.runInContext(readFileSync(path.join(root, 'core/payroll/payroll-calc.js'), 'utf8'), sb2);
  vm.runInContext(readFileSync(path.join(root, 'core/payroll/payroll-data.js'), 'utf8'), sb2);
  const t = JSON.parse(JSON.stringify(vm.runInContext(`payrollForSpace('s1','2026-11-2')`, sb2)));
  assert.equal(t.rows[0].r.accrued, 3000, 'Иванов: 20% от 15 000 (по id и по ФИО)');
  assert.equal(t.rows[0].r.due, 2000);
  assert.equal(t.rows[1].r.accrued, 1000, 'Петров: 1 смена × 1000');
  assert.equal(t.accrued, 4000); assert.equal(t.due, 3000);
  console.log('payroll-data (state): OK');
}

// выплаты в записи водителя (d.payPayments, по periodKey) и выгрузка CSV
{
  const sb3 = vm.createContext({ state: { drivers: [], orders: [], shifts: [] }, persist() { sb3.saved = (sb3.saved || 0) + 1; }, uuid: () => 'id1', Blob: class {}, });
  for (const f of ['payroll-calc.js', 'payroll-data.js', 'payroll-pay.js']) vm.runInContext(readFileSync(path.join(root, 'core/payroll', f), 'utf8'), sb3);
  const d = { id: 'd9', name: 'Тест; "Водитель"', payScheme: { salaryMonth: 30000 } };
  sb3.state.drivers.push(d);
  assert.equal(await sb3.payrollAddPayment(d, '2026-11-2', { amount: '0' }), 'Введите сумму выплаты');
  assert.equal(await sb3.payrollAddPayment(d, '2026-11-2', { amount: '5 000', paidAt: '2026-12-02', method: 'cash' }), '');
  assert.equal(sb3.saved, 1, 'сохранено');
  const r = JSON.parse(JSON.stringify(vm.runInContext(`payrollForDriver(state.drivers[0],'2026-11-2')`, sb3)));
  assert.equal(r.accrued, 15000); assert.equal(r.paid, 5000, 'выплата 02.12 за период 16–30.11 — по periodKey'); assert.equal(r.due, 10000);
  const csv = vm.runInContext(`payrollCsv(payrollForSpace('', '2026-11-2'))`, sb3);
  assert.ok(csv.startsWith('﻿Водитель;Смен'), 'BOM и заголовок');
  assert.ok(csv.includes('"Тест; ""Водитель"""'), 'экранирование ; и кавычек');
  assert.ok(/Итого;.*;15000;5000;10000/.test(csv));
  await sb3.payrollRemovePayment(d, 'id1');
  assert.equal(d.payPayments.length, 0);
  console.log('payroll-pay (выплаты, CSV): OK');
}
