import { loadAppCoreParts } from './app-core-parts.mjs';
/**
 * Sandbox store + app (без boot) для тестов путей отмены заказа.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { runStoreStackInSandbox, runTenantGuardsInSandbox } from './armada-test-fetch.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadOrderCancelSandbox(overrides = {}) {
  const els = new Map();
  const ev = { addEventListener() {}, removeEventListener() {} };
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
    localStorage: {
      _: {},
      getItem(k) {
        return this._[k] ?? null;
      },
      setItem(k, v) {
        this._[k] = String(v);
      },
    },
    sessionStorage: { _: {}, getItem() { return null; }, setItem() {} },
    document: {
      ...ev,
      querySelector: () => null,
      getElementById: (id) => els.get(id) || { id, style: {}, value: '', onclick: null },
      createElement: () => ({ style: {} }),
      querySelectorAll: () => [],
      body: { classList: { add() {}, remove() {} } },
    },
    location: { href: 'http://localhost/a/', pathname: '/a/', assign() {}, replace() {} },
    navigator: { userAgent: 'node', onLine: true },
    history: { pushState() {}, replaceState() {} },
    ...ev,
    setTimeout,
    clearTimeout,
    fetch: async () => ({ ok: false, json: async () => ({}) }),
    AbortController: class {
      constructor() {
        this.signal = { aborted: false };
      }
      abort() {
        this.signal.aborted = true;
      }
    },
    confirm: () => true,
    alert: () => {},
    bumpDataEpoch: () => {},
    persist: () => {},
    persistCustomerPortalOrderImmediate: async () => ({ ok: true }),
    canAdminSeeOrder: () => true,
    ...overrides,
  };
  sandbox.$ = (id) => {
    if (!els.has(id)) els.set(id, { id, style: {}, value: '', onclick: null });
    return els.get(id);
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const appSrc = movedFullSource('app.js');
  const bootMarker = '// Сессию на /a/ /v/ /z/ восстанавливает boot()';
  const bootAt = appSrc.indexOf(bootMarker);
  const appNoBoot = bootAt > 0 ? appSrc.slice(0, bootAt).trimEnd() : appSrc;

  runStoreStackInSandbox(sandbox);
  vm.runInNewContext(movedFullSource('auth.js'), sandbox, { filename: 'auth.js' });
  runTenantGuardsInSandbox(sandbox);
  loadAppCoreParts((c, f) => vm.runInNewContext(c, sandbox, { filename: f })); // фаза 7.4: core/app до app.js
  vm.runInNewContext(appNoBoot, sandbox, { filename: 'app.js' });
  // функции, перенесённые из app.js в модули кабинета (фаза 7.3)
  for (const rel of ['cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-delete-cancel.js', 'cabinets/customer/blocks/portal/customer-portal-helpers.js']) {
    vm.runInContext(movedFullSource(rel), sandbox, { filename: rel }); // фаза 7.4: части + остаток
  }
  vm.runInContext(
    'persist = function(){}; persistLocalOnly = function(){}; pushServerStateQueued = async function(){ return {ok:true}; }; persistAdminOrderImmediate = async function(){ return { ok: true }; };',
    sandbox,
  );

  return sandbox;
}

export function setSandboxAdmin(sb, admin) {
  vm.runInContext(`currentAdmin = ${JSON.stringify(admin)};`, sb);
}

export function setSandboxCustomer(sb, customer) {
  vm.runInContext(`currentCustomer = ${JSON.stringify(customer)};`, sb);
}

export function setSandboxDriver(sb, name, companyId = null) {
  const drv = JSON.stringify(name || '');
  const co = companyId == null ? 'null' : JSON.stringify(companyId);
  vm.runInContext(`DRIVER = ${drv}; DRIVER_COMPANY_ID = ${co};`, sb);
  sb.localStorage.setItem(
    'armada_driver_session_v1',
    JSON.stringify({ name, id: 'drv-test', companyId: companyId || null }),
  );
}

export function baseOrder(id, extra = {}) {
  return {
    id,
    sequentialNumber: 1,
    spaceId: 'sp-test',
    customerId: 'co-cust',
    customer: 'Клиент',
    driverName: 'Иванов И.И.',
    driverId: 'drv-test',
    ownFleetDriverId: 'drv-test',
    vehiclePlate: 'А111АА77',
    createdAt: '2026-10-11T08:00:00.000Z',
    ...extra,
  };
}
