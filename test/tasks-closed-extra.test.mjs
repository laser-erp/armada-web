import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import vm from 'node:vm';

const files = [
  '../core/order/order-calc-status.js', '../core/customer-invoice/customer-inv-issued.js',
  '../tasks/tasks-closed-extra.js', '../tasks/tasks-calc-action.js', '../tasks/tasks-server.js', '../tasks/tasks-screen.js',
];
const src = files.map((f) => readFileSync(new URL(f, import.meta.url), 'utf8'));
const today = '2026-12-28';

function load(over = {}) {
  const sb = {
    console, Date, Intl, esc: (s) => String(s ?? ''),
    document: { getElementById: () => null, addEventListener: () => {} },
    state: { orders: [], invoices: [] }, ...over,
  };
  vm.createContext(sb);
  src.forEach((code, i) => vm.runInContext(code, sb, { filename: files[i] }));
  return sb;
}
const order = (over = {}) => ({
  id: 'o1', sequentialNumber: 33, closedAt: '2026-12-28T10:50:12.655Z',
  customer: 'ООО «Тест»', priceForClient: 10000, ...over,
});
const issued = (over = {}) => ({ id: 'inv1', orderId: 'o1', number: '33', invoiceKind: 'tochka', ...over });
const draft = (over = {}) => ({ id: 'inv1', orderId: 'o1', number: '33', ...over });
const row = (over = {}) => ({
  orderId: 'o1', docsRequired: true, isCash: false, termKind: 'workdays',
  actNo: '', docsSentAt: '', trackNo: '', paymentState: 'unpaid',
  remainingKop: 0, dueDate: null, ...over,
});
const keys = (tasks) => Array.from(tasks, (t) => t.key).sort();
const text = (v) => String(v || '').replace(/\u00a0/g, ' ');

