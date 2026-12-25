import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const model = fs.readFileSync(new URL('../core/payroll/payroll-expense-model.js', import.meta.url), 'utf8');
const tax = fs.readFileSync(new URL('../core/payroll/payroll-tax-calc.js', import.meta.url), 'utf8');
const ctx = {
  state: { spaces: [{ id: 'sp1', ownCompanyId: 'co1' }], companies: [{ id: 'co1', taxSystem: 'osno', taxRate: 25, vatPayer: 'none' }], orders: [] },
  payrollAcctSpaceId: () => 'sp1',
  payrollFinCache: null,
  payrollFinOpen: false,
  esc: (v) => String(v == null ? '' : v),
  payrollMoney: (n) => String(Math.round((Number(n) || 0) * 100) / 100) + ' ₽',
};
vm.createContext(ctx);
vm.runInContext(model, ctx);
vm.runInContext(tax, ctx);

const order = (extra = {}) => ({ id: 'o1', closedAt: '2026-12-10T10:00:00+03:00', priceForClient: 1000000, paymentForm: 'withoutVat', ownCompanyId: 'co1', ...extra });
const expense = (extra = {}) => ({ date: '2026-12-11', amount: 100000, category: 'ГСМ', ...extra });
const doc = (extra = {}) => ({ docType: 'act', docNumber: '1', docDate: '2026-12-11', ...extra });
const calc = (company, expenses, orders = [order()], month = '2026-12') => ctx.payrollTaxCalcFor(company, month, orders, expenses);

test('ОСНО 25%: в базу идут только подтверждённые расходы', () => {
  const co = { id: 'co1', taxSystem: 'osno', taxRate: 25, vatPayer: 'none' };
  const confirmed = expense({ amount: 200000, ...doc() });
  const missing = expense({ amount: 100000 });
  const r = calc(co, [confirmed, missing]);
  assert.equal(r.confirmed, 200000);
  assert.equal(r.missing, 100000);
  assert.equal(r.missingCount, 1);
  assert.equal(r.base, 800000);
  assert.equal(r.tax, 200000);
});
test('добавили документ к расходу — налог уменьшился', () => {
  const co = { id: 'co1', taxSystem: 'osno', taxRate: 25, vatPayer: 'none' };
  const before = calc(co, [expense({ amount: 200000, ...doc() }), expense({ amount: 100000 })]);
  const after = calc(co, [expense({ amount: 200000, ...doc() }), expense({ amount: 100000, ...doc({ docNumber: '2' }) })]);
  assert.equal(before.tax, 200000);
  assert.equal(after.tax, 175000);
});
test('УСН д−р 15 и АУСН д−р 20', () => {
  const exp = [expense({ amount: 200000, ...doc() }), expense({ amount: 100000 })];
  assert.equal(calc({ id: 'co1', taxSystem: 'usn_profit', taxRate: 15 }, exp).tax, 120000);
  assert.equal(calc({ id: 'co1', taxSystem: 'ausn_profit', taxRate: 20 }, exp).tax, 160000);
});
test('доходные системы: расходы не учитываются', () => {
  const exp = [expense({ amount: 200000, ...doc() }), expense({ amount: 100000 })];
  const usn = calc({ id: 'co1', taxSystem: 'usn_income', taxRate: 6 }, exp);
  assert.equal(usn.base, 1000000);
  assert.equal(usn.tax, 60000);
  assert.equal(usn.confirmed, 200000);
  const ausn = calc({ id: 'co1', taxSystem: 'ausn_income', taxRate: 8 }, exp);
  assert.equal(ausn.tax, 80000);
  const npd = calc({ id: 'co1', taxSystem: 'npd', taxRate: 6 }, exp);
  assert.equal(npd.tax, 60000);
});
test('НДС: доходы без НДС только для плательщика и формы «С НДС»', () => {
  const co = { id: 'co1', taxSystem: 'osno', taxRate: 25, vatPayer: 'vat' };
  const r = calc(co, [expense({ amount: 100000, ...doc() })], [order({ priceForClient: 1220000, paymentForm: 'withVat' })]);
  assert.ok(Math.abs(r.revenue - 1000000) < 0.01);
  assert.ok(Math.abs(r.tax - 225000) < 0.01);
});
test('месяц, неизвестная система и пустая ставка', () => {
  const co = { id: 'co1', taxSystem: 'osno', taxRate: 25, vatPayer: 'none' };
  const r = calc(co, [expense({ amount: 100000, ...doc() })], [order({ closedAt: '2026-11-10T10:00:00+03:00' }), order({ id: 'o2', closedAt: '2026-12-10T10:00:00+03:00', ownCompanyId: 'other' })]);
  assert.equal(r.revenue, 0);
  assert.equal(r.confirmed, 100000);
  assert.equal(calc({ id: 'co1', taxSystem: 'bad', taxRate: 25 }, []).known, false);
  assert.equal(calc({ id: 'co1', taxSystem: 'osno', taxRate: null }, []).known, false);
});
test('выборка расходов: переводы и авансы не в налоговой базе', () => {
  const all = ctx.payrollExpenseActualList({ expenses: [expense({ id: 'e1' }), expense({ id: 'e2', type: 'transfer' }), expense({ id: 'e3', type: 'advance' })], sheetExpenses: [expense({ id: 's1', amount: 500 })] });
  assert.equal(all.length, 2);
  assert.equal(all[0].key, 'expenses:e1');
  assert.equal(all[1].key, 'sheetExpenses:s1');
});
test('статус документа: вид+номер+дата; подсказка «без первички»', () => {
  assert.equal(ctx.payrollExpenseDocStatus({}), 'missing');
  assert.equal(ctx.payrollExpenseDocStatus(doc()), 'confirmed');
  ctx.payrollFinCache = { expenses: [expense({ amount: 100000, ...doc() }), expense({ amount: 50000 })] };
  ctx.state.orders = [order()];
  const html = ctx.payrollTaxSummaryHtml();
  assert.match(html, /Итоги по налогу/);
  assert.match(html, /без первички 1/);
});
