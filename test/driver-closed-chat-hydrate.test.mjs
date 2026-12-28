// Старые сообщения «Выехал · заказ №N» / «Выезд зафиксирован» не применяются к закрытому/отменённому заказу;
// stale draft старого шага №32 зачищается при появлении активного №33.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');

function ctx() {
  const state = { orders: [], shifts: [], shift: null, draft: {}, orderStep: 'idle', error: '' };
  const sb = {
    console, state,
    looksClosedOrder: (o) => !!(o && (o.closedAt || o.status === 'closed')),
    orderCancelled: (o) => !!(o && (o.cancelledAt || o.cancelled || (o.closedAt && o.cancelReason))),
    orderBelongsToDriver: (o) => !!(o && o.driverId === 'd1'),
    orderBelongsToShiftDriver: (o) => !!(o && o.driverId === 'd1'),
    orderEnRouteToLoading: (o) => !!(o && o.departOdometer != null && o.startOdometer == null),
    mergeOrderFields: () => false, mergeOrderAssignmentFields: () => false,
    ensureOrderTimeStamps: () => {}, canHydrateCloseFromShiftMessage: () => false,
    findOpenShift: () => state.shift, upsertShift: () => {}, renderChat: () => {}, renderInput: () => {},
  };
  vm.createContext(sb);
  vm.runInContext(read('cabinets/driver-employee/blocks/driver-order-step-guard.js'), sb);
  vm.runInContext(read('core/app/app-hydrate-msg-after-order.js'), sb);
  vm.runInContext(read('core/app/app-hydrate-orders-from-messages.js'), sb);
  return { sb, state };
}
const o32closed = { id: 'o32', sequentialNumber: 32, driverId: 'd1', status: 'closed', startOdometer: 286014, departOdometer: 286014, endOdometer: 286136 };
const o33open = { id: 'o33', sequentialNumber: '33', driverId: 'd1', createdAt: '2026-12-27T18:55:30Z' };

test('старое «Выехал · заказ №32» не применяется к закрытому заказу', () => {
  const { sb, state } = ctx();
  const closed = { id: 'o32', sequentialNumber: 32, driverId: 'd1', status: 'closed' }; // status closed без closedAt
  state.orders = [closed];
  state.shifts = [{ id: 's24', driverId: 'd1', orders: [], messages: [
    { author: 'driver', text: 'Выехал · заказ №32 · 286014 км', at: '2026-12-24T12:00:00Z' },
    { author: 'bot', text: 'Выезд зафиксирован🔔 №32 Одометр выезда: 286014', at: '2026-12-24T12:01:00Z' },
  ] }];
  assert.equal(sb.hydrateOrdersFromMessages(), false);
  assert.equal(closed.departOdometer, undefined);
});

test('отменённый заказ не гидратируется старым сообщением', () => {
  const { sb, state } = ctx();
  const o = { id: 'oc', sequentialNumber: 33, driverId: 'd1', cancelledAt: '2026-12-28T05:00:00Z' };
  state.orders = [o];
  state.shifts = [{ id: 's28', driverId: 'd1', orders: [], messages: [
    { author: 'driver', text: 'Выехал · заказ №33 · 286148 км', at: '2026-12-28T06:40:00Z' },
  ] }];
  assert.equal(sb.hydrateOrdersFromMessages(), false);
  assert.equal(o.departOdometer, undefined);
});

test('открытый №33 гидратируется сообщением своей смены (нормальный путь)', () => {
  const { sb, state } = ctx();
  state.orders = [o33open];
  state.shifts = [{ id: 's28', driverId: 'd1', orders: [], messages: [
    { author: 'driver', text: 'Выехал · заказ №33 · 286148 км', at: '2026-12-28T06:40:00Z' },
  ] }];
  assert.equal(sb.hydrateOrdersFromMessages(), true);
  assert.equal(o33open.departOdometer, 286148);
  assert.equal(o33open.departAt, '2026-12-28T06:40:00Z');
});

test('healStuckOrderSteps: stale draft №32 при активном №33 сбрасывается; валидный №33 остаётся', () => {
  const { sb, state } = ctx();
  const active = { id: 'o33', sequentialNumber: '33', driverId: 'd1', createdAt: '2026-12-27T18:55:30Z' };
  state.orders = [o32closed, active];
  state.shifts = [
    { id: 's-stale', driverId: 'd1', endedAt: null, orderStep: 'departAssignedOdometer', draft: { assignedId: 'o32' }, orders: [], messages: [] },
    { id: 's-ok', driverId: 'd1', endedAt: null, orderStep: 'departAssignedOdometer', draft: { assignedId: 'o33' }, orders: [], messages: [] },
  ];
  sb.healStuckOrderSteps();
  assert.equal(state.shifts[0].orderStep, 'idle');
  assert.equal(JSON.stringify(state.shifts[0].draft), '{}');
  assert.equal(state.shifts[1].orderStep, 'departAssignedOdometer');
  assert.equal(JSON.stringify(state.shifts[1].draft), JSON.stringify({ assignedId: 'o33' }));
});
