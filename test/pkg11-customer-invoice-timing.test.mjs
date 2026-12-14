/**
 * Пакет 11: счёт заказчику — после назначения и договор‑заявки, не при отправке заявки.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadInvoiceSandbox() {
  const sb = loadTariffSandbox({
    persist: () => {},
    bumpDataEpoch: () => {},
    deletedOrderIdSet: () => new Set(),
    routeText: (o) => o.route || 'маршрут',
    fmt: (n) => String(n),
    esc: (s) => String(s ?? ''),
    looksClosedOrder: () => false,
    orderTransportAppSignedForEtrn: (o) => !!(o.transportApp && o.transportApp.signedAt),
    carrierOwnCompanyForSpace: () => null,
    qrcode: null,
  });
  vm.runInNewContext(movedFullSource('customer-invoice.js'), sb, {
    filename: 'customer-invoice.js',
  });
  sb.bumpDataEpoch = () => {};
  sb.persist = () => {};
  sb.state.invoices = [];
  sb.state.orders = [];
  sb.API_BASE = '';
  return sb;
}

function baseOrder(overrides = {}) {
  return {
    id: 'ord-pkg11',
    sequentialNumber: 101,
    customerId: 'cust-1',
    ownCompanyId: 'carr-1',
    spaceId: 'sp-1',
    priceForClient: 12000,
    driverName: 'Иванов И.И.',
    vehiclePlate: 'А111АА77',
    docs: { transportApp: { status: 'signed' } },
    transportApp: { signedAt: '2026-10-13T10:00:00.000Z' },
    ...overrides,
  };
}

describe('pkg11 — счёт заказчику по этапу рейса', () => {
  it('не готов при только отправленной заявке (без водителя)', () => {
    const sb = loadInvoiceSandbox();
    const o = baseOrder({
      driverName: 'Диспетчер',
      vehiclePlate: '—',
      transportApp: null,
      docs: { transportApp: { status: 'draft' } },
    });
    assert.equal(sb.orderReadyForCustomerInvoice(o), false);
    assert.equal(sb.tryAutoCreateCustomerInvoiceForOrder(o), null);
    assert.equal(sb.state.invoices.length, 0);
  });

  it('автосоздание после назначения и договор‑заявки', () => {
    const sb = loadInvoiceSandbox();
    sb.state.orders = [baseOrder()];
    const inv = sb.tryAutoCreateCustomerInvoiceForOrder(sb.state.orders[0]);
    assert.ok(inv);
    assert.equal(inv.orderId, 'ord-pkg11');
    assert.equal(sb.findInvoiceByOrderId('ord-pkg11').id, inv.id);
    const again = sb.tryAutoCreateCustomerInvoiceForOrder(sb.state.orders[0]);
    assert.equal(again.id, inv.id);
    assert.equal(sb.state.invoices.length, 1);
  });

  it('не создаётся после выезда водителя', () => {
    const sb = loadInvoiceSandbox();
    const o = baseOrder({ departOdometer: 100500 });
    sb.state.orders = [o];
    assert.equal(sb.orderReadyForCustomerInvoice(o), false);
    assert.equal(sb.ensureCustomerInvoiceForOrder('ord-pkg11'), null);
  });

  it('ручное выставление только при выполненных условиях', () => {
    const sb = loadInvoiceSandbox();
    sb.state.orders = [baseOrder()];
    const inv = sb.ensureCustomerInvoiceForOrder('ord-pkg11');
    assert.ok(inv);
    const inv2 = sb.ensureCustomerInvoiceForOrder('ord-pkg11');
    assert.equal(inv2.id, inv.id);
  });
});
