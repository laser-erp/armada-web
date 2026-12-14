import { loadAppCoreParts, loadStoreParts } from './app-core-parts.mjs';
/**
 * «Призраки»: локальные заказы, которых нет в ответе сервера, убираются после prune;
 * pending (очередь портала / adminOrderNeedsPush) остаются.
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  patchStoreSrcForNodeTests,
  runCoreBeforeAppInSandbox,
  runSyncModulesInSandbox,
} from './armada-test-fetch.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadSandbox() {
  const sandbox = {
    console,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Date,
    Set,
    Map,
    Promise,
    RegExp,
    Error,
    structuredClone: (o) => JSON.parse(JSON.stringify(o)),
    localStorage: {
      _: {},
      getItem(k) {
        return this._[k] ?? null;
      },
      setItem(k, v) {
        this._[k] = String(v);
      },
      removeItem(k) {
        delete this._[k];
      },
    },
    sessionStorage: { _: {}, getItem() { return null; }, setItem() {} },
    document: { querySelector: () => null, addEventListener() {}, hidden: false },
    location: { href: 'http://localhost/a/', pathname: '/a/' },
    addEventListener() {},
    navigator: { onLine: true },
    setTimeout,
    clearTimeout,
    uuid: () => '00000000-0000-4000-8000-000000000001',
    bumpDataEpoch() {},
    DEFAULT_VEHICLES: [],
    DEFAULT_DRIVERS: [],
    DEFAULT_FINANCE: {},
    RETIRED_ORDER_IDS: new Set(),
    deletedOrderIdSet() {
      return new Set();
    },
    stripCancelledFromOrders(list) {
      return list || [];
    },
    normalizeFleetVehicle: (v) => v,
    normalizeFinance: (f) => f,
    mergeAdminAuthFromRemote() {},
    migrateCompanies() {},
    migrateAdmins() {},
    migrateSpaces() {},
    migrateDriverPins() {},
    migrateDriverOwners() {},
    migrateCompanyFinance() {},
    migrateArmadaSxOrderReqs() {},
    purgeDeletedDrivers() {},
    syncSequentialCounter() {
      return false;
    },
    ensureRoutePoints() {},
    mergeLocalShifts() {
      return false;
    },
    loadCustomerPortalSyncQueue() {
      return sandbox._portalQ || [];
    },
    adminOrderNeedsPush(o) {
      return !!(o && (o._pendingPush || o._entityRev == null));
    },
    API_BASE: 'http://localhost/armada-api',
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  loadStoreParts((c, f) => vm.runInNewContext(c, sandbox, { filename: f })); // фаза 7.4: core/store до store.js
  vm.runInNewContext(patchStoreSrcForNodeTests(movedFullSource('store.js')), sandbox, {
    filename: 'store.js',
  });
  runSyncModulesInSandbox(sandbox);
  sandbox.state = sandbox.__armadaState || sandbox.globalThis.__armadaState;
  sandbox.state.orders = [];
  sandbox.state.shifts = [];

  const appSrc = movedFullSource('app.js');
  const bootMarker = '// Сессию на /a/ /v/ /z/ восстанавливает boot()';
  const bootAt = appSrc.indexOf(bootMarker);
  const appNoBoot = bootAt > 0 ? appSrc.slice(0, bootAt).trimEnd() : appSrc;
  runCoreBeforeAppInSandbox(sandbox);
  loadAppCoreParts((c, f) => vm.runInNewContext(c, sandbox, { filename: f })); // фаза 7.4: core/app до app.js
  vm.runInNewContext(appNoBoot, sandbox, { filename: 'app.js' });

  return sandbox;
}

const sb = loadSandbox();

// ghost уходит после prune
sb.state.orders = [
  { id: 'ghost-aug', spaceId: 'staging-space', createdAt: '2026-08-21T10:00:00.000Z', _entityRev: 3 },
  { id: 'on-server', spaceId: 'staging-space', createdAt: '2026-10-15T10:00:00.000Z', _entityRev: 1 },
];
const remote = { orders: [{ id: 'on-server', spaceId: 'staging-space' }], dataEpoch: 5 };
assert.equal(sb.pruneLocalOrdersAbsentFromRemote(remote), true);
assert.deepEqual(sb.state.orders.map((o) => o.id), ['on-server']);

// pending остаётся, ghost уходит
sb.state.orders = [
  { id: 'ghost-2', spaceId: 'staging-space', _entityRev: 2 },
  { id: 'draft-local', spaceId: 'staging-space', _localPendingSync: true, _entityRev: null },
];
const pr2 = sb.pruneLocalOrdersAbsentFromRemote({ orders: [], dataEpoch: 6 });
assert.equal(pr2, true, `prune pending case changed=${pr2} ids=${sb.state.orders.map((o) => o.id).join(',')}`);
assert.equal(sb.state.orders.length, 1);
assert.equal(sb.state.orders[0].id, 'draft-local');

// mergeLocalOrders не воскрешает ghost
sb.state.orders = [{ id: 'on-server', spaceId: 'staging-space' }];
const local = [
  { id: 'ghost-aug', spaceId: 'staging-space', closedAt: null, _entityRev: 2 },
];
assert.equal(sb.mergeLocalOrders(local), false);
assert.equal(sb.state.orders.length, 1);

console.log('order-ghost-prune.test.mjs OK');
