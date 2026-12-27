/**
 * Свой груз: одна фирма — ГО, ГП и перевозчик. ГО=ГП (один ИНН) разрешено в ЭТрН;
 * титулы T1/T2/T3/T4 подписываются одной организацией в разных ролях.
 */
import './g-etrn-epd-env-isolate.mjs';
import assert from 'node:assert/strict';
import {
  G_CARRIER,
  loadGEtrnSandbox,
  makeEtrnOrder,
  seedGWorld,
  setPortalCustomer,
} from './g-etrn-harness.mjs';

const sb = loadGEtrnSandbox();
seedGWorld(sb);
const carrierCompany = sb.state.companies.find((c) => c.id === G_CARRIER);
carrierCompany.loadingAddresses = carrierCompany.loadingAddresses || [];
carrierCompany.unloadingAddresses = carrierCompany.unloadingAddresses || [];
const order = makeEtrnOrder({
  shipperSameAsCustomer: true,
  customerId: G_CARRIER,
  customer: 'Перевозчик G',
  customerInn: '7701000001',
  shipperName: 'Перевозчик G',
  shipperInn: '7701000001',
  consigneeName: 'Перевозчик G',
  consigneeInn: '7701000001',
  transportDocMode: 'etrn',
  startOdometer: 1010,
  endOdometer: 1050,
  arrivedAt: new Date().toISOString(),
  transportApp: { signedAt: new Date().toISOString() },
  docs: { transportApp: { status: 'signed' } },
});
sb.state.orders = [order];
assert.equal(sb.orderTransportDocUsesEtrn(order), true, 'ГО=ГП → ЭТрН разрешено');
assert.equal(sb.orderShipperSameAsConsignee(order), true);
assert.equal(sb.ensureEtrnForOrder(order, { silent: true }) !== null, true, 'ЭТрН создаётся');
assert.ok(order.etrn, 'черновик ЭТрН есть');

setPortalCustomer(sb, G_CARRIER, 'Перевозчик G');
assert.equal(sb.customerCanSignEtrnT1(order), true, 'Т1 может подписать ГО');
assert.equal(sb.customerCanSignEtrnT3(order), true, 'Т3 может подписать тот же ГП');
assert.equal(sb.customerSignEtrnT1Direct(order.id), true, 'T1');
assert.equal(sb.driverConfirmEtrnNep(order.id, 'load'), true, 'НЭП погрузки');
assert.equal(sb.signEtrnTitul(order.id, 't2', 'Перевозчик G'), true, 'T2');
assert.equal(sb.driverConfirmEtrnNep(order.id, 'unload'), true, 'НЭП выгрузки');
assert.equal(sb.signEtrnTitul(order.id, 't4', 'Перевозчик G'), true, 'T4');
assert.equal(sb.customerSignEtrnT3Direct(order.id), true, 'T3');
assert.ok(['t1','t2','t3','t4'].every((k) => order.etrn.tituls[k] === 'signed'), 'все титулы подписаны');

// Обратный случай: разные ГО/ГП — как было (ЭТрН, роли разные)
const other = makeEtrnOrder();
sb.state.orders = [other];
assert.equal(sb.orderTransportDocUsesEtrn(other), true, 'разные ГО/ГП по-прежнему ЭТрН');
assert.equal(sb.orderShipperSameAsConsignee(other), false);

console.log('etrn-same-party.test.mjs: ok');
