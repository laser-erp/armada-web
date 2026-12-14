/**
 * Журналы техконтроля и медосмотров.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

function loadModules() {
  const state = { techControlJournal: [], preTripMedicalJournal: [], shifts: [] };
  const ctx = {
    state,
    uuid: () => 'u-' + Math.random().toString(36).slice(2, 8),
    bumpDataEpoch: () => {},
    esc: (s) => String(s ?? ''),
    dateTime: (x) => String(x || ''),
    adminDocsSection: (t, h, b) => t + b,
    adminDocsSpaceId: () => 'sp1',
    normalizeRuPlate: (p) => String(p || '').trim().toUpperCase(),
    isEtoDone: (s) => !!(s && s.completedAt),
    shiftEtoOpenDefects: () => [],
    $: () => null,
    waybillPrintStyles: () => '',
    printWindowToolbarHtml: () => '',
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(movedFullSource('compliance-journals.js'), ctx);
  vm.runInContext(movedFullSource('shift-line-admission.js'), ctx);
  return ctx;
}

const m = loadModules();

const shift = {
  id: 'sh-t1',
  spaceId: 'sp1',
  driverName: 'Иванов И.И.',
  vehiclePlate: 'А111АА77',
  vehicleModel: 'КАМАЗ',
  completedAt: '2026-10-19T06:00:00.000Z',
  odometer: 50000,
};

m.applyPreTripMedicalMark(shift, { examinerName: 'Петрова', organization: 'Медцентр' }, { role: 'admin', name: 'Логист' });
m.applyPreTripTechMark(shift, { responsibleName: 'Механик', odometer: 50100, releaseAllowed: true }, { role: 'admin', name: 'Логист' });

assert.equal(m.state.preTripMedicalJournal.length, 1);
assert.equal(m.state.techControlJournal.length, 1);
assert.equal(m.state.techControlJournal[0].odometer, 50100);
assert.equal(m.state.techControlJournal[0].passed, true);
assert.equal(m.state.techControlJournal[0].resultLabel, 'пройден');
assert.ok(m.state.techControlJournal[0].etoRef.includes('ЕТО'));

m.applyPreTripTechMark(shift, { responsibleName: 'Механик', odometer: 50100, releaseAllowed: false, denyReason: 'Тормоза' }, { role: 'admin', name: 'Л' });
assert.equal(m.state.techControlJournal.filter((e) => !e.passed).length, 1);

console.log('compliance-journals.test.mjs: passed');
