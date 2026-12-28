/**
 * 26.12.2026: «Выставить счёт» из закрытого заказа и «Задач» + создание счёта/акта в Точке.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadSb() {
  const sb = loadTariffSandbox({
    persist: () => {}, bumpDataEpoch: () => {}, deletedOrderIdSet: () => new Set(),
    routeText: (o) => o.route || 'маршрут', fmt: (n) => String(n), esc: (s) => String(s ?? ''), qrcode: null,
  });
  vm.runInNewContext(movedFullSource('customer-invoice.js'), sb, { filename: 'customer-invoice.js' });
  vm.runInNewContext(readFileSync(path.join(WP, 'tasks/tasks-screen.js'), 'utf8'), sb, { filename: 'tasks-screen.js' });
  sb.persist = () => {};
  sb.bumpDataEpoch = () => {};
  sb.state.invoices = [];
  sb.state.orders = [];
  sb.syncAdminDocumentsFromState = async () => ({ ok: true });
  sb.pushServerStateQueued = async () => ({ ok: true });
  sb.currentSpaceId = () => 'sp-1';
  sb.armadaApiJsonHeaders = () => ({});
  return sb;
}

function closedOrder(over = {}) {
  return {
    id: 'closed-1', sequentialNumber: 32, status: 'closed', closedAt: '2026-12-24T17:00:00+03:00',
    customerId: 'cust-1', customer: 'ООО «Тест»', ownCompanyId: 'carr-1', spaceId: 'sp-1',
    priceForClient: 15000, driverName: 'Иванов И.И.', vehiclePlate: 'А111АА77', ...over,
  };
}
function openOrder(over = {}) {
  return {
    id: 'open-1', sequentialNumber: 33, date: '2026-12-26',
    customerId: 'cust-1', customer: 'ООО «Тест»', ownCompanyId: 'carr-1', spaceId: 'sp-1',
    priceForClient: 12000, driverName: 'Иванов И.И.', vehiclePlate: 'А111АА77',
    transportApp: { signedAt: '2026-12-26T09:00:00Z' }, docs: { transportApp: { status: 'signed' } }, ...over,
  };
}

describe('счёт из закрытого заказа', () => {
  it('закрытый без счёта: кнопка видна, счёт создаётся, повторно не дублируется', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    assert.equal(sb.orderInvoiceIssueAllowed(o), true);
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-tochka-both[^>]*data-tochka-kind="both"[^>]*>Выставить счёт и акт \(Точка\)</);
    const inv = sb.ensureCustomerInvoiceForIssue(o.id);
    assert.ok(inv);
    assert.equal(inv.orderId, o.id);
    assert.equal(inv.amount, 15000);
    assert.equal(sb.ensureCustomerInvoiceForIssue(o.id).id, inv.id);
    assert.equal(sb.state.invoices.length, 1);
  });

  it('счёт уже есть: основную кнопку «Выставить счёт» не показываем', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [{ id: 'inv-closed', orderId: o.id, number: '96', amount: 15000, createdAt: '2026-12-25T00:00:00Z' }];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.equal(html.includes('admin-invoice-issue"'), false);
    assert.match(html, /Открыть счёт/);
  });

  it('открытый заказ: условие «до выезда» как раньше', () => {
    const sb = loadSb();
    const departed = openOrder({ startOdometer: 100500 });
    assert.equal(sb.orderInvoiceIssueAllowed(departed), false);
    assert.equal(sb.adminOrderInvoiceBlockHtml(departed), '');
    const ready = openOrder();
    sb.state.orders = [ready];
    assert.equal(sb.orderInvoiceIssueAllowed(ready), true);
    assert.match(sb.adminOrderInvoiceBlockHtml(ready), /admin-invoice-issue"/);
    assert.equal(sb.ensureCustomerInvoiceForIssue(ready.id).amount, 12000);
  });

  it('счёт есть — не показываем; закрытый с актом Точки — без кнопки акта', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [{ id: 'inv-2', orderId: o.id, number: '96', amount: 15000, tochkaBillId: 'b1', tochkaActId: 'a1', createdAt: '2026-12-25T00:00:00Z' }];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.equal(html.includes('admin-invoice-issue'), false);
    assert.equal(html.includes('admin-invoice-issue-act'), false);
    assert.match(html, /Точка:/);
  });

  it('мягко удалённый счёт (deletedAt) не показывается и не мешает выставить новый', () => {
    const sb = loadSb();
    const o = closedOrder();
    const del = { id: 'inv-del', orderId: o.id, number: '96', amount: 15000, deletedAt: '2026-12-26T10:00:00Z', createdAt: '2026-12-25T00:00:00Z' };
    sb.state.orders = [o];
    sb.state.invoices = [del];
    assert.equal(sb.findInvoiceByOrderId(o.id), null);
    assert.equal(sb.findInvoiceById(del.id), null);
    assert.equal(sb.findSupplementInvoiceByOrderId(o.id), null);
    assert.equal(sb.invoicesForOrder(o.id).length, 0);
    assert.equal(sb.customerInvoicesForPortal(o.customerId).length, 0);
    assert.match(sb.adminOrderInvoiceBlockHtml(o), /admin-invoice-tochka-both/);
    const tasks = sb.tasksBuild([o], sb.state.invoices, [], '2026-12-26');
    const t = tasks.find((x) => x.type === 'invoice');
    assert.ok(t, 'удалённый счёт не скрывает задачу «Выставить счёт»');
    assert.match(sb.tasksCardHtml(t), /data-task-invoice-issue/);
    const inv = sb.ensureCustomerInvoiceForIssue(o.id);
    assert.ok(inv && inv.id !== del.id, 'создаётся новый счёт вместо удалённого');
    assert.equal(sb.state.invoices.length, 2);
  });
});

describe('создание счёта/акта в Точке', () => {
  it('выбор документов: closed — both, есть счёт без акта — act, открытый — bill', () => {
    const sb = loadSb();
    const c = closedOrder();
    assert.equal(sb.customerInvoiceTochkaKind(null, c), 'both');
    assert.equal(sb.customerInvoiceTochkaKind({ tochkaBillId: 'b1' }, c), 'act');
    assert.equal(sb.customerInvoiceTochkaKind({ tochkaBillId: 'b1', tochkaActId: 'a1' }, c), '');
    assert.equal(sb.customerInvoiceTochkaKind(null, openOrder()), 'bill');
  });

  it('вызов POST /finance/tochka/bill и сохранение полей в счёте', async () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    let called = null;
    sb.fetchArmadaApi = async (url, init) => {
      called = { url, body: JSON.parse(init.body) };
      return { ok: true, json: async () => ({ ok: true, billId: 'b-1', actId: 'a-1', number: '96', invoiceDate: '2026-12-26', actDate: '2026-12-24', invoiceFieldsSaved: true }) };
    };
    const res = await sb.customerInvoiceIssueFlow(o.id);
    assert.equal(res.tochkaOk, true);
    assert.equal(called.url, '/finance/tochka/bill');
    assert.equal(called.body.kind, 'both');
    assert.equal(called.body.spaceId, 'sp-1');
    const inv = sb.findInvoiceByOrderId(o.id);
    assert.ok(inv);
    assert.equal(inv.tochkaBillId, 'b-1');
    assert.equal(inv.tochkaActId, 'a-1');
    assert.equal(inv.tochkaBillStatus, 'issued');
    assert.equal(inv.tochkaBillDate, '2026-12-26');
    assert.equal(inv.tochkaActDate, '2026-12-24');
  });

  it('Точка не подключена: локальный счёт остаётся, ошибка возвращается', async () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.fetchArmadaApi = async () => ({ ok: false, status: 400, json: async () => ({ error: 'tochka_not_connected' }) });
    const res = await sb.customerInvoiceIssueFlow(o.id);
    assert.match(res.tochkaError, /Точка не подключена/);
    assert.ok(sb.findInvoiceByOrderId(o.id));
  });
});

describe('задачи: кнопка действия', () => {
  it('у задачи «Выставить счёт» — кнопка, а при наличии счёта — «Открыть счёт»', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    const tasks = sb.tasksBuild([o], [], [], '2026-12-26');
    const t = tasks.find((x) => x.type === 'invoice');
    assert.ok(t);
    const html = sb.tasksCardHtml(t);
    assert.match(html, /data-task-invoice-issue="closed-1"/);
    assert.match(html, /Выставить счёт/);
    assert.match(html, /Открыть заказ/);
    sb.state.invoices = [{ id: 'inv-9', orderId: o.id, number: '96', amount: 15000, invoiceKind: 'tochka', createdAt: '2026-12-25T00:00:00Z' }];
    const html2 = sb.tasksCardHtml(t);
    assert.match(html2, /data-task-invoice-open="closed-1"/);
    assert.match(html2, /Открыть счёт/);
  });
});
