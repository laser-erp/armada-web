/**
 * UI оплат: статусы, права на кнопки, расчёт долга по ИНН.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { aggregateDebtForInn } from '../../armada-api/src/payments/compute.js';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function loadPaymentsSandbox(extra = {}) {
  const src = movedFullSource('invoice-payments.js');
  const sandbox = {
    Intl,
    Math,
    console,
    API_BASE: 'http://test',
    esc: (s) => String(s ?? ''),
    fmt: (v) => String(v),
    $: () => null,
    currentAdmin: { id: 'adm1' },
    armadaApiTokenRole: () => 'admin',
    armadaApiJsonHeaders: () => ({}),
    armadaApiJsonHeadersForWrite: () => ({}),
    ...extra,
  };
  vm.runInNewContext(src, sandbox);
  return sandbox;
}

describe('invoice-payments UI', () => {
  it('классы статусов: не оплачен / частично / оплачен', () => {
    const sb = loadPaymentsSandbox({});
    assert.equal(sb.invoicePaymentStatusClass('не оплачен'), 'inv-pay-status unpaid');
    assert.equal(sb.invoicePaymentStatusClass('частично оплачен'), 'inv-pay-status partial');
    assert.equal(sb.invoicePaymentStatusClass('оплачен'), 'inv-pay-status paid');
    const badge = sb.renderInvoicePaymentStatusBadge({ status: 'частично оплачен' });
    assert.match(badge, /частично оплачен/);
    assert.match(badge, /partial/);
  });

  it('кнопки отметки только у логиста, не у заказчика и водителя', () => {
    const admin = loadPaymentsSandbox({
      currentAdmin: { id: 'a1' },
      armadaApiTokenRole: () => 'admin',
    });
    assert.equal(admin.invoicePaymentsAdminCanMark(), true);
    const form = admin.renderAdminInvoicePaymentMarkForm('o1', 'main', { remainingKop: 500000 });
    assert.match(form, /Отметить оплату/);
    assert.match(form, /placeholder="ДД\.ММ\.ГГГГ"/);
    assert.doesNotMatch(form, /type="date"/);

    const customer = loadPaymentsSandbox({
      currentAdmin: null,
      armadaApiTokenRole: () => 'customer',
    });
    assert.equal(customer.invoicePaymentsAdminCanMark(), false);
    assert.equal(customer.renderAdminInvoicePaymentMarkForm('o1', 'main', {}), '');

    const driver = loadPaymentsSandbox({
      currentAdmin: { id: 'a1' },
      armadaApiTokenRole: () => 'driver',
    });
    assert.equal(driver.invoicePaymentsAdminCanMark(), false);
  });

  it('расчёт долга в таблице по ИНН', () => {
    const sb = loadPaymentsSandbox({});
    const row = sb.customerDebtTableRow(1_000_000, 400_000);
    assert.equal(row.debtKop, 600_000);
    assert.equal(row.issuedKop, 1_000_000);
    assert.equal(row.paidKop, 400_000);

    const grouped = aggregateDebtForInn(
      [
        { customerInn: '7701000001', dueKop: 500_000, paidKop: 200_000, clientView: { number: '1' } },
        { customerInn: '7701000001', dueKop: 300_000, paidKop: 100_000, clientView: { number: '2' } },
      ],
      '7701000001'
    );
    assert.equal(grouped.issuedKop, 800_000);
    assert.equal(grouped.paidKop, 300_000);
    assert.equal(grouped.debtKop, 500_000);
  });

  it('403 — понятное сообщение', () => {
    const sb = loadPaymentsSandbox({});
    const msg = sb.invoicePaymentErrorMessage({ status: 403, data: { error: 'forbidden' } });
    assert.equal(msg, 'Недостаточно прав для этой операции');
  });
});
