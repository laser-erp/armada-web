/** Акт отдельно от счёта, повторная отправка счёта в Точку и PDF из Точки (файл/запасная форма). */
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
function closedOrder() {
  return {
    id: 'o-32', sequentialNumber: 32, status: 'closed', closedAt: '2026-12-24T17:48:00+03:00',
    customerId: 'cust-1', customer: 'ООО «АртДекор»', ownCompanyId: 'carr-1', spaceId: 'sp-1',
    priceForClient: 15000, driverName: 'Наволоцкий Е.Н.', vehiclePlate: 'М277НО 198',
  };
}
function localInvoice(over = {}) {
  return { id: 'inv-96', orderId: 'o-32', number: '96', amount: 15000, customerId: 'cust-1', spaceId: 'sp-1', createdAt: '2026-12-26T10:00:00Z', ...over };
}

describe('акт отдельно и PDF из Точки', () => {
  it('закрытый заказ, локальный счёт без документов Точки: «Счёт и акт» + отдельные «Счёт»/«Акт»', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [localInvoice()];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-tochka-both[^>]*data-tochka-kind="both"[^>]*>Выставить счёт и акт \(Точка\)</);
    assert.match(html, /admin-invoice-tochka-bill[^>]*data-tochka-kind="bill"[^>]*>Счёт</);
    assert.match(html, /admin-invoice-issue-act[^>]*data-tochka-kind="act"[^>]*>Акт</);
    assert.equal(html.includes('Выставить счёт (Точка)'), false);
    assert.equal(html.includes('admin-invoice-tochka"'), false, 'без документов Точки кнопок печати из Точки нет');
  });

  it('счёт в Точке есть — видна «Печать счёта (Точка)»; акт всё ещё можно выставить отдельно', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [localInvoice({ tochkaBillId: 'b-1' })];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-tochka[^>]*data-kind="bill"[^>]*>Печать счёта \(Точка\)</);
    assert.match(html, /admin-invoice-issue-act[^>]*data-tochka-kind="act"[^>]*>Выставить акт</);
    assert.equal(html.includes('admin-invoice-tochka-bill'), false, 'повторно счёт в Точку не предлагаем');
  });

  it('kind:"act" уходит без счёта Точки; kind:"bill" — только счёт', async () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [localInvoice()];
    const calls = [];
    sb.fetchArmadaApi = async (url, init) => {
      const body = JSON.parse(init.body);
      calls.push({ url, body });
      return {
        ok: true,
        json: async () => (body.kind === 'act'
          ? { ok: true, actId: 'a-1', actDate: '2026-12-24', invoiceFieldsSaved: true }
          : { ok: true, billId: 'b-1', invoiceDate: '2026-12-24', invoiceFieldsSaved: true }),
      };
    };
    const act = await sb.customerInvoiceIssueFlow(o.id, 'act');
    assert.equal(act.tochkaOk, true);
    assert.equal(calls[0].url, '/finance/tochka/bill');
    assert.equal(calls[0].body.kind, 'act');
    const inv = sb.findInvoiceByOrderId(o.id);
    assert.equal(inv.tochkaActId, 'a-1');
    assert.equal(inv.tochkaBillId, undefined, 'акт не создал счёт');
    const bill = await sb.customerInvoiceIssueFlow(o.id, 'bill');
    assert.equal(bill.tochkaOk, true);
    assert.equal(calls[1].body.kind, 'bill');
    assert.equal(inv.tochkaBillId, 'b-1');
  });

  it('PDF из Точки: путь /finance/tochka/doc-file и бинарный ответ; без документа — null', async () => {
    const sb = loadSb();
    const inv = localInvoice({ tochkaBillId: 'b-1' });
    assert.equal(sb.customerInvoiceTochkaPdfUrl(inv, 'bill'),
      '/finance/tochka/doc-file?spaceId=sp-1&invoiceId=inv-96&kind=bill');
    let asked = '';
    sb.fetchArmadaApi = async (url) => {
      asked = url;
      return { ok: true, headers: { get: () => 'application/pdf' }, blob: async () => 'PDF-BLOB' };
    };
    assert.equal(await sb.customerInvoiceTochkaPdfBlob(inv, 'bill'), 'PDF-BLOB');
    assert.equal(asked, '/finance/tochka/doc-file?spaceId=sp-1&invoiceId=inv-96&kind=bill');
    assert.equal(await sb.customerInvoiceTochkaPdfBlob(localInvoice(), 'bill'), null, 'счёта в Точке нет — локальная форма');
    assert.equal(await sb.customerInvoiceTochkaPdfBlob(localInvoice({ tochkaBillId: 'b-1' }), 'act'), null, 'акта в Точке нет');
    sb.fetchArmadaApi = async () => ({ ok: false, status: 404, headers: { get: () => 'application/json' } });
    assert.equal(await sb.customerInvoiceTochkaPdfBlob(inv, 'bill'), null, 'Точка не отдала файл — запасной путь');
  });
});
