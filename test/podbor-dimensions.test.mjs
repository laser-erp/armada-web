import { movedFullSource } from './app-core-parts.mjs';
/**
 * Подбор: ширина и высота груза, не только длина/тоннаж.
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const sandbox = { globalThis: {}, console };
sandbox.globalThis = sandbox;
vm.runInNewContext(movedFullSource('vehicle-podbor.js'), sandbox); // 7.4: части + остаток
const pod = sandbox.armadaVehiclePodbor;

const low = {
  id: 'test-low',
  bodyTypeId: 'van',
  payloadTons: 3,
  bodyLengthM: 4,
  bodyWidthM: 2.2,
  bodyHeightM: 2.2,
};
const tent = {
  id: 'test-tent',
  bodyTypeId: 'tent',
  payloadTons: 5,
  bodyLengthM: 5,
  bodyWidthM: 2.45,
  bodyHeightM: 2.5,
};

const orderH = { reqPayloadTons: 3, reqLengthM: 4, reqHeightM: 2.5, reqBodyType: 'tent' };
assert.equal(pod.vehicleFitsOrderCore(low, orderH), false, '2.2 m height must not fit 2.5 m cargo');
assert.equal(pod.vehicleFitsOrderCore(tent, orderH), true, '2.5 m tent must fit');

const orderW = { reqPayloadTons: 3, reqLengthM: 4, reqWidthM: 2.45 };
assert.equal(pod.vehicleFitsOrderCore(low, orderW), false, '2.2 m width must not fit 2.45 m cargo');
assert.equal(pod.vehicleFitsOrderCore(tent, orderW), true, '2.45 m tent must fit');

console.log('✅ podbor-dimensions.test.mjs');
