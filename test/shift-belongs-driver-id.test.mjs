import { srcWithModules } from './src-with-modules.mjs';
/**
 * shiftBelongsToDriver: только driverId смены и сессии.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;
const fnSession = src.match(/function driverSessionDriverId\([\s\S]*?\n\}/);
const fnShiftId = src.match(/function shiftAssignedDriverId\([\s\S]*?\n\}/);
const fnBelongs = src.match(/function shiftBelongsToDriver\([\s\S]*?\n\}/);
assert.ok(fnSession && fnShiftId && fnBelongs, 'shift helpers in app.js');

const storage = new Map();
const localStorage = {
  getItem: (k) => storage.get(k) ?? null,
  setItem: (k, v) => storage.set(k, v),
};
storage.set(
  'armada_driver_session_v1',
  JSON.stringify({ name: 'Иванов', id: 'drv-1', companyId: 'co1' }),
);

const ctx = {
  localStorage,
  DRIVER: 'Иванов',
  DRIVER_COMPANY_ID: 'co1',
  findDriverRecord: () => null,
};
vm.createContext(ctx);
vm.runInContext(`${fnSession[0]}\n${fnShiftId[0]}\n${fnBelongs[0]}\n`, ctx);

assert.equal(ctx.shiftBelongsToDriver({ driverId: 'drv-1' }), true);
assert.equal(ctx.shiftBelongsToDriver({ driverId: 'drv-2', driverName: 'Иванов' }), false);

console.log('shift-belongs-driver-id.test.mjs OK');
