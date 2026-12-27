/**
 * Фронт: orderTransportDocMode в app.js — те же развилки, что на API (13.10).
 */
import assert from 'node:assert/strict';
import { loadGEtrnSandbox, seedGWorld } from './g-etrn-harness.mjs';

const INN_A = '7034066997';
const INN_B = '7787469716';
const INN_C = '7392382583';

const sb = loadGEtrnSandbox();
seedGWorld(sb);

const { orderTransportDocMode, orderTransportDocUsesEtrn } = sb;

function base(overrides = {}) {
  return {
    customer: 'ООО Заказчик',
    customerId: 'cust-1',
    customerInn: INN_A,
    consigneeName: 'ООО Получатель',
    consigneeInn: INN_B,
    shipperSameAsCustomer: true,
    ...overrides,
  };
}

assert.equal(orderTransportDocMode(base()), 'etrn');
assert.equal(orderTransportDocUsesEtrn(base()), true);

assert.equal(
  orderTransportDocMode(base({ shipperSameAsCustomer: false, shipperInn: INN_C })),
  'etrn',
);

assert.equal(
  orderTransportDocMode(base({
    shipperSameAsCustomer: false,
    shipperInn: INN_A,
    consigneeInn: INN_A,
  })),
  'etrn',
);

assert.equal(
  orderTransportDocMode(base({
    transportDocMode: 'paper_tn',
    shipperSameAsCustomer: false,
    shipperInn: INN_A,
    consigneeInn: INN_A,
  })),
  'paper_tn',
);

assert.equal(
  orderTransportDocMode(base({
    customerId: null,
    customerInn: '',
    customerIsIndividual: true,
  })),
  'paper_tn',
);

assert.equal(orderTransportDocMode(base({ transportDocMode: 'paper_tn' })), 'paper_tn');

console.log('order-transport-doc.test.mjs (web): ok');
