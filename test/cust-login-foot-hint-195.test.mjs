// №195: подсказка под входом заказчика — по ссылке перевозчика про PIN, без ссылки — попросить ссылку.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
function el(id) { return { id, value: '', textContent: '', style: {}, onclick: null, focus() {}, classList: { _s: new Set(), contains(c) { return this._s.has(c); }, add(c) { this._s.add(c); } } }; }
function open(scope, label) {
  const els = {}; const get = (id) => (els[id] ||= el(id));
  const sb = { document: { getElementById: get }, setTimeout: () => 0, console, $: get, readEntryFromUrl: () => null, initPortalScopeFromPage() {}, getPortalScope: () => scope, stashCustomerPortalUrlParams() {}, setArmadaCustomerPortalActive() {}, clearCustomerSession() {}, portalScopeCarrierLabel: () => label, loadCustomerPortalUrlParams: () => ({}), setCustomerLoginFormVisible() {}, wireCustomerSessionGate() {}, backFromEntryLogin() {}, show: (id) => get(id).classList.add('show'), applyEntrySkin() {}, armadaPortalEntryLoadCarrierCatalog: async () => false };
  vm.createContext(sb);
  vm.runInContext(readFileSync(path.join(WP, 'cabinets/customer/blocks/portal/customer-portal-part03-login.js'), 'utf8'), sb);
  sb.openCustomerLogin({ clearSession: false });
  return get('cust-login-foot-hint').textContent;
}
test('по ссылке перевозчика — про PIN и название перевозчика', () => {
  assert.equal(open({ portalSlug: 'pb713867e' }, 'ООО «Армада»'), 'Нет PIN или не подходит телефон? Обратитесь в ООО «Армада».');
});
test('общий вход без ссылки — попросить ссылку', () => {
  assert.match(open(null, ''), /Попросите ссылку/);
});
