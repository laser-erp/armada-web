/** Лицевой счёт водителя: входящий остаток + ЗП по закрытым заказам после переноса − выплаты. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = vm.createContext({ state: { orders: [] } });
for (const f of ['payroll-calc.js', 'payroll-data.js', 'payroll-pay.js', 'payroll-ledger.js']) {
  vm.runInContext(readFileSync(path.join(root, 'core/payroll', f), 'utf8'), sb);
}
const C = (code) => vm.runInContext(code, sb);

// Заказ бота: ставки перевозчика нет, но есть priceForClient — это база для % от наличных.
sb.payrollRate = () => null;
assert.equal(Number(C("payrollOrderBase({ source:'bot', priceForClient:10000 }, 'cash')")), 10000);
assert.equal(Number(C("payrollOrderBase({ source:'bot', rateCash:9000, priceForClient:10000 }, 'cash')")), 9000);
const j = (x) => JSON.parse(JSON.stringify(x));

const d = { id: 'd1', name: 'Иванов И.', salaryPercent: 30, payOpening: { amount: 33747, date: '2026-12-18', note: 'перенос' } };
sb.d = d;
sb.state.orders = [
  { id: 'old', driverId: 'd1', closedAt: '2026-12-17T10:00:00Z', rateCash: 99999 }, // до переноса
  { id: 'o1', driverId: 'd1', closedAt: '2026-12-18T12:00:00Z', rateCash: 3000, salaryBonus: 100 },
  { id: 'o2', driverId: 'd1', closedAt: '2026-12-19T12:00:00Z', rateCash: 2000, cancelledAt: '2026-12-19' }, // отмена
];
d.payPayments = [
  { id: 'p0', amount: 999, paidAt: '2026-12-17' }, // до переноса
  { id: 'p1', amount: 500, paidAt: '2026-12-19', method: 'cash', note: 'наличными' },
];
let L = j(C('payrollLedgerOf(d)'));
assert.equal(L.opening.amount, 33747);
assert.equal(L.balance, 33747 + 900 + 100 - 500);
assert.equal(L.accrued, 1000);
assert.equal(L.paid, 500);
assert.deepEqual(L.rows.map(r => r.kind), ['opening', 'salary', 'payout']);
assert.equal(L.rows[0].amount, 33747);
assert.equal(L.rows[1].amount, 1000, '30% от 3000 + доплата 100');
assert.equal(L.rows[2].amount, -500);
assert.equal(L.rows[2].balance, L.balance);

// без входящего остатка журнал не притворяется полным
const d2 = { id: 'd2', name: 'Петров П.' };
sb.d2 = d2;
L = j(C('payrollLedgerOf(d2)'));
assert.equal(L.opening, null);
assert.equal(L.rows.length, 0);
assert.equal(L.balance, 0);
console.log('payroll-ledger.test.mjs: OK');
