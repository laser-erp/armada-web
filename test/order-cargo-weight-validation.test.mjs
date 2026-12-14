import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const podSrc = movedFullSource('vehicle-podbor.js');
const sb = { globalThis: {} };
vm.runInNewContext(`${podSrc}\n;`, sb);
const pod = sb.globalThis.armadaVehiclePodbor;

assert.ok(pod.validateOrderCargoWeight);

const empty = pod.validateOrderCargoWeight({});
assert.equal(empty.ok, false);

const portal = pod.validateOrderCargoWeight({ weightValue: '5', weightUnit: 't' });
assert.equal(portal.ok, true);
assert.equal(portal.cargoWeightKg, 5000);

const multi = pod.validateOrderCargoWeight({
  cargoItems: [
    { text: 'Паллеты', weightValue: 2, weightUnit: 't' },
    { text: 'Коробки', weightValue: 300, weightUnit: 'kg' },
  ],
});
assert.equal(multi.ok, true);
assert.equal(multi.cargoWeightKg, 2300);

const badItem = pod.validateOrderCargoWeight({
  cargoItems: [{ text: 'Без веса', weightValue: 0, weightUnit: 't' }],
});
assert.equal(badItem.ok, false);

const logistTons = pod.validateOrderCargoWeight({ reqPayloadTons: 12 });
assert.equal(logistTons.ok, true);

console.log('order-cargo-weight-validation: ok');
