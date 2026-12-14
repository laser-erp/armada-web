/**
 * Канбан: просроченная подача и колонка при назначенном водителе.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function sliceFn(src, startName, endName) {
  const a = src.indexOf(`function ${startName}`);
  const b = endName ? src.indexOf(`function ${endName}`, a + 1) : src.length;
  return src.slice(a, b);
}

const orderGuardSrc = movedFullSource('core/order/order-guards.js');
const tenantSrc = readFileSync(path.join(root, 'core/tenant-guards.js'), 'utf8');
const stubs = `
function looksClosedOrder(o){ return !!(o && o.closedAt && !o.cancelledAt); }
function orderHasDriverVehicleAssigned(o){
  const drv=String(o&&o.driverName||'').trim();
  const plate=String(o&&o.vehiclePlate||'').trim();
  return !!(drv&&plate&&drv!=='Диспетчер'&&drv!=='Биржа'&&plate!=='—');
}
function waitingLogistDriver(n){
  const x=String(n||'').trim();
  return !x||x==='—'||x==='Диспетчер'||x==='Биржа';
}
function orderKeepsLogist(o){ return !!(o&&o.customerSubmitted); }
function portalOrderAwaitingAssignment(o){
  if(!o||o.cancelledAt||o.onExchange) return false;
  if(!orderKeepsLogist(o)) return false;
  if(orderHasDriverVehicleAssigned(o)) return false;
  return true;
}
function portalOrderNeedsLogistAssign(o){
  if(!portalOrderAwaitingAssignment(o)) return false;
  if(o.startOdometer!=null) return false;
  return true;
}
function isLogistInboxOrder(o){
  if(!o||looksClosedOrder(o)||o.cancelledAt||o.onExchange||o.startOdometer!=null) return false;
  return portalOrderNeedsLogistAssign(o);
}
function healPhantomPortalTrip(){}
`;
const sandbox = { console };
vm.runInNewContext(
  stubs +
    sliceFn(orderGuardSrc, 'adminOrderPastPickup', 'shouldBlockPhantomCloseMerge') +
    sliceFn(tenantSrc, 'adminKanbanColumnKey', 'function detachOrderReferences'),
  sandbox,
);

const { adminOrderPastPickup, adminKanbanColumnKey } = sandbox;

const past = {
  id: 'o1',
  vehicleAt: '2020-01-01T10:00:00.000Z',
  driverName: 'Иванов',
  vehiclePlate: 'А111АА77',
};
assert.equal(adminOrderPastPickup(past, Date.parse('2026-10-21T12:00:00.000Z')), true);

const future = { ...past, vehicleAt: '2030-01-01T10:00:00.000Z' };
assert.equal(adminOrderPastPickup(future, Date.parse('2026-10-21T12:00:00.000Z')), false);

const assignedInbox = {
  id: 'o2',
  customerSubmitted: true,
  driverName: 'Петров',
  vehiclePlate: 'В222ВВ77',
  vehicleAt: '2030-06-01T10:00:00.000Z',
};
assert.equal(adminKanbanColumnKey(assignedInbox), 'assigned');

const onEx = {
  id: 'o3',
  onExchange: true,
  driverName: 'Петров',
  vehiclePlate: 'В222ВВ77',
};
assert.equal(adminKanbanColumnKey(onEx), 'exchange');

console.log('admin-kanban-overdue.test.mjs: ok');
