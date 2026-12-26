/** Даты документов: счёт — дата заявки, акт — дата окончания перевозки (закрытие/последний факт). */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs';

function loadSandbox() {
  const sb = loadTariffSandbox({
    persist: () => {},
    bumpDataEpoch: () => {},
    deletedOrderIdSet: () => new Set(),
    routeText: (o) => o.route || 'маршрут',
    fmt: (n) => String(n),
    esc: (s) => String(s ?? ''),
    looksClosedOrder: (o) => !!(o && (o.closedAt || o.endAt)),
    orderTransportAppSignedForEtrn: (o) => !!(o.transportApp && o.transportApp.signedAt),
    carrierOwnCompanyForSpace: () => null,
    qrcode: null,
  });
  vm.runInNewContext(movedFullSource('customer-invoice.js'), sb, { filename: 'customer-invoice.js' });
  sb.bumpDataEpoch = () => {};
  sb.persist = () => {};
  sb.state.invoices = [];
  sb.state.orders = [];
  sb.API_BASE = '';
  return sb;
}

function baseOrder(overrides = {}) {
  return {
    id: 'ord-dates',
    sequentialNumber: 32,
    customerId: 'cust-1',
    ownCompanyId: 'carr-1',
    spaceId: 'sp-1',
    customer: 'ООО «АртДекор»',
    priceForClient: 15000,
    driverName: 'Иванов И.И.',
    vehiclePlate: 'А111АА77',
    vehicleAt: '2026-12-24T09:00:00.000Z',
    createdAt: '2026-12-24T11:34:58+03:00',
    closedAt: '2026-12-24T17:48:00+03:00',
    endAt: '2026-12-24T14:30:00+03:00',
    docs: { transportApp: { status: 'signed' } },
    transportApp: { signedAt: '2026-12-24T10:00:00.000Z' },
    ...overrides,
  };
}

describe('даты документов заказа', () => {
  it('счёт — дата заявки, createdAt только если дат заявки нет', () => {
    const sb = loadSandbox();
    assert.equal(sb.orderInvoiceDateIso(baseOrder()), '2026-12-24');
    assert.equal(sb.orderInvoiceDateIso(baseOrder({ date: '2026-12-20', vehicleAt: '2026-12-24T09:00:00.000Z' })), '2026-12-20');
    assert.equal(sb.orderInvoiceDateIso({ createdAt: '2026-12-18T10:00:00.000Z' }), '2026-12-18');
  });

  it('акт — дата закрытия; без закрытия — последний факт рейса; без фактов — createdAt', () => {
    const sb = loadSandbox();
    assert.equal(sb.orderActDateIso(baseOrder()), '2026-12-24');
    assert.equal(sb.orderActDateIso(baseOrder({ closedAt: '', endAt: '2026-12-25T14:30:00+03:00' })), '2026-12-25');
    assert.equal(sb.orderActDateIso(baseOrder({ closedAt: '', endAt: '', createdAt: '2026-12-20T10:00:00.000Z' })), '2026-12-20');
  });

  it('новый счёт заказа получает invoiceDate = дата заявки', () => {
    const sb = loadSandbox();
    const o = baseOrder({ closedAt: '', endAt: '' });
    sb.state.orders = [o];
    const inv = sb.tryAutoCreateCustomerInvoiceForOrder(o);
    assert.ok(inv);
    assert.equal(inv.invoiceDate, '2026-12-24');
    assert.ok(inv.createdAt, 'createdAt остаётся фактическим временем создания');
  });

  it('печать акта берёт дату окончания перевозки (form1c)', () => {
    const sb = loadSandbox();
    let captured = null;
    sb.form1cActBody = (args) => { captured = args; return `АКТ ${args.date}`; };
    const html = sb.buildOrderDocBody('act', baseOrder());
    assert.equal(captured && captured.date, '24.12.2026');
    assert.ok(String(html).includes('24.12.2026'));
  });

  it('печать счёта: новый — invoiceDate, старый — прежняя дата createdAt', () => {
    const sb = loadSandbox();
    let captured = null;
    sb.form1cInvoiceBody = (args) => { captured = args; return `СЧЁТ ${args.date}`; };
    sb.state.orders = [baseOrder()];
    sb.customerInvoiceHtml({ id: 'inv-new', number: '96', orderId: 'ord-dates', invoiceDate: '2026-12-24', createdAt: '2026-12-26T10:00:00.000Z' });
    assert.equal(captured && captured.date, '24.12.2026');
    sb.customerInvoiceHtml({ id: 'inv-old', number: '90', orderId: 'ord-other', createdAt: '2026-12-15T10:01:47.156Z' });
    assert.equal(captured && captured.date, '15.12.2026');
  });
});
