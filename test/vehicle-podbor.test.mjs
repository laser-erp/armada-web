import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = movedFullSource('vehicle-podbor.js');
const sandbox = { globalThis: {} };
sandbox.globalThis = sandbox;
vm.runInNewContext(code, sandbox);
const pod = sandbox.armadaVehiclePodbor;

const hooks = { missingBlock: () => [], bodyMatch: () => true };

function v(tons) {
  return { plate: `T${tons}`, payloadTons: tons, bodyLengthM: 6, bodyWidthM: 2.4, bodyHeightM: 2.2, bodyTypeId: 'board' };
}

// vehicleFitsOrder tonnage edges
assert.equal(pod.vehicleFitsOrderCore(v(10), { reqPayloadTons: 10 }, hooks), true);
assert.equal(pod.vehicleFitsOrderCore(v(9.999), { reqPayloadTons: 10 }, hooks), false);
assert.equal(pod.vehicleFitsOrderCore(v(20), { reqPayloadTons: 20.001 }, hooks), false);

// sort: 5/10/20 t cargo 8 t → first 10 t
const sorted = pod.fleetVehiclesMatchingOrder([v(20), v(5), v(10)], { reqPayloadTons: 8 }, hooks);
assert.equal(sorted[0].payloadTons, 10);

// order.html — килограммы
assert.equal(pod.parsePublicCargoWeightKg('5000'), 5000);
assert.equal(pod.parseCargoWeightKg('1,5', 't'), 1500);
assert.equal(pod.parseCargoWeightKg('1.5', 't'), 1500);

assert.equal(pod.validateOrderCargoWeight({ reqPayloadTons: 3 }).ok, true);
assert.equal(pod.validateOrderCargoWeight({ weightValue: '2', weightUnit: 't' }).ok, true);
assert.equal(pod.validateOrderCargoWeight({ cargoItems: [{ text: 'A', weightValue: 1, weightUnit: 't' }] }).ok, true);
assert.equal(
  pod.validateOrderCargoWeight({
    cargoItems: [
      { text: 'A', weightValue: 1, weightUnit: 't' },
      { text: 'B', weightValue: 500, weightUnit: 'kg' },
    ],
  }).cargoWeightKg,
  1500
);
assert.equal(pod.validateOrderCargoWeight({}).ok, false);
assert.equal(
  pod.validateOrderCargoWeight({ cargoItems: [{ text: 'A', weightValue: 0, weightUnit: 't' }] }).ok,
  false
);

// empty weight — no tonnage filter
const allThree = pod.fleetVehiclesMatchingOrder([v(5), v(20)], {}, hooks);
assert.equal(allThree.length, 2);
assert.equal(pod.orderVehicleWeightUnknown({}), true);
assert.equal(pod.orderVehicleWeightUnknown({ cargoWeightKg: 500 }), false);
assert.equal(pod.orderEffectivePayloadTons({ cargoWeightKg: 1500 }), 1.5);

console.log('vehicle-podbor.test.mjs: ok');
