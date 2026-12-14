import { srcWithModules } from './src-with-modules.mjs';
/**
 * Два водителя с одним ФИО: каждый видит только свои заказы и смены (по driverId).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;
const helpers = [
  src.match(/function orderAssignedDriverId\([\s\S]*?\n\}/)[0],
  src.match(/function shiftAssignedDriverId\([\s\S]*?\n\}/)[0],
  src.match(/function driverSessionDriverId\([\s\S]*?\n\}/)[0],
  src.match(/function orderBelongsToDriver\([\s\S]*?\n\}/)[0],
  src.match(/function shiftBelongsToDriver\([\s\S]*?\n\}/)[0],
  'function healOrderDriverAssignment(){return false;}',
  'function findDriverRecord(){return null;}',
  'function samePersonName(a,b){return String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();}',
].join('\n');

const storage = new Map();
const makeCtx = (driverId) => {
  storage.clear();
  storage.set('armada_driver_session_v1', JSON.stringify({ id: driverId, name: 'Иванов И.И.', companyId: 'co' }));
  const state = {
    drivers: [
      { id: 'drv-a', name: 'Иванов И.И.', companyId: 'co' },
      { id: 'drv-b', name: 'Иванов И.И.', companyId: 'co' },
    ],
    orders: [
      { id: 'oa', driverId: 'drv-a', ownFleetDriverId: 'drv-a', driverName: 'Иванов И.И.' },
      { id: 'ob', driverId: 'drv-b', ownFleetDriverId: 'drv-b', driverName: 'Иванов И.И.' },
      { id: 'oname', driverName: 'Иванов И.И.' },
    ],
    shifts: [
      { id: 'sa', driverId: 'drv-a', driverName: 'Иванов И.И.' },
      { id: 'sb', driverId: 'drv-b', driverName: 'Иванов И.И.' },
    ],
  };
  const ctx = {
    state,
    localStorage: {
      getItem: (k) => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
    DRIVER: 'Иванов И.И.',
    DRIVER_COMPANY_ID: 'co',
  };
  vm.createContext(ctx);
  vm.runInContext(helpers, ctx);
  return ctx;
};

const a = makeCtx('drv-a');
assert.equal(a.orderBelongsToDriver(a.state.orders[0]), true);
assert.equal(a.orderBelongsToDriver(a.state.orders[1]), false);
assert.equal(a.orderBelongsToDriver(a.state.orders[2]), false, 'без driverId не виден');
assert.equal(a.shiftBelongsToDriver(a.state.shifts[0]), true);
assert.equal(a.shiftBelongsToDriver(a.state.shifts[1]), false);

const b = makeCtx('drv-b');
assert.equal(b.orderBelongsToDriver(b.state.orders[1]), true);
assert.equal(b.orderBelongsToDriver(b.state.orders[0]), false);

console.log('driver-same-name-isolation.test.mjs OK');
