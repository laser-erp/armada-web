/** БАГИ №153: чек-лист «до выезда» — шаги по включённым модулям кабинета; отказ — отдельно; машина заказа. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = { console };
vm.createContext(sb);
vm.runInContext(`var state = { shift: null, orders: [] }; var MODS = { medical: true, mechanic: true };
  function syncOpenShiftRuntime(){ throw new Error('чек-лист не должен звать syncOpenShiftRuntime'); }
  function sameVehiclePlate(a,b){ return String(a).replace(/\\s/g,'').toUpperCase()===String(b).replace(/\\s/g,'').toUpperCase(); }
  function isEtoDone(s){ return !!s.etoDone; }
  function shiftModuleOn(s, m){ return !!MODS[m]; }
  function shiftPreTripMedicalOk(s){ return !!(s.preTripMedical && s.preTripMedical.result === 'admitted'); }
  function shiftPreTripTechOk(s){ return !!(s.preTripTech && s.preTripTech.releaseAllowed === true); }
  function shiftEtoOpenDefects(){ return []; }
  function orderEtrnReadyForDepart(){ return { ok: true }; }
  function esc(s){ return String(s); }
  function shiftLineAdmitted(s){ return !!(s.etoDone && (!MODS.medical || shiftPreTripMedicalOk(s)) && (!MODS.mechanic || shiftPreTripTechOk(s))); }
  function ensureWaybillForShift(){}
  function shiftAssignedDriverId(s){ return s.driverId; }
  function driverDocExpiryItems(d){ return d.over ? [{ label: 'ВУ', phrase: 'просрочено 3 дн.', level: 'over' }] : []; }
  function vehicleDocExpiryItems(){ return []; }`, sb);
vm.runInContext(readFileSync(path.join(WP, 'cabinets/shared/depart-checklist.js'), 'utf8'), sb);
const order = { id: 'o1', vehiclePlate: 'А111АА77' };
const keys = () => Array.from(sb.driverDepartChecklist(order).filter((x) => !x.ok), (x) => x.key + (x.deny ? '!' : '')); // массив из песочницы — копия для deepEqual
assert.deepEqual(keys(), ['shift'], 'без смены — только «откройте смену»');
vm.runInContext(`state.shift = { id: 's1', vehiclePlate: 'А111АА77' };`, sb);
assert.deepEqual(keys(), ['eto', 'medical', 'tech'], 'смена есть: ЕТО, медосмотр, техконтроль');
vm.runInContext(`MODS = { medical: false, mechanic: false };`, sb);
assert.deepEqual(keys(), ['eto'], 'модули выключены — только ЕТО');
vm.runInContext(`MODS = { medical: true, mechanic: true }; state.shift.etoDone = true;
  state.shift.preTripMedical = { at: 'x', result: 'not_admitted' }; state.shift.preTripTech = { at: 'y', releaseAllowed: false, denyReason: 'тормоза' };`, sb);
assert.deepEqual(keys(), ['medical!', 'tech!'], 'отказы медика и механика — отдельно');
vm.runInContext(`state.shift.preTripMedical.result = 'admitted'; state.shift.preTripTech.releaseAllowed = true;`, sb);
assert.deepEqual(keys(), ['waybill'], 'допущен, но нет путевого листа');
vm.runInContext(`state.shift.waybill = { number: 'ПЛ-1' };`, sb);
assert.equal(sb.driverDepartChecklistReady(order), true, 'всё пройдено — можно выезжать');
assert.equal(sb.driverDepartChecklistHtml(order), '', 'готово — без блока');
vm.runInContext(`state.shift.driverId = 'd1'; state.drivers = [{ id: 'd1', over: true }];`, sb);
assert.equal(sb.driverDepartChecklistReady(order), true, 'просроченные документы — не запрет');
assert.match(sb.driverDepartChecklistHtml(order), /⚠ Водитель: ВУ — просрочено 3 дн\./, 'предупреждение видно');
vm.runInContext(`state.drivers = [];`, sb);
vm.runInContext(`state.shift.vehiclePlate = 'В222ВВ77';`, sb);
assert.deepEqual(keys(), ['samePlate!'], 'смена на другой машине — спросить логиста');
assert.match(sb.driverDepartChecklistHtml(order), /спросите логиста/);
// логист: чек-лист по смене назначенного водителя, отметка на канбане
vm.runInContext(`state.shift = null; MODS = { medical: true, mechanic: true };
  state.shifts = [{ id: 'sL', driverId: 'd7', vehiclePlate: 'А111АА77', startedAt: '2026-11-02T05:00:00Z', etoDone: true }];`, sb);
const lo = { id: 'o7', driverId: 'd7', vehiclePlate: 'А111АА77' };
assert.match(sb.logistDepartReadinessBadge(lo), /не готов: пройдите предрейсовый медосмотр/);
assert.match(sb.logistDepartReadinessHtml(lo), /Водитель до выезда:/);
vm.runInContext(`state.shifts[0].preTripMedical = { at: 'x', result: 'not_admitted' };`, sb);
assert.match(sb.logistDepartReadinessBadge(lo), /не допущен/);
assert.equal(sb.logistDepartReadinessBadge({ ...lo, departAt: 'x' }), '', 'выехал — без отметки');
assert.equal(sb.logistDepartReadinessBadge({ id: 'o8' }), '', 'без водителя — без отметки');
// A1 11:10: при orderStep='closeShiftParking' отрисовка чек-листа не меняет state (глубокое сравнение до/после)
vm.runInContext(`MODS = { medical: true, mechanic: true };
  state.drivers = [{ id: 'd1', over: true }];
  state.shift = { id: 'sC', driverId: 'd1', vehiclePlate: 'А111АА77', startedAt: '2026-11-02T05:00:00Z', orderStep: 'closeShiftParking' };
  state.shifts = [state.shift, { id: 'sL2', driverId: 'd7', vehiclePlate: 'А111АА77', startedAt: '2026-11-02T05:00:00Z' }];
  state.orderStep = 'closeShiftParking';`, sb);
const snap = () => vm.runInContext('JSON.stringify(state)', sb);
const before = snap();
sb.driverDepartChecklistHtml(order);
sb.driverDepartChecklistReady(order);
sb.driverDepartChecklist(order);
sb.logistDepartReadinessHtml(lo);
sb.logistDepartReadinessBadge(lo);
assert.deepEqual(JSON.parse(snap()), JSON.parse(before), 'отрисовка чек-листа не меняет state (closeShiftParking)');
assert.equal(snap(), before, 'state побайтно тот же');
// БАГИ №243: модули выключены → допуск сразу после ЕТО, путевой лист формируется в чек-листе
vm.runInContext(`MODS = { medical: false, mechanic: false };
  state.shift = { id: 'sW', driverId: 'd1', vehiclePlate: 'А111АА77', startedAt: '2026-11-02T05:00:00Z', etoDone: true, spaceId: 'sp1' };
  state.vehicles = []; state.shifts = [state.shift];
  function ensureWaybillForShift(s){ if(s && s.etoDone) s.waybill = s.waybill || { number: 'ПЛ-243' }; }`, sb);
assert.equal(sb.driverDepartChecklist(order).find((x) => x.key === 'waybill')?.ok, true, 'путевой лист формируется в чек-листе (БАГИ №243)');
assert.equal(sb.driverDepartChecklistReady(order), true, 'можно выезжать без ручной выдачи путевого листа');

console.log('driver-depart-checklist-153.test.mjs: passed');
