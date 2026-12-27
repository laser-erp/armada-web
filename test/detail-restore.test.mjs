import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');
const KEY = 'armada_detail_id_v1';
const moduleSrc = read('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-context.js');
const openDetailSrc = read('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js');
function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
  };
}
function memoryLocation(pathname = '/a/', hash = '') {
  return { pathname, search: '', hash };
}
function memoryHistory(location) {
  return {
    state: null,
    replaceState(state, title, url) {
      const u = new URL(url, 'https://staging.app.armada.sx');
      location.pathname = u.pathname;
      location.search = u.search;
      location.hash = u.hash;
    },
  };
}
function detailSandbox({ storage, location, orders, currentAdmin, openDetail, canSee, syncStatus = 'ok', alert } = {}) {
  const loc = location || memoryLocation();
  const sb = {
    console,
    state: { orders: orders || [] },
    currentAdmin: currentAdmin === undefined ? { id: 'a1' } : currentAdmin,
    sessionStorage: storage,
    location: loc,
    history: memoryHistory(loc),
    syncStatus,
    canAdminSeeOrder: canSee || (() => true),
    openDetail: openDetail || (() => {}),
    alert: alert || (() => {}),
    document: { querySelector: () => null },
    encodeURIComponent,
    decodeURIComponent,
  };
  vm.createContext(sb);
  vm.runInContext(moduleSrc, sb);
  return sb;
}