describe('Задачи закрытых заказов: расчёт и цепочка без строки календаря', () => {
  it('№33: внутренний черновик счёта — не счёт; «Рассчитать заказ» + «Выставить счёт»', () => {
    const sb = load();
    const tasks = sb.tasksBuild([order()], [draft()], [], today);
    assert.deepEqual(keys(tasks), ['o1:calc-final', 'o1:invoice']);
    const calc = tasks.find((t) => t.type === 'calc');
    assert.equal(calc.tag, 'расчёт');
    assert.equal(calc.title, 'Рассчитать заказ');
    assert.match(text(calc.note), /укажите стоимость/);
    const inv = tasks.find((t) => t.type === 'invoice');
    assert.equal(inv.tag, 'счёт');
    assert.equal(inv.title, 'Выставить счёт');
  });

  it('после выставления счёта — акт; после расчёта — акт', () => {
    const sb = load();
    const afterInv = sb.tasksBuild([order()], [issued()], [], today);
    assert.deepEqual(keys(afterInv), ['o1:act', 'o1:calc-final']);
    const calculated = sb.tasksBuild([order({ calcAt: '2026-12-28T12:00:00Z' })], [issued()], [], today);
    assert.deepEqual(keys(calculated), ['o1:act']);
    assert.equal(calculated.find((t) => t.type === 'act').title, 'Акт выполненных работ');
    const paid = sb.tasksBuild([order({ botStatus: 'payment' })], [issued()], [], today);
    assert.deepEqual(keys(paid), ['o1:act'], 'статус бота «рассчитан» — без задачи расчёта');
  });

  it('переходы: акт → документы → трек → оплата', () => {
    const sb = load();
    const base = { calcAt: '2026-12-28T12:00:00Z' };
    const act = sb.tasksBuild([order({ ...base, actNo: 'A-1' })], [issued()], [], today);
    assert.deepEqual(keys(act), ['o1:docs']);
    const docs = sb.tasksBuild([order({ ...base, actNo: 'A-1', docsSentAt: '2026-12-28' })], [issued()], [], today);
    assert.deepEqual(keys(docs), ['o1:track']);
    const track = sb.tasksBuild([order({ ...base, actNo: 'A-1', docsSentAt: '2026-12-28', trackNo: 'T-1' })], [issued()], [], today);
    assert.deepEqual(keys(track), ['o1:pay']);
    const pay = track.find((t) => t.type === 'payment');
    assert.equal(pay.title, 'Получить оплату');
    assert.equal(pay.amountKop, 1000000);
    assert.equal(pay.dueDate, undefined);
    assert.equal(text(pay.note), 'ООО «Тест» · 10 000 ₽');
  });

  it('акт считается готовым по полям счёта и заказа', () => {
    const sb = load();
    for (const inv of [issued({ tochkaActId: 'act-1' }), issued({ tochkaActNumber: '96' }), issued({ actNo: '96' })]) {
      const tasks = sb.tasksBuild([order({ calcAt: '2026-12-28T12:00:00Z' })], [inv], [], today);
      assert.deepEqual(keys(tasks), ['o1:docs']);
    }
    const byOrder = sb.tasksBuild([order({ calcAt: '2026-12-28T12:00:00Z', actNo: 'A-1' })], [issued()], [], today);
    assert.deepEqual(keys(byOrder), ['o1:docs']);
  });

  it('оплата: срок, просрочка, paid, остаток', () => {
    const sb = load();
    const base = { calcAt: '2026-12-28T12:00:00Z', actNo: 'A-1', docsSentAt: '2026-12-28', trackNo: 'T-1' };
    const soon = sb.tasksBuild([order({ ...base, dueDate: '2026-12-30' })], [issued()], [], today);
    assert.equal(soon.find((t) => t.type === 'payment').title, 'Ждём оплату');
    assert.equal(soon.find((t) => t.type === 'payment').dueDate, '2026-12-30');
    const overdue = sb.tasksBuild([order({ ...base, dueDate: '2026-12-27' })], [issued()], [], today);
    assert.equal(overdue.find((t) => t.type === 'payment').title, 'Просрочено: получить оплату');
    assert.equal(overdue.find((t) => t.type === 'payment').overdue, true);
    const todayDue = sb.tasksBuild([order({ ...base, dueDate: today })], [issued()], [], today);
    assert.equal(todayDue.find((t) => t.type === 'payment').title, 'Ждём оплату (срок сегодня)');
    const paid = sb.tasksBuild([order({ ...base, paymentState: 'paid' })], [issued()], [], today);
    assert.equal(paid.some((t) => t.type === 'payment' || t.type === 'cash'), false);
    const zero = sb.tasksBuild([order({ ...base, remainingKop: 0 })], [issued()], [], today);
    assert.equal(zero.some((t) => t.type === 'payment'), false);
    const part = sb.tasksBuild([order({ ...base, remainingKop: 400000 })], [issued()], [], today);
    assert.equal(part.find((t) => t.type === 'payment').amountKop, 400000);
    assert.equal(text(part.find((t) => t.type === 'payment').note), 'ООО «Тест» · 4 000 ₽');
  });

  it('старые (<28.12) не затронуты; строка календаря — прежняя логика', () => {
    const sb = load();
    const old = sb.tasksBuild([order({ closedAt: '2026-12-27T20:59:00Z' })], [issued()], [], today);
    assert.equal(old.length, 0, 'старый без строки — как раньше, задач нет');
    const oldDraft = sb.tasksBuild([order({ closedAt: '2026-12-20T10:00:00+03:00' })], [draft()], [], today);
    assert.equal(oldDraft.length, 0, 'старый с черновиком — как раньше');
    const oldRow = sb.tasksBuild([order({ closedAt: '2026-12-20T10:00:00+03:00' })], [issued()], [row()], today);
    assert.deepEqual(keys(oldRow), ['o1:act'], 'старый со строкой — прежняя задача акта, без расчёта');
    const withRow = sb.tasksBuild([order({ calcAt: '2026-12-28T12:00:00Z' })], [issued()], [row({ actNo: 'A-1', docsSentAt: '2026-12-28', trackNo: 'T-1' })], today);
    assert.equal(withRow.length, 0, 'строка со всеми шагами — новых задач нет');
    const actRow = sb.tasksBuild([order()], [issued()], [row()], today);
    assert.deepEqual(keys(actRow), ['o1:act', 'o1:calc-final'], 'одна задача акта, без дубля');
    const trackRow = sb.tasksBuild([order({ calcAt: '2026-12-28T12:00:00Z' })], [issued()], [row({ actNo: 'A-1', docsSentAt: '2026-12-28' })], today);
    assert.deepEqual(keys(trackRow), ['o1:track'], 'одна задача трека, без дубля');
  });

  it('наличные/cash-no-invoice — только оплата, без счёта/акта/документов/трека', () => {
    const sb = load();
    const cash = sb.tasksBuild([order({ calcAt: '2026-12-28T12:00:00Z' })], [issued({ number: 'Б/Н', invoiceKind: 'cash-no-invoice' })], [], today);
    assert.deepEqual(keys(cash), ['o1:cash']);
    const pay = cash.find((t) => t.type === 'cash');
    assert.equal(pay.title, 'Получить оплату');
    assert.equal(text(pay.note), 'Наличные · ООО «Тест» · 10 000 ₽');
    assert.equal(pay.amountKop, 1000000);
  });

  it('открытые, отменённые, удалённые и без цены — как раньше', () => {
    const sb = load();
    assert.equal(sb.tasksBuild([order({ closedAt: undefined })], [issued()], [], today).length, 0);
    assert.equal(sb.tasksBuild([order({ cancelledAt: '2026-12-28T11:00:00Z' })], [issued()], [], today).length, 0);
    assert.equal(sb.tasksBuild([order({ deletedAt: '2026-12-28T11:00:00Z' })], [issued()], [], today).length, 0);
    const noPrice = sb.tasksBuild([order({ priceForClient: null, rateCash: null, rateWithoutVat: null })], [issued()], [], today);
    assert.deepEqual(keys(noPrice), ['o1:calc']);
  });

  it('экран берёт задачи с сервера; локальная сборка — только fallback', async () => {
    const sb = load();
    sb.paycalApiJson = async () => ({ tasks: [
      { key: 'o1:invoice', orderId: 'o1', seq: 33, type: 'invoice', tag: 'счёт', title: 'Выставить счёт', note: '', calcRequired: false },
      { key: 'o1:calc-final', orderId: 'o1', seq: 33, type: 'calc', tag: 'расчёт', title: 'Рассчитать заказ', note: '', calcRequired: true },
    ] });
    await sb.tasksServerLoad();
    assert.deepEqual(keys(sb.tasksAll([order()], [draft()], [], today)), ['o1:calc-final', 'o1:invoice']);
    sb.tasksServerDropCalc('o1');
    assert.deepEqual(keys(sb.tasksAll([order()], [draft()], [], today)), ['o1:invoice']);
  });

  it('граница даты по МСК; действие «Указать стоимость»', async () => {
    const sb = load();
    const before = sb.tasksBuild([order({ closedAt: '2026-12-27T20:59:00Z' })], [issued()], [], today);
    assert.equal(before.length, 0);
    const at = sb.tasksBuild([order({ closedAt: '2026-12-27T21:00:00Z' })], [issued()], [], today);
    assert.deepEqual(keys(at), ['o1:act', 'o1:calc-final']);
    assert.match(sb.tasksCalcActionHtml({ type: 'calc', order: order(), orderId: 'o1' }), /data-task-calc-order="o1"/);
    assert.equal(sb.tasksCalcActionHtml({ type: 'calc', order: order({ calcAt: '2026-12-28T12:00:00Z' }), orderId: 'o1' }), '');
    const o = order();
    sb.state.orders = [o];
    sb.window = { prompt: () => '12000' };
    sb.alert = () => {};
    sb.bumpDataEpoch = () => {};
    sb.tasksRender = () => {};
    sb.currentAdmin = { id: 'admin-1' };
    sb.upsertOrder = async (ord) => { sb.saved = ord; return { ok: true }; };
    assert.equal(sb.orderCalcAmount(order()), 0, 'до расчёта сумма 0');
    assert.equal(sb.orderCalcAmount(order({ closedAt: '2026-12-20T10:00:00+03:00' })), 10000, 'старый — как раньше');
    assert.equal(sb.orderCalcAmount(order({ closedAt: '2026-12-20T10:00:00+03:00', priceForClient: null, price: null, rateCash: 8000 })), 8000, 'фолбэк на rateCash');
    assert.equal(sb.orderCalcAmount(order({ closedAt: '2026-12-20T10:00:00+03:00', priceForClient: null, price: null, paymentForm: 'withVat', rateWithVat: 9000, rateCash: 8000 })), 9000, 'ставка по форме оплаты');
    assert.equal(sb.orderCalcAmount(order({ closedAt: '2026-12-20T10:00:00+03:00', priceForClient: null, price: null, paymentForm: 'cash', rateCash: 7000 })), 7000, 'наличная ставка');
    assert.equal(sb.orderCalcAmount(order({ priceForClient: null, price: null, rateCash: 8000 })), 0, 'новый без расчёта — 0 даже при ставке');
    await sb.tasksCalcConfirm('o1');
    assert.equal(o.priceForClient, 12000);
    assert.equal(o.price, 12000);
    assert.equal(o.calcAmount, 12000);
    assert.equal(o.calcBy, 'admin-1');
    assert.ok(o.calcAt);
    assert.equal(sb.orderCalcAmount(o), 12000);
    assert.equal(sb.tasksBuild([o], [issued()], [], today).some((t) => t.type === 'calc'), false);
  });
});
