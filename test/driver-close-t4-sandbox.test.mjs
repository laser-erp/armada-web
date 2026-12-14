import assert from 'node:assert/strict';
import { loadGEtrnSandbox } from './g-etrn-harness.mjs';

const sb = loadGEtrnSandbox();

const order = {
  id: 'o-close',
  sequentialNumber: 42,
  etrn: {
    tituls: { t1: 'signed', t2: 'signed', t3: 'signed', t4: 'pending' },
  },
};

sb.state.orders = [order];
let signed = [];
sb.signEtrnTitul = (oid, key, by) => {
  signed.push(key);
  order.etrn.tituls[key] = 'signed';
  return true;
};

order.etrn.sandbox = true;
assert.equal(sb.signEtrnTitulSandboxAuto('o-close', 't4', 'водитель'), true);
assert.ok(signed.includes('t4'));

signed = [];
order.etrn.sandbox = undefined;
order.etrn.tituls.t4 = 'pending';
assert.equal(sb.signEtrnTitulSandboxAuto('o-close', 't4', 'водитель'), true);

order.etrn.sandbox = false;
order.etrn.tituls.t4 = 'pending';
assert.equal(sb.signEtrnTitulSandboxAuto('o-close', 't4', 'водитель'), false);

console.log('driver-close-t4-sandbox.test.mjs passed');
