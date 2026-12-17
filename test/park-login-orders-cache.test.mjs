/**
 * P0 16.12 «Рабочий стол пуст после входа»: после логина обычного логиста заказы не должны
 * стираться из state/кэша из-за нормализации adminOwnerFilter 'all' → spaceId в первом reconcile,
 * а сам фильтр должен быть выставлен уже на входе (до pull/рендера).
 * Запуск: node --test web-preview/test/park-login-orders-cache.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const SPACE_A = 'b713867e-1c60-4391-bf27-8262c1206e11';
const SPACE_B = 'space-other';

function mockRoleGlobals(sandbox) {
  vm.runInContext(
    `globalThis.__isSuper = false;
     globalThis.__role = 'admin';
     globalThis.isSuperAdmin = () => !!globalThis.__isSuper;
     globalThis.armadaApiTokenRole = () => globalThis.__role;`,
    sandbox,
  );
}

function setAdminState(sandbox, { admin, isSuper, orders, filter = 'all' }) {
  vm.runInContext(
    `globalThis.__isSuper = ${isSuper ? 'true' : 'false'};
     currentAdmin = ${JSON.stringify(admin)};
     state.adminOwnerFilter = ${JSON.stringify(filter)};
     state.orders = ${JSON.stringify(orders)};
     state.shifts = [];
     armadaOrderCacheScopeKey = '';`,
    sandbox,
  );
}

test('P0: ключ кэша заказов обычного логиста не зависит от adminOwnerFilter (all → spaceId)', () => {
  const { sandbox } = loadAdminBootScripts('store.js');
  mockRoleGlobals(sandbox);
  sandbox.saveAdminSession = () => {};
  sandbox.persist = () => {};
  const admin = { id: 'admin-super', name: 'Наволоцкий Е.Н.', isSuper: false, spaceId: SPACE_A };
  setAdminState(sandbox, {
    admin,
    isSuper: false,
    orders: [
      { id: 'o17', spaceId: SPACE_A },
      { id: 'o16', spaceId: SPACE_A },
      { id: 'o1', spaceId: SPACE_A },
    ],
    filter: 'all',
  });
  // Старт pullRemoteUpdates('admin-login'): ключ запоминается до нормализации фильтра.
  vm.runInContext('armadaClearOrdersCacheOnAdminScopeChange();', sandbox);
  const keyBefore = vm.runInContext('armadaOrderCacheScopeKey', sandbox);
  assert.match(keyBefore, new RegExp(`^admin-super\\|admin\\|${SPACE_A}\\|${SPACE_A}$`));
  // Первый reconcile после sync: фильтр нормализуется на своё пространство.
  vm.runInContext(`state.adminOwnerFilter = ${JSON.stringify(SPACE_A)};`, sandbox);
  vm.runInContext('armadaClearOrdersCacheOnAdminScopeChange();', sandbox);
  const keyAfter = vm.runInContext('armadaOrderCacheScopeKey', sandbox);
  assert.equal(keyAfter, keyBefore, 'ключ не должен меняться при нормализации фильтра');
  assert.equal(sandbox.state.orders.length, 3, 'заказы не должны стираться');
  assert.deepEqual(
    Array.from(sandbox.state.orders, (o) => o.id),
    ['o17', 'o16', 'o1'],
  );
});

test('P0: смена кабинета супер-админа по-прежнему меняет ключ и чистит кэш заказов', () => {
  const { sandbox } = loadAdminBootScripts('store.js');
  mockRoleGlobals(sandbox);
  sandbox.saveAdminSession = () => {};
  sandbox.persist = () => {};
  const admin = { id: 'admin-super', name: 'Супер', isSuper: true, spaceId: SPACE_A };
  setAdminState(sandbox, {
    admin,
    isSuper: true,
    orders: [{ id: 'o17', spaceId: SPACE_A }],
    filter: 'all',
  });
  vm.runInContext('armadaClearOrdersCacheOnAdminScopeChange();', sandbox);
  const keyAll = vm.runInContext('armadaAdminOrderCacheScopeKey()', sandbox);
  vm.runInContext(`state.adminOwnerFilter = ${JSON.stringify(SPACE_B)};`, sandbox);
  const keyCabinet = vm.runInContext('armadaAdminOrderCacheScopeKey()', sandbox);
  assert.notEqual(keyCabinet, keyAll, 'у супера кабинет входит в ключ');
  vm.runInContext('armadaClearOrdersCacheOnAdminScopeChange();', sandbox);
  assert.equal(sandbox.state.orders.length, 0, 'смена кабинета супера чистит кэш заказов');
});

test('P0: смена логиста/кабинета (другой adminId или spaceId) по-прежнему чистит кэш', () => {
  const { sandbox } = loadAdminBootScripts('store.js');
  mockRoleGlobals(sandbox);
  sandbox.saveAdminSession = () => {};
  sandbox.persist = () => {};
  setAdminState(sandbox, {
    admin: { id: 'admin-a', name: 'A', isSuper: false, spaceId: SPACE_A },
    isSuper: false,
    orders: [{ id: 'o17', spaceId: SPACE_A }],
  });
  vm.runInContext('armadaClearOrdersCacheOnAdminScopeChange();', sandbox);
  // Вход другим логистом другого пространства: ключ должен отличаться → кэш очищается.
  vm.runInContext(
    `currentAdmin = { id: 'admin-b', name: 'B', isSuper: false, spaceId: '${SPACE_B}' };
     state.adminOwnerFilter = '${SPACE_B}';`,
    sandbox,
  );
  vm.runInContext('armadaClearOrdersCacheOnAdminScopeChange();', sandbox);
  assert.equal(sandbox.state.orders.length, 0);
});

test('P0: loginAdmin сразу выставляет adminOwnerFilter = spaceId обычного логиста', async () => {
  const { sandbox } = loadAdminBootScripts('auth.js');
  const $ = sandbox.$;
  $('admin-login-inn').value = '7802655283';
  $('pin-input').value = '456802';
  // Изолируем вход от сети/рендера/побочных эффектов: проверяем именно нормализацию фильтра.
  sandbox.armadaDeferUntilBoot = () => false;
  sandbox.verifyAdminViaApi = async () => ({
    ok: true,
    adm: {
      id: 'admin-super',
      name: 'Наволоцкий Е.Н.',
      isSuper: false,
      superCapable: true,
      spaceId: SPACE_A,
      staffRole: 'logist',
    },
  });
  Object.assign(sandbox, {
    bumpAdminLoginListRefreshGen: () => {},
    upsertAdminInStateWithoutPin: () => {},
    persistLocalOnly: () => {},
    armadaClearRoleSessionsExcept: () => {},
    armadaClampStateToAdminTenant: () => {},
    saveAdminSession: () => {},
    markAdminPinOk: () => {},
    pushAdminLogin: () => {},
    touchAdminPresence: () => {},
    startPresenceHeartbeat: () => {},
    rememberArmadaApiAuthOpts: () => {},
    armadaApiTokenRole: () => 'admin',
    armadaApiVerifyAdmin: async () => null,
    pullRemoteUpdates: async () => false,
    persist: () => {},
    updateAdminChrome: () => {},
    routeAdminAfterLogin: () => {},
    seedAdminInboxNotifySnapshot: () => {},
    syncAdminNotifyToggle: () => {},
    finishSplashOnce: () => {},
    clearEntrySkin: () => {},
  });
  vm.runInContext('state.adminOwnerFilter = "all"; currentAdmin = null;', sandbox);
  await sandbox.loginAdmin();
  assert.equal(vm.runInContext('state.adminOwnerFilter', sandbox), SPACE_A);
  const cur = vm.runInContext('currentAdmin', sandbox);
  assert.equal(cur.id, 'admin-super');
  assert.equal(cur.isSuper, false);
  assert.equal(cur.spaceId, SPACE_A);
});

test('P0: loginAdmin супер-админа не меняет прежнее поведение фильтра', async () => {
  const { sandbox } = loadAdminBootScripts('auth.js');
  const $ = sandbox.$;
  $('admin-login-inn').value = '7802655283';
  $('pin-input').value = '456802';
  sandbox.armadaDeferUntilBoot = () => false;
  sandbox.verifyAdminViaApi = async () => ({
    ok: true,
    adm: {
      id: 'admin-platform',
      name: 'Супер',
      isSuper: true,
      superCapable: true,
      spaceId: null,
      staffRole: 'logist',
    },
  });
  Object.assign(sandbox, {
    bumpAdminLoginListRefreshGen: () => {},
    upsertAdminInStateWithoutPin: () => {},
    persistLocalOnly: () => {},
    armadaClearRoleSessionsExcept: () => {},
    armadaClampStateToAdminTenant: () => {},
    saveAdminSession: () => {},
    markAdminPinOk: () => {},
    pushAdminLogin: () => {},
    touchAdminPresence: () => {},
    startPresenceHeartbeat: () => {},
    rememberArmadaApiAuthOpts: () => {},
    armadaApiTokenRole: () => 'admin',
    armadaApiVerifyAdmin: async () => null,
    pullRemoteUpdates: async () => false,
    persist: () => {},
    updateAdminChrome: () => {},
    routeAdminAfterLogin: () => {},
    seedAdminInboxNotifySnapshot: () => {},
    syncAdminNotifyToggle: () => {},
    finishSplashOnce: () => {},
    clearEntrySkin: () => {},
  });
  vm.runInContext('state.adminOwnerFilter = "all"; currentAdmin = null;', sandbox);
  await sandbox.loginAdmin();
  assert.equal(vm.runInContext('state.adminOwnerFilter', sandbox), 'all');
});
