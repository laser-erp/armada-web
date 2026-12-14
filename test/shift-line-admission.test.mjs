/**
 * Допуск на линию: ЕТО + мед + тех.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

function loadAdmission() {
  const ctx = {
    isEtoDone: (s) => !!(s && s.completedAt),
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(movedFullSource('shift-eto-review.js'), ctx);
  vm.runInContext(movedFullSource('shift-line-admission.js'), ctx);
  return ctx;
}

const fn = loadAdmission();

const baseShift = {
  id: 'sh1',
  startedAt: '2026-10-19T06:00:00.000Z',
  completedAt: '2026-10-19T06:30:00.000Z',
  vehiclePlate: 'А123АА77',
  odometer: 1000,
};

const onlyDriver = { ...baseShift, preTripMedical: { at: 'x', result: 'admitted' } };
fn.applyPreTripTechMark(onlyDriver, { releaseAllowed: true, odometer: 9999 }, { role: 'driver', driverName: 'Водитель' });
assert.equal(onlyDriver.preTripTech, undefined);

assert.equal(fn.shiftLineAdmitted(baseShift), false);

fn.applyPreTripMedicalMark(baseShift, { examinerName: 'Иванова', organization: 'Медцентр' }, { role: 'admin', name: 'Логист' });
fn.applyPreTripTechMark(baseShift, { responsibleName: 'Механик', odometer: 1005 }, { role: 'admin', name: 'Логист' });

assert.equal(fn.shiftPreTripMedicalOk(baseShift), true);
assert.equal(fn.shiftPreTripTechOk(baseShift), true);
assert.equal(fn.shiftLineAdmitted(baseShift), true);
assert.equal(fn.shiftLineAdmissionBlockMessage(baseShift), null);

const open = { ...baseShift, completedAt: null };
assert.ok(fn.shiftLineAdmissionBlockMessage(open).includes('ЕТО'));

const defectShift = {
  ...baseShift,
  light: { lowBeam: 'Нет', brake: 'Да', turn: 'Да' },
};
fn.applyPreTripMedicalMark(defectShift, { examinerName: 'М', organization: 'О' }, { role: 'admin', name: 'Л' });
fn.applyPreTripTechMark(defectShift, { responsibleName: 'Мех', odometer: 1005, releaseAllowed: true }, { role: 'admin', name: 'Л' });
assert.equal(fn.shiftPreTripTechOk(defectShift), false);
fn.applyEtoDefectFixed(defectShift, 'light.lowBeam', { role: 'admin', name: 'Мех' });
fn.applyPreTripTechMark(defectShift, { responsibleName: 'Мех', odometer: 1005, releaseAllowed: true }, { role: 'admin', name: 'Л' });
assert.equal(fn.shiftPreTripTechOk(defectShift), true);

console.log('shift-line-admission.test.mjs: passed');