test('openDetail сохраняет заявку, другая заявка перезаписывает, «Назад» очищает', async () => {
  const storage = memoryStorage();
  const location = memoryLocation();
  const elements = {};
  const shown = [];
  const sb = {
    console,
    state: { orders: [{ id: 'order-1' }, { id: 'order-2' }] },
    currentAdmin: { id: 'a1' },
    sessionStorage: storage,
    location,
    history: memoryHistory(location),
    canAdminSeeOrder: () => true,
    recomputeOrderTimes: (o) => o,
    ensureOrderTimeStamps: (o) => o,
    adminHydrateOrderReqsForDisplay: () => {},
    metrics: () => ({}),
    logistOrderDetailRouteEditor: () => ({ readPointsFromDom: () => [], renderRouteEditor: () => {} }),
    logistOrderDetailFormCtx: () => ({}),
    logistOrderDetailFormHtml: () => '',
    logistOrderDetailWire1: () => ({}),
    logistOrderDetailWire2: () => ({}),
    logistOrderDetailSaveHandler: () => () => {},
    detailActions: { style: { display: '' } },
    $: (id) => (elements[id] = elements[id] || { style: {}, innerHTML: '', onclick: null }),
    show: (id) => shown.push(id),
    renderAdmin: () => {},
    alert: () => { throw new Error('alert не должен вызываться'); },
  };
  vm.createContext(sb);
  vm.runInContext(moduleSrc, sb);
  vm.runInContext(openDetailSrc, sb);

  await sb.openDetail('order-1');
  assert.equal(storage.getItem(KEY), 'order-1');
  assert.equal(location.hash, '#order=order-1');
  assert.equal(sb.state.detailId, 'order-1');

  await sb.openDetail('order-2');
  assert.equal(storage.getItem(KEY), 'order-2');
  assert.equal(location.hash, '#order=order-2');

  const backLine = read('cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-wire-2.js')
    .split('\n').find((l) => l.includes("$('detail-back').onclick="));
  assert.ok(backLine && backLine.includes('armadaDetailContextClear'), '«Назад» должен очищать контекст');
  vm.runInContext(backLine, sb);
  elements['detail-back'].onclick();
  assert.equal(storage.getItem(KEY), null);
  assert.equal(location.hash, '');
  assert.ok(shown.includes('admin'));
});
test('после reload та же заявка открывается снова', () => {
  const orders = [{ id: 'order-1' }];
  const stored = memoryStorage({ [KEY]: 'order-1' });
  const opened = [];
  const sb = detailSandbox({
    storage: stored,
    location: memoryLocation('/a/', '#order=order-1'),
    orders,
    openDetail: (id) => opened.push(id),
  });
  assert.equal(sb.armadaDetailContextRestore(), true);
  assert.deepEqual(opened, ['order-1']);
  assert.equal(stored.getItem(KEY), 'order-1');
});
test('закрытая заявка восстанавливается как обычно (closed lock)', () => {
  const opened = [];
  const sb = detailSandbox({
    storage: memoryStorage({ [KEY]: 'closed-1' }),
    orders: [{ id: 'closed-1', closedAt: '2026-12-26T10:00:00Z' }],
    openDetail: (id) => opened.push(id),
  });
  assert.equal(sb.armadaDetailContextRestore(), true);
  assert.deepEqual(opened, ['closed-1']);
});
test('удалённая заявка — остаёмся в списке, контекст тихо очищается', () => {
  const storage = memoryStorage({ [KEY]: 'deleted-1' });
  const location = memoryLocation('/a/', '#order=deleted-1');
  const opened = [];
  let alerted = false;
  const sb = detailSandbox({
    storage, location, orders: [{ id: 'other-1' }],
    openDetail: (id) => opened.push(id),
    alert: () => { alerted = true; },
  });
  assert.equal(sb.armadaDetailContextRestore(), false);
  assert.deepEqual(opened, []);
  assert.equal(alerted, false);
  assert.equal(storage.getItem(KEY), null);
  assert.equal(location.hash, '');
});
test('чужая заявка — остаёмся в списке, контекст тихо очищается', () => {
  const storage = memoryStorage({ [KEY]: 'foreign-1' });
  const location = memoryLocation('/a/', '#order=foreign-1');
  const opened = [];
  let alerted = false;
  const sb = detailSandbox({
    storage, location,
    orders: [{ id: 'foreign-1', spaceId: 'другой' }],
    canSee: () => false,
    openDetail: (id) => opened.push(id),
    alert: () => { alerted = true; },
  });
  assert.equal(sb.armadaDetailContextRestore(), false);
  assert.deepEqual(opened, []);
  assert.equal(alerted, false);
  assert.equal(storage.getItem(KEY), null);
  assert.equal(location.hash, '');
});
test('нет сохранённой заявки — список, без открытия', () => {
  const opened = [];
  const sb = detailSandbox({
    storage: memoryStorage(), orders: [{ id: 'order-1' }],
    openDetail: (id) => opened.push(id),
  });
  assert.equal(sb.armadaDetailContextRestore(), false);
  assert.deepEqual(opened, []);
});
test('хаб/до входа: контекст не открывает заявку и не стирается', () => {
  const storage = memoryStorage({ [KEY]: 'order-1' });
  const opened = [];
  const sb = detailSandbox({
    storage,
    orders: [{ id: 'order-1' }],
    currentAdmin: null,
    openDetail: (id) => opened.push(id),
  });
  assert.deepEqual(opened, [], 'модуль не должен сам открывать заявку при загрузке');
  assert.equal(sb.armadaDetailContextRestore(), false);
  assert.deepEqual(opened, []);
  assert.equal(storage.getItem(KEY), 'order-1');
});
test('вход/закрытие/удаление подключены в точках маршрута', () => {
  const authOld = read('core/auth/auth-normalize-login-inn.js');
  const authNew = read('core/session/admin-auth/aauth-normalize-login-inn.js');
  const hub = read('core/app/app-clear-entry-skin.js');
  const boot = read('boot-loader.js');
  assert.match(authOld, /renderAdmin\(\); if\(typeof armadaDetailContextRestore==='function'\) armadaDetailContextRestore\(\)/);
  assert.match(authNew, /renderAdmin\(\); if\(typeof armadaDetailContextRestore==='function'\) armadaDetailContextRestore\(\)/);
  assert.match(hub, /renderAdmin\(\);[\s\S]{0,120}armadaDetailContextRestore\(\)/);
  assert.match(boot, /logist-order-detail-context\.js/);
  assert.match(read('cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-wire-1.js'), /armadaDetailContextClear/);
  assert.match(read('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-overdue-booking.js'), /armadaDetailContextClear/);
});
