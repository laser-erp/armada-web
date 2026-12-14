import { loadAppCoreParts, loadStoreParts } from './app-core-parts.mjs';
/**
 * Призрак смены: локальная открытая без driverId / не на сервере не попадает в findOpenShift;
 * mergeLocalShifts не воскрешает; 409 rev_conflict — одно обновление с сервера, без зацикливания.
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
import { jsonResponse, loadOrderSaveSandbox } from './order-save-409-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadSandbox(fetchImpl) {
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
    document: {
      querySelector: () => null,
      getElementById: () => null,
      addEventListener() {},
      hidden: false,
    },
    location: { href: 'http://localhost/v/', pathname: '/v/' },
    addEventListener() {},
    navigator: { onLine: true },
    setTimeout,
    clearTimeout,
    uuid: () => '00000000-0000-4000-8000-000000000099',
    bumpDataEpoch() {},
    DEFAULT_VEHICLES: [{ plate: 'A000TE99', companyId: 'co1' }],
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
    loadCustomerPortalSyncQueue() {
      return [];
    },
    adminOrderNeedsPush() {
      return false;
    },
    API_BASE: 'http://localhost/armada-api',
    DRIVER: 'Иванов',
    DRIVER_COMPANY_ID: 'co1',
    fetch: fetchImpl,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  storageSetDriverSession(sandbox);

  loadStoreParts((c, f) => vm.runInNewContext(c, sandbox, { filename: f })); // фаза 7.4: core/store до store.js
  vm.runInNewContext(patchStoreSrcForNodeTests(movedFullSource('store.js')), sandbox, {
    filename: 'store.js',
  });
  runSyncModulesInSandbox(sandbox);
  runCoreBeforeAppInSandbox(sandbox);
  sandbox.state = sandbox.__armadaState || sandbox.globalThis.__armadaState;

  const appSrc = movedFullSource('app.js');
  const bootMarker = '// Сессию на /a/ /v/ /z/ восстанавливает boot()';
  const bootAt = appSrc.indexOf(bootMarker);
  const appNoBoot = bootAt > 0 ? appSrc.slice(0, bootAt).trimEnd() : appSrc;
  loadAppCoreParts((c, f) => vm.runInNewContext(c, sandbox, { filename: f })); // фаза 7.4: core/app до app.js
  vm.runInNewContext(appNoBoot, sandbox, { filename: 'app.js' });

  return sandbox;
}

function storageSetDriverSession(sb) {
  sb.localStorage.setItem(
    'armada_driver_session_v1',
    JSON.stringify({ name: 'Иванов', id: 'drv-live', companyId: 'co1' }),
  );
}

// —— findOpenShift: призрак без driverId, живая смена drv-live ——
{
  const sb = loadSandbox(async () => jsonResponse(404, {}));
  sb.state.shifts = [
    {
      id: 'ghost-e479',
      startedAt: '2026-09-26T08:00:00.000Z',
      endedAt: null,
      vehiclePlate: 'A000TE99',
      ownCompanyId: 'co1',
      orders: [],
    },
    {
      id: 'live-f936',
      startedAt: '2026-10-25T08:00:00.000Z',
      endedAt: null,
      driverId: 'drv-live',
      driverName: 'Иванов',
      ownCompanyId: 'co1',
      vehiclePlate: 'B111BB77',
      odometer: 100310,
      fuelLiters: 50,
      gur: 'max',
      coolant: 'max',
      oil: 'max',
      light: { lowBeam: 'ok', brake: 'ok', turn: 'ok' },
      completedAt: '2026-10-25T08:30:00.000Z',
    },
  ];
  sb.state.shift = structuredClone(sb.state.shifts[0]);
  const open = sb.findOpenShift();
  assert.equal(open && open.id, 'live-f936');
  assert.ok(sb.state.shifts.find((s) => s.id === 'ghost-e479').endedAt);
}

// —— mergeLocalShifts не добавляет призрака после applyPayload ——
{
  const sb = loadSandbox(async () => jsonResponse(404, {}));
  const live = {
    id: 'live-f936',
    startedAt: '2026-10-25T08:00:00.000Z',
    endedAt: null,
    driverId: 'drv-live',
    driverName: 'Иванов',
    ownCompanyId: 'co1',
    vehiclePlate: 'B111BB77',
  };
  const ghost = {
    id: 'ghost-e479',
    startedAt: '2026-09-26T08:00:00.000Z',
    endedAt: null,
    vehiclePlate: 'A000TE99',
    ownCompanyId: 'co1',
  };
  sb.state.shifts = [live];
  sb.applyPayload({ dataEpoch: 2, orders: [], shifts: [live] }, { remoteSeq: true });
  assert.equal(sb.mergeLocalShifts([ghost]), false);
  assert.equal(sb.state.shifts.some((s) => s.id === 'ghost-e479'), false);
}

// —— rev_conflict: один refresh, без четырёх PATCH подряд ——
{
  let patchCount = 0;
  const serverShift = {
    id: 'sh-conflict',
    spaceId: 'sp1',
    driverId: 'drv-live',
    driverName: 'Иванов',
    startedAt: '2026-10-25T08:00:00.000Z',
    endedAt: '2026-10-25T20:00:00.000Z',
    _entityRev: 6,
  };
  const driverJwt = `hdr.${Buffer.from(JSON.stringify({ role: 'driver', exp: 9999999999 })).toString('base64')}.sig`;
  const sb = loadOrderSaveSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    if (u.includes('/state') && method === 'GET') {
      return jsonResponse(200, {
        id: 'rec1',
        payload: { dataEpoch: 20, orders: [], shifts: [serverShift] },
      });
    }
    if (u.includes('/shifts/') && method === 'PATCH') {
      patchCount++;
      return jsonResponse(409, { error: 'rev_conflict', rev: 6 });
    }
    return jsonResponse(404, {});
  });
  sb.localStorage.setItem('armada_api_token_v1', driverJwt);
  sb.API_BASE = 'http://localhost/armada-api';
  sb.armadaApiTokenRole = () => 'driver';
  sb.ensureArmadaApiToken = async () => true;
  sb.DRIVER = 'Иванов';
  sb.state.shift = {
    id: 'sh-conflict',
    spaceId: 'sp1',
    driverId: 'drv-live',
    driverName: 'Иванов',
    startedAt: '2026-10-25T08:00:00.000Z',
    endedAt: null,
    _entityRev: 5,
  };
  sb.state.shifts = [structuredClone(sb.state.shift)];
  const r = await sb.persistDriverShiftImmediate({});
  assert.ok(r.ok || r.skipped || r.closedOnServer, JSON.stringify(r));
  assert.ok(patchCount <= 1, `PATCH count ${patchCount}`);
  assert.equal(sb.state.shift, null);
}

console.log('shift-ghost-prune.test.mjs OK');
