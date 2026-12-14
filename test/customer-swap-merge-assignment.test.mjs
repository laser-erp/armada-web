import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const { sandbox: sb } = loadAdminBootScripts('app.js');

const cur = {
  id: 'o-swap',
  driverName: 'ТЕСТ QA водитель bort',
  vehiclePlate: 'QA7140BOR77',
  ownFleetDriverId: 'drv-v1',
  driverId: 'drv-v1',
  customerDriverDocsConfirmRev: 1,
  customerDriverDocsConfirm: { text: { driverName: 'ТЕСТ QA водитель bort', plate: 'QA7140BOR77' } },
};

const remote = {
  id: 'o-swap',
  driverName: 'ТЕСТ QA водитель tent',
  vehiclePlate: 'QA7140TEN77',
  ownFleetDriverId: 'drv-v2',
  driverId: 'drv-v2',
  customerDriverDocsConfirmRev: 3,
  customerDriverDocsConfirm: { text: { driverName: 'ТЕСТ QA водитель tent', plate: 'QA7140TEN77' } },
};

sb.state = { orders: [cur] };
assert.equal(sb.mergeRemoteOrderAssignments({ orders: [remote] }), true);
assert.equal(cur.ownFleetDriverId, 'drv-v2');
assert.equal(cur.vehiclePlate, 'QA7140TEN77');
assert.ok((cur.customerDriverDocsConfirmRev || 0) >= 3);
assert.match(cur.customerDriverDocsConfirm?.text?.driverName || '', /tent/);

console.log('customer-swap-merge-assignment.test.mjs passed');
