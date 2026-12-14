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
assert.ok(pod.validateOrderCargoDimsValues);

const bad = pod.validateOrderCargoDimsValues({ reqLengthM: '', reqWidthM: '2', reqHeightM: '0' });
assert.equal(bad.ok, false);
assert.ok(bad.errors.length >= 2);

const good = pod.validateOrderCargoDimsValues({ reqLengthM: '6', reqWidthM: '2,4', reqHeightM: '2.5' });
assert.equal(good.ok, true);
assert.equal(good.values.reqWidthM, 2.4);

const vBench = {
  plate: 'A111AA77',
  bodyTypeId: 'tent',
  payloadTons: 20,
  catalogBenchmark: { payloadTons: 20, bodyLengthM: 13.6, bodyWidthM: 2.45, bodyHeightM: 2.7, bodyTypeId: 'tent' },
};
const order = { reqPayloadTons: 10, reqLengthM: 6, reqWidthM: 2.4, reqHeightM: 2.5, reqBodyType: 'tent' };
const hooks = {
  missingBlock: () => ['длина кузова', 'ширина кузова', 'высота кузова'],
};
assert.equal(pod.vehicleFitsOrderCore(vBench, order, hooks), false);

console.log('order-cargo-dims-validation: ok');
