// БАГИ №187 шаг 2: вход хранится отдельно по кабинетам (/a /v /o /z) — вкладка логиста не подменяет вход водителя.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs';

const SRC = movedFullSource('core/store/store-migrate-armada-api-token-storage.js');
const jwt = (role) => 'h.' + Buffer.from(JSON.stringify({ role, exp: 9999999999 })).toString('base64url') + '.s';

function tab(pathname, ls) {
  const store = ls || new Map();
  const sb = {
    location: { pathname },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    ARMADA_API_TOKEN_KEY: 'armada_api_token_v1', ARMADA_API_ROLE_TOKEN_KEY: 'armada_api_role_token_v1', ARMADA_API_SYNC_TOKEN_KEY: 'armada_api_sync_token_v1',
    armadaApiTokenStorageMigrated: false, etagCleared: 0,
  };
  sb.armadaStateEtagClear = () => { sb.etagCleared++; };
  vm.createContext(sb);
  vm.runInContext(SRC.replace(/^let armadaApiTokenStorageMigrated.*$/m, ''), sb);
  if (typeof sb.decodeArmadaJwtPayload !== 'function') {
    sb.decodeArmadaJwtPayload = (t) => { try { return JSON.parse(Buffer.from(String(t).split('.')[1], 'base64url').toString()); } catch { return null; } };
  }
  return { sb, store };
}

test('логист в /a не подменяет вход водителя в /v', () => {
  const ls = new Map();
  const v = tab('/v/', ls); const a = tab('/a/', ls);
  v.sb.setArmadaApiRoleToken(jwt('driver'));
  a.sb.setArmadaApiRoleToken(jwt('admin'));
  assert.match(v.sb.armadaApiRoleToken(), /\./);
  assert.equal(v.sb.decodeArmadaJwtPayload(v.sb.armadaApiRoleToken()).role, 'driver');
  assert.equal(a.sb.decodeArmadaJwtPayload(a.sb.armadaApiRoleToken()).role, 'admin');
});

test('вход с регистрации (общая запись) подхватывается своим кабинетом и не чужим', () => {
  const ls = new Map([['armada_api_role_token_v1', jwt('owner_driver')]]);
  assert.equal(tab('/o/', ls).sb.decodeArmadaJwtPayload(tab('/o/', ls).sb.armadaApiRoleToken()).role, 'owner_driver');
  assert.equal(tab('/v/', ls).sb.armadaApiRoleToken(), '', 'водительский кабинет не берёт вход частника');
});

test('выход водителя не выкидывает логиста из соседней вкладки', () => {
  const ls = new Map();
  const v = tab('/v/', ls); const a = tab('/a/', ls);
  v.sb.setArmadaApiRoleToken(jwt('driver'));
  a.sb.setArmadaApiRoleToken(jwt('admin'));
  v.sb.setArmadaApiRoleToken('');
  assert.equal(v.sb.armadaApiRoleToken(), '');
  assert.equal(a.sb.decodeArmadaJwtPayload(a.sb.armadaApiRoleToken()).role, 'admin');
});

test('страницы без кабинета (регистрация, главная) — общая запись, как раньше', () => {
  const ls = new Map();
  const r = tab('/logist-register.html', ls);
  r.sb.setArmadaApiRoleToken(jwt('admin'));
  assert.equal(ls.get('armada_api_role_token_v1') != null, true);
  assert.equal(r.sb.decodeArmadaJwtPayload(r.sb.armadaApiRoleToken()).role, 'admin');
});
