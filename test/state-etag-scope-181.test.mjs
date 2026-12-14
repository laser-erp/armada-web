// БАГИ №181: ETag состояния привязан к режиму (суперадмин/кабинет) и пользователю — после переключения щита не шлём старый.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function sb() {
  const mem = new Map();
  const s = {
    localStorage: { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) },
    ARMADA_STATE_ETAG_KEY: 'armada_state_etag_v1', currentAdmin: { id: 'admin-super' }, DRIVER: '', superOn: false, console,
  };
  s.armadaAdminIsSuperSession = () => s.superOn;
  vm.createContext(s);
  vm.runInContext(readFileSync(path.join(WP, 'core/store/store-armada-state-etag-get.js'), 'utf8'), s);
  return s;
}
test('№181: ETag кабинета не уходит после включения суперадмина и обратно — пока не получен новый', () => {
  const s = sb();
  s.armadaStateEtagSet('"tenant-1"');
  assert.equal(s.armadaStateEtagGet(), '"tenant-1"');
  s.superOn = true;
  assert.equal(s.armadaStateEtagGet(), '', 'в суперадмине старый ETag кабинета не используем');
  s.armadaStateEtagSet('"super-1"');
  s.superOn = false;
  assert.equal(s.armadaStateEtagGet(), '', 'вернулись в кабинет — ETag суперадмина не используем, нужен полный ответ');
});
test('№181: другой пользователь — старый ETag не используем', () => {
  const s = sb();
  s.armadaStateEtagSet('"a"');
  s.currentAdmin = { id: 'other' };
  assert.equal(s.armadaStateEtagGet(), '');
});
