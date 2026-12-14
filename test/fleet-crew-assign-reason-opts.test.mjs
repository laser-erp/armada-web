/**
 * applyOwnFleetAssignment: готовая assignReason без prompt (прогоны Playwright).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const adminSrc = srcWithModules('admin.js');
const fnMatch = adminSrc.match(/(?:async )?function applyOwnFleetAssignment\([\s\S]*?\n\}/);
assert.ok(fnMatch, 'applyOwnFleetAssignment');

const state = {
  drivers: [
    { id: 'd1', name: 'Водитель А', companyId: 'firm1' },
    { id: 'd2', name: 'Водитель Б', companyId: 'firm1' },
  ],
  vehicles: [
    { id: 'v1', plate: 'А111АА77', companyId: 'firm1', driverId: 'd1' },
    { id: 'v2', plate: 'Б222ББ77', companyId: 'firm1', driverId: 'd2' },
  ],
  orders: [
    {
      id: 'ord1',
      driverName: 'Водитель А',
      vehiclePlate: 'А111АА77',
      ownFleetDriverId: 'd1',
      spaceId: 'sp1',
      ownCompanyId: 'firm1',
    },
  ],
  shifts: [],
};
let promptCalls = 0;
const ctx = {
  state,
  currentAdmin: { id: 'adm1', name: 'Логист' },
  samePersonName: (a, b) => String(a || '').trim() === String(b || '').trim(),
  fleetDriversForCompany: () => state.drivers,
  fleetVehiclesForCompany: () => state.vehicles,
  findDriverRecord: (name) => state.drivers.find((d) => d.name === name),
  resolveAssignPlate: (_, plate) => plate,
  adminFleetCompanyId: () => 'firm1',
  vehicleMissingAssignBlockParams: () => [],
  vehicleFitsOrder: () => true,
  healPhantomPortalClose: () => false,
  fleetCrewOrderAssignNeedsReason: () => true,
  promptFleetCrewAssignReason: () => {
    promptCalls += 1;
    return null;
  },
  recordOrderFleetCrewAssign: () => {},
  detachOrderFromOtherDriverShifts: () => false,
  clearOrderBooking: () => {},
  stampConfirmedBooking: () => {},
  stampOrderDriverPhone: () => {},
  syncOrderDocsOnAssign: () => false,
  bumpDataEpoch: () => {},
  driverPercent: () => 0,
  driverPhone: () => '+79000000000',
  confirmIfDriverDocsIncomplete: () => true,
};
vm.createContext(ctx);
vm.runInContext(`${fnMatch[0]}\n`, ctx);

const res = await ctx.applyOwnFleetAssignment(
  state.orders[0],
  'Водитель Б',
  'Б222ББ77',
  'firm1',
  { assignReason: 'Тест замены' },
);
assert.equal(res.ok, true);
assert.equal(promptCalls, 0, 'prompt не вызывается при assignReason');
assert.equal(state.orders[0].driverName, 'Водитель Б');

console.log('fleet-crew-assign-reason-opts.test.mjs OK');
