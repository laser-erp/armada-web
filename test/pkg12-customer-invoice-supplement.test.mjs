/**
 * Пакет 12: счёт на доплату после закрытия рейса (разница факт vs основной счёт).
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
const CO = 'carr-pkg12';

function tariffBlock() {
  return {
    hourlyRate: 4100,
    shiftOptions: [
      { code: '5+1', workHours: 5, deliveryHours: 1, isMinimum: true },
      { code: '7+1', workHours: 7, deliveryHours: 1 },
    ],
  };
}

function seedFleet(sb) {
  const block = tariffBlock();
  sb.state.companies = [
    {
      id: CO,
      name: 'Перевозчик QA',
      roles: ['own'],
      spaceId: 'sp-1',
      ratesByType: [{ type: 'board', companyOverride: true, city: block }],
      ratesCorrectedByOwner: true,
    },
    { id: 'cust-1', name: 'Заказчик', roles: ['customer'] },
  ];
  sb.state.vehicles = [{ id: 'v1', plate: 'А111АА77', companyId: CO, bodyTypeId: 'board', rates: null }];
  sb.findCompanyById = (id) => sb.state.companies.find((c) => c.id === id) || null;
}

function loadInvoiceSandbox() {
  const sb = loadTariffSandbox({
    persist: () => {},
    bumpDataEpoch: () => {},
    deletedOrderIdSet: () => new Set(),
    routeText: (o) => o.route || 'маршрут',
    fmt: (n) => String(n),
    esc: (s) => String(s ?? ''),
    looksClosedOrder: (o) => !!(o && o.closedAt),
    orderTransportAppSignedForEtrn: (o) => !!(o.transportApp && o.transportApp.signedAt),
    carrierOwnCompanyForSpace: () => null,
    orderHasExplicitShiftPricing: (o) =>
      String(o.orderPricingMode || o.pricingMode || '').trim().toLowerCase() === 'shift',
    qrcode: null,
  });
  seedFleet(sb);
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
    id: 'ord-pkg12',
    sequentialNumber: 212,
    customerId: 'cust-1',
    ownCompanyId: CO,
    spaceId: 'sp-1',
    driverName: 'Иванов',
    vehiclePlate: 'А111АА77',
    reqBodyType: 'board',
    routeKm: 30,
    closedAt: '2026-10-13T18:00:00.000Z',
    endOdometer: 100,
    startOdometer: 50,
    loadedKm: 50,
    ...overrides,
  };
}

function mainInvoice(sb, order, amount) {
  return {
    id: 'inv-main',
    number: String(order.sequentialNumber),
    orderId: order.id,
    orderSeq: order.sequentialNumber,
    customerId: order.customerId,
    carrierId: order.ownCompanyId,
    amount,
    invoiceKind: 'tochka',
    createdAt: '2026-10-13T10:00:00.000Z',
  };
}

describe('pkg12 — счёт на доплату', () => {
  it('почасовая: факт больше счёта → доплата на разницу', () => {
    const sb = loadInvoiceSandbox();
    const order = baseOrder({ orderPricingMode: 'hourly', workHours: 8 });
    sb.state.orders = [order];
    sb.state.invoices = [mainInvoice(sb, order, 12300)];
    const sup = sb.reconcileCustomerSupplementInvoice(order);
    assert.ok(sup);
    assert.equal(sup.invoiceKind, 'supplement');
    assert.equal(sup.invoiceLabel, 'Доплата');
    assert.equal(sup.amount, 32800 - 12300);
    assert.equal(sb.state.invoices.length, 2);
  });

  it('смена 7+1: факт больше счёта → доплата', () => {
    const sb = loadInvoiceSandbox();
    const order = baseOrder({ orderPricingMode: 'shift', cityShiftCode: '7+1', workHours: 8 });
    sb.state.orders = [order];
    const invoiced = 24600;
    sb.state.invoices = [mainInvoice(sb, order, invoiced)];
    const actual = sb.orderActualClientAmountForInvoice(order);
    assert.ok(actual > invoiced, `факт ${actual} должен быть больше счёта ${invoiced}`);
    const sup = sb.reconcileCustomerSupplementInvoice(order);
    assert.ok(sup);
    assert.equal(sup.amount, actual - invoiced);
  });

  it('рейс: факт больше счёта → доплата', () => {
    const sb = loadInvoiceSandbox();
    const order = baseOrder({
      orderPricingMode: 'trip',
      tripPrice: 18000,
      workHours: 10,
    });
    sb.state.orders = [order];
    sb.state.invoices = [mainInvoice(sb, order, 15000)];
    const sup = sb.reconcileCustomerSupplementInvoice(order);
    assert.ok(sup);
    assert.equal(sup.amount, 3000);
  });

  it('факт равен или меньше — доплаты нет', () => {
    const sb = loadInvoiceSandbox();
    const order = baseOrder({ orderPricingMode: 'hourly', workHours: 8 });
    sb.state.orders = [order];
    sb.state.invoices = [mainInvoice(sb, order, 32800)];
    assert.equal(sb.reconcileCustomerSupplementInvoice(order), null);
    sb.state.invoices[0].amount = 40000;
    assert.equal(sb.reconcileCustomerSupplementInvoice(order), null);
    assert.equal(sb.state.invoices.length, 1);
  });

  it('повторная сверка — без дубля доплаты', () => {
    const sb = loadInvoiceSandbox();
    const order = baseOrder({ orderPricingMode: 'hourly', workHours: 8 });
    sb.state.orders = [order];
    sb.state.invoices = [mainInvoice(sb, order, 10000)];
    const first = sb.reconcileCustomerSupplementInvoice(order);
    const second = sb.reconcileCustomerSupplementInvoice(order);
    assert.equal(second.id, first.id);
    assert.equal(sb.state.invoices.filter((x) => x.invoiceKind === 'supplement').length, 1);
  });
});
