/** 28.12.2026: кнопка «Выставить счёт и акт (Точка)» — состояния и вызов kind:'both'. */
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
function inv(over = {}) {
  return { id: 'inv-1', orderId: 'closed-1', number: '32', amount: 15000, spaceId: 'sp-1', createdAt: '2026-12-26T10:00:00Z', ...over };
}

describe('кнопка «Счёт и акт» в счёте заказчику', () => {
  it('закрытый без счёта: одна большая «Счёт и акт» (kind both) + маленькая «Счёт»', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-tochka-both[^>]*data-tochka-kind="both"[^>]*>Выставить счёт и акт \(Точка\)</);
    assert.match(html, /admin-invoice-tochka-bill[^>]*data-tochka-kind="bill"[^>]*>Счёт</);
    assert.equal(html.includes('admin-invoice-issue-act'), false);
    assert.equal(html.includes('admin-invoice-issue"'), false);
  });

  it('счёт без документов Точки: «Счёт и акт» + «Счёт»/«Акт»', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [inv()];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-tochka-both[^>]*data-tochka-kind="both"[^>]*>Выставить счёт и акт \(Точка\)</);
    assert.match(html, /admin-invoice-tochka-bill[^>]*data-tochka-kind="bill"[^>]*>Счёт</);
    assert.match(html, /admin-invoice-issue-act[^>]*data-tochka-kind="act"[^>]*>Акт</);
    assert.equal(html.includes('Выставить счёт (Точка)'), false);
  });

  it('счёт есть, акта нет: «Выставить акт» (kind act) + печать счёта', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [inv({ tochkaBillId: 'b-1' })];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-issue-act[^>]*data-tochka-kind="act"[^>]*>Выставить акт</);
    assert.match(html, /admin-invoice-tochka[^>]*data-kind="bill"[^>]*>Печать счёта \(Точка\)</);
    assert.equal(html.includes('admin-invoice-tochka-both'), false);
    assert.equal(html.includes('admin-invoice-tochka-bill'), false, 'повторно счёт не предлагаем');
  });

  it('акт есть, счёта нет: «Выставить счёт» (kind bill) + печать акта', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [inv({ tochkaActId: 'a-1' })];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-tochka-bill[^>]*data-tochka-kind="bill"[^>]*>Выставить счёт</);
    assert.match(html, /admin-invoice-tochka[^>]*data-kind="act"[^>]*>Печать акта \(Точка\)</);
    assert.equal(html.includes('admin-invoice-tochka-both'), false);
    assert.equal(html.includes('admin-invoice-issue-act'), false);
  });

  it('счёт и акт есть: подпись «Счёт №N · Акт №N» + печать/поделиться, без кнопок создания', () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [inv({ tochkaBillId: 'b-1', tochkaActId: 'a-1', tochkaBillNumber: '32', tochkaActNumber: '32' })];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-docs-label[^>]*>Счёт №32 · Акт №32</);
    assert.equal(html.includes('admin-invoice-tochka-both'), false);
    assert.equal(html.includes('admin-invoice-issue-act'), false);
    assert.equal(html.includes('admin-invoice-tochka-bill'), false);
    assert.match(html, /Печать счёта \(Точка\)/);
    assert.match(html, /Печать акта \(Точка\)/);
  });

  it('открытый заказ не получает «Счёт и акт»: кнопки как раньше', () => {
    const sb = loadSb();
    const o = openOrder();
    sb.state.orders = [o];
    const html = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html, /admin-invoice-issue"/);
    assert.match(html, />Выставить счёт</);
    assert.equal(html.includes('Выставить счёт и акт'), false);
    sb.state.invoices = [inv({ orderId: o.id, number: '33' })];
    const html2 = sb.adminOrderInvoiceBlockHtml(o);
    assert.match(html2, /admin-invoice-tochka-bill[^>]*data-tochka-kind="bill"[^>]*>Счёт</);
    assert.equal(html2.includes('admin-invoice-tochka-both'), false);
    assert.equal(html2.includes('admin-invoice-issue-act'), false);
  });
});

describe('вызов Точки: kind both и отдельные kind', () => {
  it('кнопка «Счёт и акт» уходит одним вызовом с kind:"both"', async () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    const calls = [];
    sb.fetchArmadaApi = async (url, init) => {
      const body = JSON.parse(init.body);
      calls.push({ url, body });
      return { ok: true, json: async () => ({ ok: true, billId: 'b-1', actId: 'a-1', number: '32', invoiceFieldsSaved: true }) };
    };
    const res = await sb.customerInvoiceIssueFlow(o.id, 'both');
    assert.equal(res.tochkaOk, true);
    assert.equal(calls.length, 1, 'один запрос на счёт+акт');
    assert.equal(calls[0].url, '/finance/tochka/bill');
    assert.equal(calls[0].body.kind, 'both');
    const saved = sb.findInvoiceByOrderId(o.id);
    assert.equal(saved.tochkaBillId, 'b-1');
    assert.equal(saved.tochkaActId, 'a-1');
  });

  it('регресс: отдельные «Счёт» и «Акт» по-прежнему работают', async () => {
    const sb = loadSb();
    const o = closedOrder();
    sb.state.orders = [o];
    sb.state.invoices = [inv()];
    const kinds = [];
    sb.fetchArmadaApi = async (url, init) => {
      const body = JSON.parse(init.body);
      kinds.push(body.kind);
      return {
        ok: true,
        json: async () => (body.kind === 'act'
          ? { ok: true, actId: 'a-1', invoiceFieldsSaved: true }
          : { ok: true, billId: 'b-1', invoiceFieldsSaved: true }),
      };
    };
    assert.equal((await sb.customerInvoiceIssueFlow(o.id, 'bill')).tochkaOk, true);
    assert.equal((await sb.customerInvoiceIssueFlow(o.id, 'act')).tochkaOk, true);
    assert.deepEqual(kinds, ['bill', 'act']);
    const saved = sb.findInvoiceByOrderId(o.id);
    assert.equal(saved.tochkaBillId, 'b-1');
    assert.equal(saved.tochkaActId, 'a-1');
  });
});
