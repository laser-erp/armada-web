import { srcWithModules } from './src-with-modules.mjs';
/**
 * Замена водителя до выезда: снятие заказа из чужой смены.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;
const fnBlock = src.match(/function detachOrderFromOtherDriverShifts\([\s\S]*?\n\}/);
assert.ok(fnBlock, 'detachOrderFromOtherDriverShifts in app.js');

const state = {
  shifts: [
    {
      id: 'sh-v1',
      driverName: 'Водитель 1',
      driverId: 'drv1',
      orders: [{ id: 'ord1', driverName: 'Водитель 1' }],
    },
    {
      id: 'sh-v2',
      driverName: 'Водитель 2',
      driverId: 'drv2',
      orders: [],
    },
  ],
  shift: null,
};
const ctx = {
  state,
  samePersonName: (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(),
  relinkShiftOrderRefs: () => false,
};
vm.createContext(ctx);
vm.runInContext(`${fnBlock[0]}\n`, ctx);

const changed = ctx.detachOrderFromOtherDriverShifts('ord1', 'Водитель 2', 'drv2');
assert.equal(changed, true);
assert.equal(state.shifts[0].orders.length, 0);
assert.equal(state.shifts[1].orders.length, 0);

console.log('driver-swap-before-trip.test.mjs OK');
