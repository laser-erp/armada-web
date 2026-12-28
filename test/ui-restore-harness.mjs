import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');
const screensSrc = read('core/nav/armada-ui-restore-screens.js');
const hooksSrc = read('core/nav/armada-ui-restore-hooks.js');
const mainSrc = read('core/nav/armada-ui-restore.js');

export function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    key(i) { return Array.from(map.keys())[i] ?? null; },
    get length() { return map.size; },
    dump() { return Object.fromEntries(map); },
  };
}
function cls() {
  const s = new Set();
  return {
    add(...c) { c.forEach((x) => s.add(x)); },
    remove(...c) { c.forEach((x) => s.delete(x)); },
    contains(x) { return s.has(x); },
    toggle(x, force) { const f = force === undefined ? !s.has(x) : !!force; if (f) s.add(x); else s.delete(x); return f; },
  };
}
export function makeScreen(id, show = false) {
  const el = { id, classList: cls() };
  if (show) el.classList.add('show');
  return el;
}
const STUB_NAMES = [
  'show', 'renderAdmin', 'openDetail', 'openAdminDocuments', 'setAdminDocumentsTab', 'openCabinetSettings',
  'openCatalogs', 'openCatalogsFromCabinet', 'openDriverCard', 'openVehicleCard', 'openClaimExchange',
  'openAdminTasks', 'openAdminPaymentCalendar', 'openAdminCustomerDebts', 'openAdminDayCheck', 'openAdminProfile',
  'openAdminEntitlements', 'openAdminPlans', 'openAdminRuns', 'openAdminBilling', 'openAdminLinks', 'openAdminSocial',
  'openAdminActivity', 'openAdminConnectLeads', 'openAdminCreateScreen', 'openAdminFuelScreen', 'setAdminNav',
  'setAdminOrdersView', 'renderStaffMechanic', 'renderStaffMedical', 'showDriverHome', 'showOrders', 'showShifts',
  'showEto', 'showCabinet', 'setCustomerPortalTab', 'ownerDriverShowView', 'isOwnerDriverCabinetActive', 'ownerDriverActivateUi',
];

export function makeSandbox(opts = {}) {
  const calls = [];
  const screenIds = ['admin', 'admin-docs-screen', 'admin-driver-card', 'admin-vehicle-card', 'admin-cabinet-settings-screen',
    'admin-catalogs-screen', 'admin-tasks-screen', 'admin-pay-calendar-screen', 'admin-detail', 'driver', 'customer-portal'];
  const shown = new Set(opts.show || ['admin']);
  const screens = screenIds.map((id) => makeScreen(id, shown.has(id)));
  const byId = new Map(screens.map((s) => [s.id, s]));
  const store = memoryStorage(opts.storage || {});
  const listeners = { doc: {}, win: {} };
  const panel = opts.panel ? { id: opts.panel } : null;
  const ownerView = opts.ownerView ? { id: 'owner-driver-view', dataset: { odView: opts.ownerView } } : null;
  const doc = {
    hidden: false,
    documentElement: {},
    body: {},
    listeners: listeners.doc,
    addEventListener(type, fn) { (this.listeners[type] || (this.listeners[type] = [])).push(fn); },
    querySelectorAll(sel) { return sel === '.screen.show' ? screens.filter((s) => s.classList.contains('show')) : []; },
    querySelector(sel) {
      if (sel === '#driver .driver-panel.show') return panel;
      return null;
    },
    getElementById(id) { return byId.get(id) || (ownerView && ownerView.id === id ? ownerView : null); },
  };
  const sb = {
    console, document: doc, sessionStorage: store,
    location: { pathname: opts.pathname || '/a/', search: '', hash: opts.hash || '' },
    history: { replaceState() {} },
    state: Object.assign({ orders: [], drivers: [], vehicles: [], adminFilter: 'all' }, opts.state || {}),
    currentAdmin: opts.admin === undefined ? { id: 'a1' } : opts.admin,
    DRIVER: opts.driver === undefined ? '' : opts.driver,
    DRIVER_COMPANY_ID: opts.driverCompany || '',
    currentCustomer: opts.customer === undefined ? null : opts.customer,
    syncStatus: opts.syncStatus || 'ok',
    adminDocsTab: 'buh', cabinetSettingsView: 'hub', catalogTab: 'companies', cabinetSettingsFromHub: false,
    driverClosedPeriod: 'week', custPortalTab: 'new', claimOrderId: '',
    adminOrdersView: () => opts.ordersView || 'kanban',
    canAdminSeeOrder: () => true, canEditDriverRecord: () => true, isMyFirmOrder: () => false,
    adminSuperUiActive: () => true, currentOwnCompany: () => ({ id: 'co' }), currentAdminStaffRole: () => '',
    ensureDriverHistCal() { calls.push('ensureDriverHistCal'); if (!sb.state.driverHistCal) sb.state.driverHistCal = {}; return sb.state.driverHistCal; },
    armadaDetailContextClear() { calls.push('clearDetail'); store.removeItem('armada_detail_id_v1'); },
    armadaDetailContextSave(id) { calls.push('saveDetail:' + id); },
    setTimeout() { return 1; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {},
  };
  for (const name of STUB_NAMES) sb[name] = (...args) => { const a = args.filter((v) => v !== undefined); calls.push(name + (a.length ? ':' + a.join(',') : '')); };
  if (opts.extra) Object.assign(sb, opts.extra);
  sb.window = sb; sb.self = sb;
  vm.createContext(sb);
  vm.runInContext(screensSrc, sb);
  vm.runInContext(hooksSrc, sb);
  vm.runInContext(mainSrc, sb);
  return {
    sb, doc, store, calls, screens, listeners,
    api: sb.ArmadaUiRestore,
    show(id) { screens.forEach((s) => s.classList.toggle('show', s.id === id)); },
    click(target) {
      for (const fn of listeners.doc.click || []) fn({ target });
    },
  };
}
export function place(over = {}) {
  return Object.assign({ path: '/a/', role: 'admin', actor: 'admin:a1', scope: 'space:all', screenId: 'admin', ts: Date.now() }, over);
}
