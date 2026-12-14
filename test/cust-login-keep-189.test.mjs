// БАГИ №189: повторный openCustomerLogin при уже открытой форме входа не стирает набранные телефон и PIN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
function el(id) { return { id, value: '', textContent: '', style: {}, hidden: false, onclick: null, focus() {}, classList: { _s: new Set(), contains(c) { return this._s.has(c); }, add(c) { this._s.add(c); } } }; }
function sandbox() {
  const els = {}; const get = (id) => (els[id] ||= el(id));
  const sb = { document: { getElementById: get }, setTimeout: () => 0, console };
  Object.assign(sb, { $: get, readEntryFromUrl: () => null, initPortalScopeFromPage() {}, getPortalScope: () => null, stashCustomerPortalUrlParams() {}, setArmadaCustomerPortalActive() {}, clearCustomerSession() {}, portalScopeCarrierLabel: () => '', loadCustomerPortalUrlParams: () => ({}), setCustomerLoginFormVisible() {}, wireCustomerSessionGate() {}, backFromEntryLogin() {}, show: (id) => get(id).classList.add('show'), applyEntrySkin() {} });
  vm.createContext(sb);
  vm.runInContext(readFileSync(path.join(WP, 'cabinets/customer/blocks/portal/customer-portal-part03-login.js'), 'utf8'), sb);
  return { sb, get };
}
test('первое открытие формы — поля очищаются', () => {
  const { sb, get } = sandbox();
  get('cust-login-phone').value = 'старое';
  sb.openCustomerLogin({ clearSession: false });
  assert.equal(get('cust-login-phone').value, '');
});
test('повторный вызов при открытой форме — набранное сохраняется (№189)', () => {
  const { sb, get } = sandbox();
  sb.openCustomerLogin({ clearSession: false });
  get('cust-login-phone').value = '+79990000000'; get('cust-login-pin').value = '1234';
  sb.openCustomerLogin({ clearSession: false });
  assert.equal(get('cust-login-phone').value, '+79990000000');
  assert.equal(get('cust-login-pin').value, '1234');
});
