import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const podSrc = movedFullSource('vehicle-podbor.js');
const bhSrc = movedFullSource('fleet-body-height.js');
const storeSrc = srcWithModules('store.js'); // фаза 7.4: функции — в core/store
const sb = { globalThis: {} };
sb.globalThis = sb;
vm.runInNewContext(bhSrc, sb);
sb.armadaFleetBodyHeight = sb.globalThis.armadaFleetBodyHeight;
vm.runInNewContext(podSrc, sb);
let bundle = '';
const m0 = storeSrc.match(/const VEHICLE_ASSIGN_BLOCK_PARAM_KEYS[\s\S]*?;\n/);
if (m0) bundle += m0[0];
for (const fn of [
  'vehicleMissingRequiredParams',
  'vehicleMissingAssignBlockParams',
  'vehicleFleetMatchSpec',
]) {
  const re = new RegExp(`function ${fn}\\([^)]*\\)\\{[\\s\\S]*?^}`, 'm');
  const m = storeSrc.match(re);
  if (m) bundle += `${m[0]}\n`;
}
vm.runInNewContext(bundle, sb);
const pod = sb.armadaVehiclePodbor;

const vBench = {
  plate: 'A111AA77',
  bodyTypeId: 'tent',
  payloadTons: 20,
  catalogBenchmark: { bodyLengthM: 13.6, bodyWidthM: 2.45, bodyHeightM: 2.7, bodyTypeId: 'tent' },
};
const order = { reqPayloadTons: 10, reqLengthM: 6, reqWidthM: 2.4, reqHeightM: 2.5, reqBodyType: 'tent' };
const hooks = {
  missingBlock: (v) => sb.vehicleMissingAssignBlockParams(v),
  bodyMatch: (v, o) => String(v.bodyTypeId) === String(o.reqBodyType),
};

assert.equal(sb.vehicleMissingAssignBlockParams(vBench).length > 0, true, 'incomplete despite benchmark');
assert.equal(pod.vehicleFitsOrderCore(vBench, order, hooks), false, 'no podbor with benchmark fill');

const full = {
  plate: 'B222BB77',
  bodyTypeId: 'tent',
  payloadTons: 20,
  bodyLengthM: 13.6,
  bodyWidthM: 2.45,
  bodyHeightM: 2.7,
};
assert.equal(pod.vehicleFitsOrderCore(full, order, hooks), true);

// БАГИ №234: открытый кузов без явной loadingFloorHeightM (даже с benchmark) должен блокироваться
const openBench = {
  plate: 'C333CC77',
  bodyTypeId: 'board',
  payloadTons: 5,
  bodyLengthM: 6,
  bodyWidthM: 2.4,
  bodyHeightM: 1.0,
  catalogBenchmark: { loadingFloorHeightM: 1.2, bodyTypeId: 'board' },
};
assert.ok(
  sb.vehicleMissingAssignBlockParams(openBench).indexOf('погрузочная высота') >= 0,
  'open body without explicit loadingFloorHeightM must be flagged (BUG-234)'
);

console.log('fleet-match-no-benchmark: ok');
