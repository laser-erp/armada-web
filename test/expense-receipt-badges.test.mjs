/** Бейджи расхода (чек/р-с/подтверждён) и сообщение приёма «чек привязан…». 27.12.2026. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
const model = read('../core/payroll/payroll-expense-model.js');
const match = read('../core/payroll/payroll-expense-match.js');
const ui = read('../core/doc-intake/doc-intake-ui.js');
const draft = read('../core/doc-intake/doc-intake-draft.js');
const esc = (s) => String(s == null ? '' : s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

const ctx = {
  console, Date, Math, JSON, String, Number, Array, Object, RegExp, Set, Map,
  esc,
  payrollFinMoney: (n) => `${Number(n) || 0} ₽`,
  docIntakeDateRu: (v) => String(v || ''),
  document: {
    getElementById: () => null,
    createElement: () => ({ textContent: '' }),
    addEventListener: () => {},
    head: { appendChild: () => {} },
  },
};
vm.createContext(ctx);
vm.runInContext(model, ctx);
vm.runInContext(match, ctx);
vm.runInContext(ui, ctx);
vm.runInContext(draft, ctx);

const expense = (extra = {}) => ({ id: 'e1', date: '2026-12-27', amount: 4500, category: 'Топливо', ...extra });
const tagsOf = (e) => ctx.payrollExpenseSourceTags(e);

test('бейдж «чек»: привязанный чек + подтверждён + наличные/подотчёт', () => {
  const html = tagsOf(expense({ receiptIntakeId: 'int1', receiptStatus: 'confirmed', paymentConfirmed: true, paymentStatus: 'receipt', paymentMethod: 'cash' }));
  assert.match(html, />чек</);
  assert.match(html, />подтверждён</);
  assert.match(html, /наличные \/ подотчёт/);
  assert.doesNotMatch(html, />р\/с</);
});

test('бейдж «р/с»: банковская операция и подтверждён; старый ручной расход без бейджей', () => {
  const bank = tagsOf(expense({ bankTxId: 'tx-1', paymentConfirmed: true, paymentStatus: 'bank', paymentMethod: 'bank' }));
  assert.match(bank, />р\/с</);
  assert.match(bank, />подтверждён</);
  assert.doesNotMatch(bank, />чек</);
  assert.equal(tagsOf(expense()), '', 'старый расход без привязок не получает новых бейджей');
  const legacyBank = tagsOf({ id: 'e2', date: '2026-12-20', amount: 100, source: 'tochka', tochkaId: 'tx-old' });
  assert.match(legacyBank, />р\/с</);
  assert.doesNotMatch(legacyBank, />подтверждён</);
});

test('чек и р/с вместе: все три бейджа, без «наличные»', () => {
  const html = tagsOf(expense({ receiptIntakeId: 'int1', receiptStatus: 'confirmed', bankTxId: 'tx-1', paymentConfirmed: true, paymentStatus: 'receipt+bank', paymentMethod: 'bank' }));
  assert.match(html, />чек</);
  assert.match(html, />р\/с</);
  assert.match(html, />подтверждён</);
  assert.doesNotMatch(html, /наличные/);
});

test('карточка показывает привязанный чек и операцию выписки', () => {
  const html = ctx.payrollExpenseMatchInfoHtml(expense({
    receiptIntakeId: 'int1', receiptStatus: 'confirmed', receiptDate: '2026-12-27', receiptAmountKop: 450000,
    bankTxId: 'tx-1', bankTxDate: '2026-12-28', bankTxName: 'ООО «Парнас»', bankTxPurpose: 'Оплата по терминалу',
    docFile: 'data:image/png;base64,QQ==', receiptFileName: 'check.png',
  }));
  assert.match(html, /Чек:/);
  assert.match(html, /27\.12\.2026/);
  assert.match(html, /файл чека/);
  assert.match(html, /Выписка Точки:/);
  assert.match(html, /ООО «Парнас»/);
  assert.match(html, /tx-1/);
  assert.equal(ctx.payrollExpenseMatchInfoHtml(expense()), '');
});

test('черновик приёма: сообщение «чек привязан к расходу…» и кнопка открыть расход', () => {
  const item = {
    id: 'i1', fileName: 'check.jpg', status: 'linked', kind: 'receipt_shop', kindLabel: 'кассовый чек магазина',
    fields: { sum: 4500, date: '2026-12-27' }, confidence: {}, recognitionConfigured: true, provider: 'local',
    message: 'Чек привязан к расходу от 27.12, 4 500 ₽.', expenseId: 'exp-1', expenseLinked: true,
    createdAt: new Date().toISOString(),
  };
  const html = ctx.docIntakeDraftHtml(item);
  assert.match(html, /Чек привязан к расходу от 27\.12, 4 500 ₽\./);
  assert.match(html, /data-di-expense-jump="exp-1"/);
  assert.match(html, /Открыть расход/);
  const card = ctx.docIntakeRenderCard(item);
  assert.match(card, /привязан к расходу/);
  const created = ctx.docIntakeRenderCard({ ...item, expenseLinked: false });
  assert.match(created, /расход создан/);
});
