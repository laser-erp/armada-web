import { srcWithModules } from './src-with-modules.mjs';
/**
 * orderBelongsToDriver: совпадение по driverId из сессии, даже если ФИО в UI и заявке расходятся.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;
const fnSession = src.match(/function driverSessionDriverId\([\s\S]*?\n\}/);
const fnOrderId = src.match(/function orderAssignedDriverId\([\s\S]*?\n\}/);
const fnBelongs = src.match(/function orderBelongsToDriver\([\s\S]*?\n\}/);
assert.ok(fnSession && fnOrderId && fnBelongs, 'driver session helpers in app.js');

const storage = new Map();
const localStorage = {
  getItem: (k) => storage.get(k) ?? null,
  setItem: (k, v) => storage.set(k, v),
};
storage.set(
  'armada_driver_session_v1',
  JSON.stringify({ name: 'Иванов И.И.', id: 'drv-bort', companyId: 'co-arm' }),
);

const state = {
  drivers: [
    { id: 'drv-bort', name: 'ТЕСТ QA водитель bort', companyId: 'co-arm', spaceId: 'sp1' },
  ],
};
const ctx = {
  state,
  localStorage,
  DRIVER: 'Иванов И.И.',
  DRIVER_COMPANY_ID: 'co-arm',
  samePersonName: (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(),
  healOrderDriverAssignment: () => false,
  orderEffectiveDriverName: (o) => String(o?.driverName || '').trim(),
  findDriverRecord: (name, companyId) =>
    (state.drivers || []).find(
      (d) =>
        d &&
        String(d.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase() &&
        (!companyId || d.companyId === companyId),
    ) || null,
  waitingLogistDriver: () => false,
};
vm.createContext(ctx);
vm.runInContext(`${fnSession[0]}\n${fnOrderId[0]}\n${fnBelongs[0]}\n`, ctx);

const order = {
  id: 'o1',
  driverId: 'drv-bort',
  driverName: 'ТЕСТ QA водитель bort',
  ownCompanyId: 'co-arm',
};
assert.equal(ctx.orderBelongsToDriver(order, 'Иванов И.И.'), true);

const nameOnly = {
  id: 'o2',
  driverName: 'Иванов И.И.',
  ownCompanyId: 'co-arm',
};
assert.equal(ctx.orderBelongsToDriver(nameOnly, 'Иванов И.И.'), false, 'без driverId — не по ФИО');

console.log('order-belongs-driver-id.test.mjs OK');
