import { srcWithModules, cutAtFileBoundary } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
const appSrc = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;

function sliceFn(src, name, endMarker) {
  const start = src.indexOf(`function ${name}`);
  assert.ok(start >= 0, name);
  const end = src.indexOf(endMarker, start);
  return cutAtFileBoundary(src.slice(start, end > start ? end : start + 8000));
}

const DRIVER = 'Иван Иванов';
const DRIVER_COMPANY_ID = 'co-arm';

const sandbox = {
  console,
  Date,
  Intl,
  DRIVER,
  DRIVER_COMPANY_ID,
  state: {
    shifts: [
      {
        id: 's-empty-name',
        autoClosedAt: '2026-10-21T00:30:00.000Z',
        startedAt: '2026-10-20T08:00:00.000Z',
        ownCompanyId: 'co-arm',
        vehiclePlate: 'А111АА77',
        lastOdometerPoint: 1000,
      },
      {
        id: 's-mine',
        autoClosedAt: '2026-10-21T00:30:00.000Z',
        startedAt: '2026-10-20T08:00:00.000Z',
        driverId: 'drv-1',
        driverName: 'Иван Иванов',
        ownCompanyId: 'co-arm',
        vehiclePlate: 'В222ВВ77',
        lastOdometerPoint: 500,
      },
      {
        id: 's-other',
        autoClosedAt: '2026-10-21T00:30:00.000Z',
        startedAt: '2026-10-20T08:00:00.000Z',
        driverId: 'drv-2',
        driverName: 'Пётр Петров',
        ownCompanyId: 'co-arm',
        vehiclePlate: 'С333СС77',
        lastOdometerPoint: 600,
      },
    ],
    drivers: [{ id: 'drv-1', name: 'Иван Иванов', companyId: 'co-arm' }],
    settings: { odometerGapWithoutShiftKm: 5 },
    spaces: [],
    dataEpoch: 0,
  },
};

vm.createContext(sandbox);
vm.runInContext(
  'function samePersonName(a,b){return String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();}' +
    'function normPlateKey(p){return String(p||"").replace(/\\s+/g,"").toUpperCase();}' +
    'function sameVehiclePlate(a,b){const ka=normPlateKey(a),kb=normPlateKey(b);return !!(ka&&kb&&ka===kb);}' +
    'function findDriverRecord(name, companyId){ const list=state.drivers||[]; return list.find(d=>d.name===name&&(!companyId||d.companyId===companyId))||null; }' +
    'function shiftSpaceId(){return null;}' +
    sliceFn(appSrc, 'moscowDayKey', '/* isSameMoscowDay →') +
    sliceFn(appSrc, 'shiftNeedsOdometerAfterAutoClose', 'function adminAutoClosedShiftsNeedingOdoCount') +
    sliceFn(appSrc, 'currentDriverSessionId', '/* cabinetOdometerGapWithoutShiftKm →') +
    sliceFn(appSrc, 'shiftBelongsToDriverSession', '/* cabinetOdometerGapWithoutShiftKm →') +
    sliceFn(appSrc, 'lastKnownOdometerInShift', '/* findAutoClosedShiftNeedingOdoForPlate →') +
    // фаза 7.3 (функции findAutoClosedShiftNeedingOdoForPlate, driverAutoClosedShiftsNeedingOdo и др. — теперь в файле кабинета водителя)
    // фаза 7.3: перенесённые функции кабинета водителя
    readFileSync(new URL('../cabinets/driver-employee/blocks/driver-km-eto-autoclose.js', import.meta.url), 'utf8'),
  sandbox,
);

const forDriver = sandbox.driverAutoClosedShiftsNeedingOdo();
assert.equal(forDriver.length, 1);
assert.equal(forDriver[0].id, 's-mine');
assert.ok(!forDriver.some((s) => s.id === 's-empty-name' || s.id === 's-other'));

sandbox.state.drivers = [];
assert.equal(sandbox.driverAutoClosedShiftsNeedingOdo().length, 0);

sandbox.state.drivers = [{ id: 'drv-1', name: 'Иван Иванов', companyId: 'co-arm' }];
const sGap = {
  id: 's-gap',
  autoClosedAt: '2026-10-21T00:30:00.000Z',
  ownCompanyId: 'co-arm',
  vehiclePlate: 'Г444ГГ77',
  lastOdometerPoint: 2000,
  odometer: 2000,
};
sandbox.state.shifts.push(sGap);
const found = sandbox.findAutoClosedShiftNeedingOdoForPlate('Г444ГГ77', 'co-arm');
assert.equal(found.id, 's-gap');

const last = sandbox.lastKnownOdometerInShift(sGap);
assert.equal(last, 2000);
const thr = sandbox.cabinetOdometerGapWithoutShiftKm(null);
assert.equal(thr, 5);

function morningPark(lastKnown, morning, threshold) {
  let park = morning;
  let kmWithout = null;
  if (lastKnown != null && morning > lastKnown + threshold) {
    park = lastKnown;
    kmWithout = Math.round(morning - lastKnown);
  }
  return { park, kmWithout };
}

assert.deepEqual(morningPark(2000, 2003, 5), { park: 2003, kmWithout: null });
assert.deepEqual(morningPark(2000, 2020, 5), { park: 2000, kmWithout: 20 });

console.log('driver-auto-close-odo.test.mjs: ok');
