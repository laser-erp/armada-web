import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { srcWithModules } from './src-with-modules.mjs'; // после разделения — cabinets/tk/.../logist-fleet-assign.js
const src = srcWithModules('admin.js');
assert.match(src, /function resolveAssignPlate\(/);
assert.match(src, /function wireAssignDriverPlateSync\(/);
assert.match(src, /o\.driverId=drvRec/);
assert.match(src, /o\.vehicleId=veh/);
console.log('admin-assign-plate-resolve.test.mjs OK');
