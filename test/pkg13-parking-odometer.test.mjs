/**
 * Пакет 13: одометр на стоянке не ниже одометра на выгрузке.
 */
import assert from 'node:assert/strict';
import { loadF0Sandbox, seedF0World, completeEto } from './f0-eto-harness.mjs';

function shiftWithClosedUnload(sb, { etoOdo, unloadOdo }) {
  seedF0World(sb);
  completeEto(sb, { odo: etoOdo, fuel: 50 });
  const order = {
    id: 'ord-pkg13',
    sequentialNumber: 7,
    closedAt: '2026-10-13T18:00:00.000Z',
    endOdometer: unloadOdo,
    startOdometer: unloadOdo - 40,
    loadedKm: 40,
    driverName: 'Иванов Иван',
    vehiclePlate: 'А111АА77',
  };
  sb.state.shift.orders = [order];
  sb.state.shift.lastOdometerPoint = etoOdo;
  sb.state.orderStep = 'closeShiftParking';
  sb.state.draft = { closeShiftSuggestOdo: unloadOdo };
  sb.state.error = '';
  return order;
}

{
  const sb = loadF0Sandbox();
  sb.driverFlushPersistAndPushServer = async () => ({ ok: true });
  const order = shiftWithClosedUnload(sb, { etoOdo: 100000, unloadOdo: 100050 });
  await sb.acceptCloseShiftParking('100020');
  assert.match(sb.state.error, /меньше 100050/);
  assert.equal(sb.state.shift.endedAt, null);

  sb.state.error = '';
  const shiftId = sb.state.shift.id;
  await sb.acceptCloseShiftParking('100050');
  assert.equal(sb.state.error, '');
  const closedShift = (sb.state.shifts || []).find((s) => s.id === shiftId);
  assert.ok(closedShift?.endedAt);
  const closedOrder = (closedShift?.orders || []).find((o) => o.id === order.id);
  assert.equal(closedOrder?.emptyKmAfter, 0);

  const sb2 = loadF0Sandbox();
  shiftWithClosedUnload(sb2, { etoOdo: 100000, unloadOdo: 100050 });
  sb2.state.error = '';
  const shiftId2 = sb2.state.shift.id;
  sb2.driverFlushPersistAndPushServer = async () => ({ ok: true });
  await sb2.acceptCloseShiftParking('100080');
  assert.equal(sb2.state.error, '');
  const closedShift2 = (sb2.state.shifts || []).find((s) => s.id === shiftId2);
  const closedOrder2 = (closedShift2?.orders || []).find((o) => o.id === 'ord-pkg13');
  assert.equal(closedOrder2?.emptyKmAfter, 30);
}
