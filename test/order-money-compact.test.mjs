/** 28.12.2026: компактные «Деньги», «Счёт и акт», «Оплаты» на телефоне (аккордеон, свёрнуто по умолчанию). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const COMPACT = readFileSync(path.join(WP, 'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-money-compact.js'), 'utf8');
const BOTH = readFileSync(path.join(WP, 'core/customer-invoice/customer-inv-tochka-both-html.js'), 'utf8');

/* ---------- мини-DOM (только то, что использует модуль) ---------- */
function makeClassList(initial = '') {
  const set = new Set(String(initial).split(/\s+/).filter(Boolean));
  return {
    add(...c) { c.forEach((x) => set.add(x)); }, remove(...c) { c.forEach((x) => set.delete(x)); },
    contains(c) { return set.has(c); },
  };
}
function match(el, sel) {
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  return el.tagName === sel.toUpperCase();
}
function findAll(root, sel) {
  const out = [];
  (function walk(n) { for (const c of n.children) { if (match(c, sel)) out.push(c); walk(c); } })(root);
  return out;
}
function makeEl(tag, opts = {}) {
  const e = {
    tagName: String(tag).toUpperCase(), id: opts.id || '', className: opts.className || '',
    classList: makeClassList(opts.className || ''), textContent: opts.textContent || '', value: opts.value || '',
    hidden: false, open: false, attrs: {}, children: [], parent: null, listeners: {},
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    appendChild(c) { c.parent = this; this.children.push(c); return c; },
    replaceWith(n) { const p = this.parent; if (!p) return; const i = p.children.indexOf(this); if (i >= 0) { p.children[i] = n; n.parent = p; } },
    addEventListener(t, fn) { (this.listeners[t] || (this.listeners[t] = [])).push(fn); },
    querySelectorAll(sel) { return findAll(this, sel); },
    querySelector(sel) { return findAll(this, sel)[0] || null; },
    click() {
      if (this.parent && this.parent.tagName === 'DETAILS') this.parent.open = !this.parent.open;
      (this.listeners.click || []).forEach((fn) => fn({ preventDefault() {}, target: this }));
    },
  };
  return e;
}
function addSections(root) {
  const money = makeEl('section', { className: 'form-section' });
  money.appendChild(makeEl('h2', { className: 'form-section-title', textContent: 'Деньги' }));
  money.appendChild(makeEl('select', { id: 'd-pricing-mode', value: '' }));
  money.appendChild(makeEl('input', { id: 'd-price-client', value: '10000' }));
  money.appendChild(makeEl('select', { id: 'd-discount-kind', value: 'rub' }));
  money.appendChild(makeEl('input', { id: 'd-discount-amount', value: '0' }));
  money.appendChild(makeEl('input', { id: 'd-discount-percent', value: '' }));
  const invoice = makeEl('section', { className: 'form-section admin-order-invoice' });
  invoice.appendChild(makeEl('h2', { className: 'form-section-title', textContent: 'Счёт заказчику' }));
  invoice.appendChild(makeEl('button', { className: 'primary admin-invoice-tochka-both', textContent: 'Выставить счёт и акт (Точка)' }));
  const payments = makeEl('section', { className: 'form-section admin-order-invoice' });
  payments.appendChild(makeEl('h2', { className: 'form-section-title', textContent: 'Оплаты по счёту' }));
  const payWrap = makeEl('div', { className: 'admin-order-invoice-payments' });
  payWrap.appendChild(makeEl('input', { id: 'inv-pay-amount', className: 'inv-pay-amount', value: '' }));
  payWrap.appendChild(makeEl('button', { className: 'inv-pay-submit', textContent: 'Отметить оплату' }));
  payments.appendChild(payWrap);
  root.appendChild(money); root.appendChild(invoice); root.appendChild(payments);
}
function makeEnv({ mobile = true } = {}) {
  const root = makeEl('form', { id: 'detail-form' });
  addSections(root);
  const order = { id: 'order-1', priceForClient: 10000, orderPricingMode: '', spaceId: 'sp-1' };
  const invoiceRec = { id: 'inv-1', orderId: 'order-1', number: '33', amount: 10000 };
  const sandbox = {
    window: { matchMedia: (q) => ({ matches: mobile && /max-width/.test(String(q)) }) },
    document: { querySelector: (s) => (s === '#detail-form' ? root : null), createElement: (t) => makeEl(t) },
    state: { orders: [order], detailId: order.id },
    esc: (s) => String(s ?? ''),
    findInvoiceByOrderId: () => invoiceRec,
    findSupplementInvoiceByOrderId: () => null,
    invoiceKeyForCustomerInvoice: () => 'main',
    getInvoicePaymentView: () => ({ status: 'не оплачен', payments: [] }),
    INVOICE_PAYMENT_STATUS: { UNPAID: 'не оплачен', PARTIAL: 'частично оплачен', PAID: 'оплачен' },
    adminOrderMoneyText: (v) => String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '),
    adminOrderAdvancePaidRub: () => 0,
    adminOrderLogistPricePair: () => ({ hint: 'Вид оплаты не задан' }),
  };
  sandbox.window.document = sandbox.document;
  vm.runInNewContext(BOTH, sandbox, { filename: 'customer-inv-tochka-both-html.js' });
  vm.runInNewContext(COMPACT, sandbox, { filename: 'lod-money-compact.js' });
  return { sb: sandbox, root, order };
}

