import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

const orders = [
  { id: 'active', sequentialNumber: 1, driverName: 'Водитель', vehiclePlate: 'А001АА 01' },
  { id: 'closed', sequentialNumber: 2, closedAt: '2026-12-28T08:00:00Z' },
  { id: 'cancelled', sequentialNumber: 3, cancelledAt: '2026-12-28T08:10:00Z' },
  { id: 'cancelled-old', sequentialNumber: 4, closedAt: '2026-12-27T08:00:00Z', cancelReason: 'Отменён' },
];

function sandboxFor() {
  const sb = {
    state: { adminFilter: 'all', adminOwnerFilter: 'all', dataEpoch: 3 },
    currentAdmin: { id: 'admin-1' },
    allOrders: () => orders,
    canAdminSeeOrder: () => true,
    matchesOwnerFilter: () => true,
    looksClosedOrder: (o) => !!(o && o.closedAt && !o.cancelReason),
    isLogistInboxOrder: () => false,
    orderHasDriverVehicleAssigned: (o) => !!(o && o.driverName && o.vehiclePlate),
    isLogistCancelledOrder: undefined,
    adminOrdersListPool: undefined,
    adminOrdersCancelledList: undefined,
    filteredOrders: undefined,
    adminVisibleOrdersBase: undefined,
    _adminVisibleOrdersCache: null,
  };
  vm.createContext(sb);
  // orderCancelled в реальном клиенте определён в app-shift-assigned-driver-id-b.js.
  vm.runInContext("function orderCancelled(o){ return !!(o && (o.cancelledAt || (o.closedAt && o.cancelReason))); }", sb);
  vm.runInContext(read('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-cancelled-orders.js'), sb);
  vm.runInContext(read('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-filters.js'), sb);
  return sb;
}

test('админский пул и канбан не волнуются: отменённые только в списке', () => {
  const sb = sandboxFor();
  assert.deepEqual(sb.adminVisibleOrdersBase().map((o) => o.id), ['active', 'closed']);
  assert.deepEqual(sb.adminOrdersListPool().map((o) => o.id), ['active', 'closed', 'cancelled', 'cancelled-old']);
  assert.deepEqual(sb.adminOrdersCancelledList().map((o) => o.id), ['cancelled', 'cancelled-old']);
});

test('фильтр «Все» включает отменённые, «Отменённые» — только их', () => {
  const sb = sandboxFor();
  sb.state.adminFilter = 'all';
  assert.deepEqual(sb.filteredOrders().map((o) => o.id), ['active', 'closed', 'cancelled', 'cancelled-old']);
  sb.state.adminFilter = 'cancelled';
  assert.deepEqual(sb.filteredOrders().map((o) => o.id), ['cancelled', 'cancelled-old']);
});

test('активные фильтры и «Закрыт» не показывают отменённые', () => {
  const sb = sandboxFor();
  for (const filter of ['assigned', 'closed', 'inbox', 'progress', 'exchange', 'overdue']) {
    sb.state.adminFilter = filter;
    const ids = sb.filteredOrders().map((o) => o.id);
    assert.ok(!ids.includes('cancelled') && !ids.includes('cancelled-old'), `фильтр ${filter} не должен содержать отменённые`);
  }
});

test('кнопка «Отменённые» добавляется модулем рядом с «Закрыт» и не дублируется', () => {
  const sb = sandboxFor();
  const listeners = [];
  const children = [{ dataset: { filter: 'closed' }, parentNode: null, nextSibling: null }];
  const bar = { children, querySelector: (sel) => (sel.includes('cancelled') ? children.find((x) => x.dataset.filter === 'cancelled') || null : sel.includes('closed') ? children.find((x) => x.dataset.filter === 'closed') || null : null), appendChild: (b) => children.push(b) };
  children[0].parentNode = bar;
  children[0].nextSibling = null;
  let inserted = null;
  bar.insertBefore = (b, ref) => { inserted = b; children.push(b); };
  const document = {
    readyState: 'complete',
    getElementById: (id) => (id === 'admin-filters' ? bar : null),
    querySelectorAll: () => [],
    createElement: () => ({ dataset: {}, addEventListener: (ev, fn) => listeners.push({ ev, fn }) }),
  };
  vm.runInContext('this.document = undefined;', sb);
  sb.document = document;
  sb.renderAdmin = () => {};
  vm.runInContext('this.document = document; ensureLogistCancelledFilterButton(); ensureLogistCancelledFilterButton();', sb);
  assert.equal(children.filter((x) => x.dataset.filter === 'cancelled').length, 1);
  assert.equal(inserted.dataset.filter, 'cancelled');
  assert.equal(inserted.textContent, 'Отменённые');
  assert.ok(listeners.length >= 1);
});
