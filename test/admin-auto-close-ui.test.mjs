import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { srcWithModules, cutAtFileBoundary } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const dir = dirname(fileURLToPath(import.meta.url));
const appSrc = srcWithModules('app.js');
const adminSrc = srcWithModules('admin.js');

function sliceFn(src, name, endMarker) {
  const start = src.indexOf(`function ${name}`);
  assert.ok(start >= 0, name);
  const end = src.indexOf(endMarker, start);
  return cutAtFileBoundary(src.slice(start, end > start ? end : start + 5000));
}

const sandbox = {
  console,
  Date,
  Intl,
  state: {
    shifts: [
      { id: 's1', autoClosedAt: '2026-10-21T00:30:00.000Z', startedAt: '2026-10-19T08:00:00.000Z', driverName: 'Иван' },
      { id: 's2', autoClosedAt: '2026-10-21T00:30:00.000Z', parkingOdometer: 100, startedAt: '2026-10-18T08:00:00.000Z' },
    ],
    dataEpoch: 0,
  },
  currentAdmin: { id: 'a1', spaceId: 'sp1' },
};
vm.createContext(sandbox);
vm.runInContext(
  sliceFn(appSrc, 'moscowDayKey', '/* isSameMoscowDay →') +
    'function shiftBelongsToAdminView(){return true;}' +
    'function matchesShiftOwnerFilter(){return true;}' +
    sliceFn(appSrc, 'shiftNeedsOdometerAfterAutoClose', 'function adminAutoClosedShiftsNeedingOdo') +
    sliceFn(appSrc, 'adminAutoClosedShiftsNeedingOdo', 'function adminAutoClosedShiftsNeedingOdoCount'),
  sandbox,
);

const list = sandbox.adminAutoClosedShiftsNeedingOdo();
assert.equal(list.length, 1);
assert.equal(list[0].id, 's1');

assert.match(adminSrc, /Закрыто автоматически ночью/);
assert.match(adminSrc, /shift-fill-odo/);

console.log('admin-auto-close-ui.test.mjs: ok');