describe('компактные разделы «Деньги / Счёт и акт / Оплаты»', () => {
  it('телефон: «Деньги» и «Оплаты» свёрнуты, «Счёт и акт» открыт, подписи-итоги на месте', () => {
    const { sb, root, order } = makeEnv({ mobile: true });
    sb.logistOrderMoneyCompactInit(order);
    const reg = root._otaMoneyCompact;
    assert.ok(reg, 'аккордеоны созданы');
    assert.equal(reg.money.details.tagName, 'DETAILS');
    assert.equal(reg.money.details.open, false);
    assert.equal(reg.payments.details.open, false);
    assert.equal(reg.invoice.details.open, true);
    assert.equal(reg.money.chip.textContent, 'вид оплаты не задан');
    assert.equal(reg.money.sub.textContent, 'Заказчику 10 000 ₽ · К оплате 10 000 ₽');
    assert.equal(reg.invoice.chip.textContent, 'не выставлены');
    assert.equal(reg.payments.chip.textContent, 'не оплачен');
    assert.equal(reg.payments.left.textContent, 'Основной счёт №33');
    assert.equal(reg.payments.right.textContent, 'оплат нет');
    assert.equal(root.children.length, 3);
    assert.ok(root.children.every((c) => c.tagName === 'DETAILS' && /ota-acc/.test(c.className)));
  });

  it('тап по строке раскрывает/сворачивает (native <details>), форма оплаты остаётся в DOM', () => {
    const { sb, root, order } = makeEnv({ mobile: true });
    sb.logistOrderMoneyCompactInit(order);
    const reg = root._otaMoneyCompact;
    const summary = reg.payments.details.children[0];
    assert.equal(summary.tagName, 'SUMMARY');
    summary.click();
    assert.equal(reg.payments.details.open, true, 'тап раскрыл «Оплаты»');
    assert.ok(root.querySelector('#inv-pay-amount'), 'поле суммы на месте');
    summary.click();
    assert.equal(reg.payments.details.open, false, 'повторный тап свернул');
  });

  it('ввод в форме оплаты и в полях «Деньги» не сбрасывается обновлением подписей', () => {
    const { sb, root, order } = makeEnv({ mobile: true });
    sb.logistOrderMoneyCompactInit(order);
    const reg = root._otaMoneyCompact;
    const amount = root.querySelector('#inv-pay-amount');
    reg.payments.details.open = true;
    amount.value = '5000';
    reg.money.details.open = true;
    root.querySelector('#d-price-client').value = '12000';
    root.querySelector('#d-discount-amount').value = '2000';
    (reg.money.details.listeners.input || []).forEach((fn) => fn());
    assert.equal(reg.money.sub.textContent, 'Заказчику 12 000 ₽ · К оплате 10 000 ₽');
    sb.logistOrderMoneyCompactRefresh(order.id);
    assert.equal(root.querySelector('#inv-pay-amount').value, '5000', 'введённая сумма сохранилась');
    assert.equal(reg.payments.details.open, true, 'раскрытие не сбросилось');
    assert.equal(reg.money.sub.textContent, 'Заказчику 12 000 ₽ · К оплате 10 000 ₽');
  });

  it('повторный openDetail (innerHTML пересобран, #detail-form тот же) снова создаёт аккордеоны', () => {
    const { sb, root, order } = makeEnv({ mobile: true });
    sb.logistOrderMoneyCompactInit(order);
    const first = root._otaMoneyCompact;
    assert.equal(root.children.length, 3);
    root.children.length = 0;
    addSections(root);
    sb.logistOrderMoneyCompactRefresh(order.id); // до init не падает и не трогает старую разметку
    sb.logistOrderMoneyCompactInit(order);
    assert.notEqual(root._otaMoneyCompact, first, 'реестр обновлён под новую разметку');
    assert.ok(root.children.every((c) => c.tagName === 'DETAILS'), 'новые секции снова свёрнуты');
    assert.equal(root.children.filter((c) => c.tagName === 'DETAILS' && /ota-acc/.test(c.className)).length, 3);
    const reg = root._otaMoneyCompact;
    assert.equal(reg.payments.details.open, false);
    assert.equal(reg.invoice.details.open, true);
  });

  it('десктоп: разделы не сворачиваются, разметка остаётся прежней', () => {
    const { sb, root, order } = makeEnv({ mobile: false });
    sb.logistOrderMoneyCompactInit(order);
    assert.equal(root._otaMoneyCompact, undefined);
    assert.ok(root.children.every((c) => c.tagName === 'SECTION'));
  });
});
