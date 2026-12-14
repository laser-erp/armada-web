import { loadStoreParts } from './app-core-parts.mjs';
/**
 * order.html: standalone store без app.js — applyPayload не падает на healAllOrders.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { patchStoreSrcForNodeTests, runSyncModulesInSandbox } from './armada-test-fetch.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('applyPayload без healAllOrders не бросает ReferenceError', () => {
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
    parseInt,
    parseFloat,
    isNaN,
    Infinity,
    structuredClone: (o) => JSON.parse(JSON.stringify(o)),
    localStorage: { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } },
    sessionStorage: { _: {}, getItem() { return null; }, setItem() {} },
    document: { querySelector: () => null, getElementById: () => null, createElement: () => ({ style: {}, classList: { add() {}, remove() {} } }), querySelectorAll: () => [], body: { style: {} }, documentElement: { style: {} }, addEventListener() {}, removeEventListener() {} },
    location: { href: 'http://localhost/order.html', pathname: '/order.html', hostname: 'localhost', search: '', assign() {}, replace() {} },
    navigator: { userAgent: 'node', onLine: true },
    history: { pushState() {}, replaceState() {} },
    setTimeout,
    clearTimeout,
    fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    AbortController: class { constructor() { this.signal = { aborted: false }; } abort() { this.signal.aborted = true; } },
    crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000011' },
    uuid: () => 'uuid-1',
    bumpDataEpoch: () => {},
    bumpDataEpochAuto: () => {},
    healOrphanOrdersIntoShifts: () => {},
    purgeCancelledOrders: () => {},
    migrateArmadaSxOrderReqs: () => {},
    addEventListener() {},
    removeEventListener() {},
    window: null,
  };
  sandbox.window = sandbox;
  sandbox.window.addEventListener = sandbox.addEventListener;
  sandbox.window.removeEventListener = sandbox.removeEventListener;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.ARMADA_PUBLIC_ORDER_STANDALONE = true;

  loadStoreParts((c, f) => vm.runInNewContext(c, sandbox, { filename: f })); // фаза 7.4: core/store до store.js
  vm.runInNewContext(patchStoreSrcForNodeTests(movedFullSource('store.js')), sandbox, {
    filename: 'store.js',
  });
  runSyncModulesInSandbox(sandbox);
  sandbox.state = sandbox.__armadaState || sandbox.globalThis.__armadaState;
  sandbox.state.orders = [];
  sandbox.state.shifts = [];
  sandbox.state.companies = [{ id: 'co-own', name: 'ООО «Армада»', roles: ['own'], spaceId: 'sp1' }];
  sandbox.state.spaces = [{ id: 'sp1', name: 'ООО «Армада»', ownCompanyId: 'co-own' }];
  sandbox.state.admins = [{ id: 'adm1', name: 'Логист', spaceId: 'sp1' }];
  sandbox.state.dataEpoch = 1;

  const snap = JSON.stringify(sandbox.snapshot());
  assert.equal(typeof sandbox.applyPayload, 'function');
  sandbox.applyPayload(JSON.parse(snap), { remoteSeq: false });
});
