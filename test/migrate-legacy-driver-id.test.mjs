import { srcWithModules } from './src-with-modules.mjs';
/**
 * migrateLegacyDriverIds: однозначная досыпка driverId; при двух ФИО — driverBindNeedsManual.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;
const chunk = [
  'function waitingLogistDriver(n){return !n||n==="Биржа"||n==="Диспетчер";}',
  src.match(/function normDriverPhoneDigits[\s\S]*?\n\}/)[0],
  src.match(/function driversMatchingLegacyName[\s\S]*?\n\}/)[0],
  src.match(/function resolveUniqueDriverForLegacyAssignment[\s\S]*?\n\}/)[0],
  src.match(/function orderAssignedDriverId[\s\S]*?\n\}/)[0],
  src.match(/function shiftAssignedDriverId[\s\S]*?\n\}/)[0],
  'function orderHasDriverVehicleAssigned(o){return !!(o&&String(o.driverName||"").trim()&&String(o.vehiclePlate||"").trim());}',
  'function fleetVehiclesForCompany(cid){return (state.vehicles||[]).filter(v=>v&&v.companyId===cid);}',
  src.match(/function migrateLegacyDriverIds[\s\S]*?\n\}/)[0],
  'function samePersonName(a,b){return String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();}',
].join('\n');

const state = {
  drivers: [
    { id: 'drv-1', name: 'Иванов И.И.', companyId: 'co', phone: '+79001111111', spaceId: 'sp' },
    { id: 'drv-2', name: 'Иванов И.И.', companyId: 'co', phone: '+79002222222', spaceId: 'sp' },
  ],
  vehicles: [{ id: 'v1', plate: 'А111АА77', companyId: 'co', driverId: 'drv-2' }],
  orders: [
    {
      id: 'o-uniq',
      spaceId: 'sp',
      ownCompanyId: 'co',
      driverName: 'Иванов И.И.',
      vehiclePlate: 'Б222ББ77',
      driverPhone: '+79001111111',
    },
    {
      id: 'o-dup',
      spaceId: 'sp',
      ownCompanyId: 'co',
      driverName: 'Иванов И.И.',
      vehiclePlate: 'В333ВВ77',
    },
    {
      id: 'o-veh',
      spaceId: 'sp',
      ownCompanyId: 'co',
      driverName: 'Иванов И.И.',
      vehiclePlate: 'А111АА77',
    },
  ],
  shifts: [],
};

const ctx = { state, samePersonName: (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase() };
vm.createContext(ctx);
vm.runInContext(chunk, ctx);

assert.equal(ctx.migrateLegacyDriverIds(), true);
assert.equal(state.orders.find((o) => o.id === 'o-uniq').driverId, 'drv-1');
assert.equal(state.orders.find((o) => o.id === 'o-veh').driverId, 'drv-2');
assert.equal(state.orders.find((o) => o.id === 'o-dup').driverBindNeedsManual, true);
assert.equal(state.orders.find((o) => o.id === 'o-uniq').driverBindNeedsManual, undefined);

console.log('migrate-legacy-driver-id.test.mjs OK');
