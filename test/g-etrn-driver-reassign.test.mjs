/**
 * После замены водителя T1 ЭТрН снова pending (договор‑заявка может оставаться signed).
 */
import assert from 'node:assert/strict';
import {
  loadGEtrnSandbox,
  makeEtrnOrder,
  seedGWorld,
  setPortalCustomer,
  G_SHIPPER,
} from './g-etrn-harness.mjs';

const sb = loadGEtrnSandbox();
seedGWorld(sb);
const order = makeEtrnOrder();
order.docs = { transportApp: { status: 'signed' } };
sb.state.orders = [order];
sb.ensureEtrnForOrder(order, { silent: true });
setPortalCustomer(sb, G_SHIPPER, 'ГО G');
sb.signEtrnTitul(order.id, 't1', 'ГО');
assert.equal(order.etrn.tituls.t1, 'signed');

order.driverName = 'ТЕСТ QA водитель tent';
order.vehiclePlate = 'QA7140TEN77';
assert.equal(sb.refreshEtrnAfterDriverReassign(order), true);
assert.equal(order.etrn.tituls.t1, 'pending');
assert.equal(order.docs.transportApp.status, 'signed');

console.log('g-etrn-driver-reassign.test.mjs: ok');
