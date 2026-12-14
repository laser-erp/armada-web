// БАГИ №182: «Неверный PIN» только при invalid_pin; другой 401 — «срок входа истёк» с подсказкой, что делать.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function sb(status, body) {
  const s = { console, API_BASE: 'https://x/armada-api', armadaApiRoleToken: () => 't', $: () => null, document: undefined };
  s.fetch = async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });
  vm.createContext(s);
  vm.runInContext(movedFullSource('admin-super-elevate.js'), s);
  return s;
}
test('№182: 401 invalid_pin → неверный PIN', async () => {
  const r = await sb(401, { error: 'invalid_pin' }).armadaApiSuperElevate('1234');
  assert.equal(r.invalidPin, true);
  assert.equal(r.sessionExpired, undefined);
});
test('№182: 401 без invalid_pin (истёк вход) → sessionExpired', async () => {
  const r = await sb(401, { error: 'unauthorized' }).armadaApiSuperElevate('1234');
  assert.equal(r.sessionExpired, true);
  assert.equal(r.invalidPin, undefined);
});
test('№182: полоса «Срок входа истёк» с подсказкой, один раз', () => {
  const kids = [];
  const document = {
    body: { appendChild: (el) => kids.push(el) },
    getElementById: (id) => kids.find((k) => k.id === id) || null,
    createElement: () => ({ style: {}, setAttribute() {}, id: '', textContent: '' }),
  };
  const s = { document, console, currentAdmin: { id: 'a' } };
  vm.createContext(s);
  vm.runInContext(readFileSync(path.join(WP, 'core/store/store-session-expired-notice.js'), 'utf8'), s);
  assert.equal(s.armadaShowSessionExpiredNotice(), true);
  s.armadaShowSessionExpiredNotice();
  assert.equal(kids.length, 1);
  assert.match(kids[0].textContent, /В целях безопасности мы вышли.*Войдите снова/);
});

test('№182: на экране входа (никто не вошёл) полосу не показываем', () => {
  const document = { body: { appendChild() { throw new Error('не должно'); } }, getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {} }) };
  const s = { document, console, currentAdmin: null, DRIVER: '' };
  vm.createContext(s);
  vm.runInContext(readFileSync(path.join(WP, 'core/store/store-session-expired-notice.js'), 'utf8'), s);
  assert.equal(s.armadaShowSessionExpiredNotice(), false);
});

test('№182: логист — выход сразу (без вопроса), экран входа и причина', () => {
  const kids = [];
  const calls = [];
  const document = { body: { appendChild: (el) => kids.push(el) }, getElementById: (id) => kids.find((k) => k.id === id) || null, createElement: () => ({ style: {}, setAttribute() {} }) };
  const s = { document, console, currentAdmin: { id: 'a' },
    clearAdminSession: () => calls.push('session'), setArmadaApiToken: (t) => calls.push('token:' + t),
    getEntryMode: () => 'admin', goEntryLanding: (m) => calls.push('landing:' + m), armadaConfirm: () => { throw new Error('без вопроса'); } };
  vm.createContext(s);
  vm.runInContext(readFileSync(path.join(WP, 'core/store/store-session-expired-notice.js'), 'utf8'), s);
  assert.equal(s.armadaHandleSessionExpired(), true);
  assert.equal(s.currentAdmin, null);
  assert.deepEqual(calls, ['session', 'token:', 'landing:admin']);
  assert.match(kids[0].textContent, /В целях безопасности/);
});
