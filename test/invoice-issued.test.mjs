import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import vm from 'node:vm';

const files = [
  '../core/customer-invoice/customer-inv-issued.js',
  '../core/customer-invoice/customer-inv-normalize-company-bank.js',
  '../core/customer-invoice/customer-inv-customer-invoices-for-portal.js',
  '../core/invoice-payments/invoice-paym-admin-order-invoice-payments-html.js',
];
const src = files.map((f) => readFileSync(new URL(f, import.meta.url), 'utf8'));

function load(over = {}) {
  const sb = {
    console, Date, Intl, state: { orders: [], invoices: [] },
    deletedOrderIdSet: () => new Set(), uuid: () => 'id-' + Math.random().toString(36).slice(2),
    bumpDataEpoch: () => {}, ...over,
  };
  vm.createContext(sb);
  src.forEach((code, i) => vm.runInContext(code, sb, { filename: files[i] }));
  return sb;
}

describe('Выставленный счёт vs внутренний черновик', () => {
  it('invoiceIsIssued: признаки Точки/issuedAt; черновик и наличный псевдо-счёт — нет', () => {
    const sb = load();
    for (const inv of [
      { invoiceKind: 'tochka' }, { tochkaBillId: 'b1' }, { tochkaInvoiceId: 'i1' },
      { billId: 'b2' }, { tochkaBillNumber: '33' }, { issuedAt: '2026-12-28' },
      { tochkaBillStatus: 'issued' },
    ]) assert.equal(sb.invoiceIsIssued(inv), true, JSON.stringify(inv));
    for (const inv of [null, {}, { number: '33' }, { pricePending: true }, { invoiceKind: 'cash-no-invoice' }]) {
      assert.equal(sb.invoiceIsIssued(inv), false, JSON.stringify(inv));
    }
    assert.equal(sb.invoiceIsCashPseudo({ invoiceKind: 'cash-no-invoice' }), true);
    assert.equal(sb.invoiceIsCashPseudo({ invoiceKind: 'tochka' }), false);
  });

  it('портал: невыставленный счёт и доплата к нему не показываются', () => {
    const sb = load();
    sb.state.orders = [
      { id: 'o1', customerId: 'c1', closedAt: '2026-12-28T10:00:00Z' },
      { id: 'o2', customerId: 'c1', closedAt: '2026-12-28T10:00:00Z' },
      { id: 'o3', customerId: 'c1', closedAt: '2026-12-27T10:00:00Z' },
      { id: 'o4', customerId: 'c1', closedAt: '2026-12-28T10:00:00Z' },
    ];
    const main = (id, orderId, over = {}) => ({ id, orderId, customerId: 'c1', number: '33', amount: 10000, ...over });
    sb.state.invoices = [
      main('draft-o1', 'o1'),
      main('sup-o1', 'o1', { invoiceKind: 'supplement', amount: 1000, parentInvoiceId: 'draft-o1' }),
      main('issued-o2', 'o2', { invoiceKind: 'tochka', tochkaBillId: 'b2' }),
      main('sup-o2', 'o2', { invoiceKind: 'supplement', amount: 1000, parentInvoiceId: 'issued-o2' }),
      main('cash-o3', 'o3', { invoiceKind: 'cash-no-invoice' }),
      main('issued-o4', 'o4', { tochkaBillNumber: '34' }),
    ];
    const list = sb.customerInvoicesForPortal('c1');
    assert.deepEqual(Array.from(list, (x) => x.id).sort(), ['issued-o2', 'issued-o4', 'sup-o2']);
    assert.ok(sb.findInvoiceByOrderId('o1'), 'черновик остаётся для админа/предпросмотра');
  });

  it('«Доплата» создаётся только по выставленному основному счёту', () => {
    const sb = load();
    const o = { id: 'o1', closedAt: '2026-12-28T10:00:00Z', priceForClient: 15000, customerId: 'c1', customer: 'ООО «Тест»', ownCompanyId: 'co1' };
    sb.state.orders = [o];
    const inv = { id: 'inv1', orderId: 'o1', number: '33', amount: 15000, customerId: 'c1' };
    sb.state.invoices = [inv];
    sb.looksClosedOrder = () => true;
    sb.orderInvoiceDateIso = () => '2026-12-28';
    sb.routeText = () => 'маршрут';
    sb.orderActualClientAmountForInvoice = () => 16000;
    assert.equal(sb.reconcileCustomerSupplementInvoice(o), null, 'по черновику доплату не считаем');
    assert.equal(sb.state.invoices.length, 1);
    inv.invoiceKind = 'tochka';
    const sup = sb.reconcileCustomerSupplementInvoice(o);
    assert.ok(sup);
    assert.equal(sup.amount, 1000);
    assert.equal(sup.invoiceKind, 'supplement');
    assert.equal(sb.state.invoices.length, 2);
  });

  it('«Оплаты по счёту»: для черновика блока нет, для выставленного — есть', () => {
    const sb = load();
    const o = { id: 'o1', priceForClient: 10000 };
    const draft = { id: 'inv1', orderId: 'o1', number: '33', amount: 10000 };
    sb.invoicePaymentsAdminCanMark = () => true;
    sb.adminInvoicePaymentBlockHtml = (orderId, inv) => 'BLOCK:' + inv.id;
    sb.findSupplementInvoiceByOrderId = () => null;
    sb.findInvoiceByOrderId = () => draft;
    assert.equal(sb.adminOrderInvoicePaymentsHtml(o), '');
    draft.invoiceKind = 'tochka';
    assert.equal(sb.adminOrderInvoicePaymentsHtml(o), '<div class="inv-pay-section">BLOCK:inv1</div>');
  });
});
