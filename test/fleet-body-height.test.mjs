import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = movedFullSource('fleet-body-height.js');
const sb = { globalThis: {} };
vm.runInNewContext(code, sb);
const bh = sb.globalThis.armadaFleetBodyHeight;

assert.equal(bh.fleetBodyHeightMode('tent'), 'closed');
assert.equal(bh.fleetBodyHeightMode('furgon'), 'closed');
assert.equal(bh.fleetBodyHeightMode('van'), 'closed');
assert.equal(bh.fleetBodyHeightMode('board'), 'open');

assert.equal(bh.fleetVehicleBodyHeightLabel('board'), 'Высота бортов, м');
assert.equal(bh.fleetVehicleBodyHeightLabel('tent'), 'Высота внутри, от пола до тента, м');
assert.equal(bh.fleetVehicleBodyHeightLabel('furgon'), 'Высота фургона внутри, м');
assert.equal(bh.fleetVehicleBodyHeightLabel('isotherm'), 'Высота фургона внутри, м');
assert.equal(bh.fleetVehicleBodyLengthLabel(), 'Длина кузова внутри, м');
assert.equal(bh.fleetVehicleBodyDimLabels('tent').heightM, 'Высота внутри, от пола до тента, м');
assert.equal(bh.FLEET_LOADING_FLOOR_LABEL, 'Погрузочная высота, м');
assert.equal(bh.FLEET_LOADING_FLOOR_HINT, 'высота от земли до уровня пола кузова');

const closed = { bodyTypeId: 'tent', bodyHeightM: 2.7 };
assert.equal(bh.vehicleMaxCargoHeightM(closed), 2.7);

const open = { bodyTypeId: 'board', bodyHeightM: 0.8, loadingFloorHeightM: 1.2 };
assert.equal(bh.vehicleMaxCargoHeightM(open), 2.8);

const podSrc = movedFullSource('vehicle-podbor.js');
const podSb = { globalThis: {} };
vm.runInNewContext(`${code}\n${podSrc}`, podSb);
const pod = podSb.globalThis.armadaVehiclePodbor;

const hooks = {
  missingBlock: () => [],
  bodyMatch: () => true,
  vehicleHeightMForPodbor: (v) => bh.vehicleHeightMForPodbor(v),
};
const openV = { plate: 'A', payloadTons: 10, bodyLengthM: 6, bodyWidthM: 2.4, bodyTypeId: 'board', bodyHeightM: 0.6, loadingFloorHeightM: 1.2 };
assert.equal(pod.vehicleFitsOrderCore(openV, { reqHeightM: 2.5 }, hooks), true);
assert.equal(pod.vehicleFitsOrderCore(openV, { reqHeightM: 3 }, hooks), false);

const closedV = { plate: 'B', payloadTons: 10, bodyLengthM: 6, bodyWidthM: 2.4, bodyTypeId: 'tent', bodyHeightM: 2.6 };
assert.equal(pod.vehicleFitsOrderCore(closedV, { reqHeightM: 2.5 }, hooks), true);
assert.equal(pod.vehicleFitsOrderCore(closedV, { reqHeightM: 2.7 }, hooks), false);

assert.equal(bh.orderCargoHeightExceedsLegalLimit({ reqHeightM: 4.1 }), true);
assert.equal(bh.orderCargoHeightExceedsLegalLimit({ reqHeightM: 3.9 }), false);

console.log('fleet-body-height.test.mjs: ok');
