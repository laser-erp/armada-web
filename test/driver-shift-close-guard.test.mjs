/**
 * №267: закрытие смены из «Куда дальше → Уже на стоянке/На стоянку» не обходит
 * правило «только без активных назначенных заказов»; без активных — как раньше.
 */
import assert from 'node:assert/strict';
import { loadF0Sandbox, seedF0World, completeEto } from './f0-eto-harness.mjs';

function activeOrders() {
  return [
    { id: 'p1', sequentialNumber: 951, status: 'assigned', driverId: 'drv-staff', driverName: 'Иванов Иван', vehiclePlate: 'А111АА77', date: '2026-12-28', loading: 'A', unloading: 'B' },
    { id: 'p2', sequentialNumber: 952, status: 'assigned', driverId: 'drv-staff', driverName: 'Иванов Иван', vehiclePlate: 'А111АА77', date: '2026-12-28', loading: 'A', unloading: 'B' },
  ];
}

{
  const sb = loadF0Sandbox();
  sb.driverFlushPersistAndPushServer = async () => ({ ok: true });
  seedF0World(sb);
  await completeEto(sb, { odo: 100000, fuel: 50 });
  sb.state.orders = activeOrders();
  const shiftId = sb.state.shift.id;
  await sb.acceptCloseShiftParking('100010');
  assert.match(sb.state.error, /Смена не закрыта/);
  assert.match(sb.state.error, /951/);
  const sh = (sb.state.shifts || []).find((s) => s.id === shiftId);
  assert.equal(sh.endedAt, null, 'смена с активными заказами не закрыта');
  assert.equal(sb.state.orderStep, 'idle');
}

{
  const sb = loadF0Sandbox();
  sb.driverFlushPersistAndPushServer = async () => ({ ok: true });
  seedF0World(sb);
  await completeEto(sb, { odo: 100000, fuel: 50 });
  sb.state.orders = activeOrders();
  sb.state.shift.orders = [];
  sb.state.draft = { postCloseOrderId: 'closed-1' };
  sb.state.error = '';
  sb.finishPostCloseWhere('here');
  assert.match(sb.state.error, /Смена не закрыта/);
  assert.equal(sb.state.shift.endedAt, null);
}

{
  const sb = loadF0Sandbox();
  sb.driverFlushPersistAndPushServer = async () => ({ ok: true });
  seedF0World(sb);
  await completeEto(sb, { odo: 100000, fuel: 50 });
  sb.state.orders = [];
  const shiftId = sb.state.shift.id;
  sb.state.error = '';
  await sb.acceptCloseShiftParking('100010');
  assert.equal(sb.state.error, '');
  const sh = (sb.state.shifts || []).find((s) => s.id === shiftId);
  assert.ok(sh.endedAt, 'без активных заказов смена закрывается как раньше');
}
