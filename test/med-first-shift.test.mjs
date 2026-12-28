import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
vm.runInContext(readFileSync(new URL('../cabinets/driver-employee/blocks/driver-med-first.js', import.meta.url), 'utf8'), sb);
// фаза 7.3: открытая смена водителя и вчерашняя смена — в кабинете водителя (были в app.js)
for (const f of ['driver-prev-day-shift.js', 'driver-open-shift-runtime.js', 'driver-shift-nudge-eto.js']) vm.runInContext(readFileSync(new URL(`../cabinets/driver-employee/blocks/${f}`, import.meta.url), 'utf8'), sb);

// Медосмотр первым (Евгений 26.10): смена «ждёт медосмотр» → допущен → выбор машины; старые смены — как раньше
assert.equal(sb.driverNoVehicleStep({ id: 'a', medStatus: 'pending' }), 'awaitMedical');
assert.equal(sb.driverNoVehicleStep({ id: 'a', medStatus: 'pending', preTripMedical: { at: 'x', result: 'admitted' } }), 'chooseVehicle');
assert.equal(sb.driverNoVehicleStep({ id: 'a' }), 'chooseVehicle', 'смены без medStatus — прежний путь');
assert.equal(sb.shiftMedFirstDenied({ preTripMedical: { at: 'x', result: 'not_admitted' } }), true);
// журнал медика: строка «ожидает осмотра» при открытии смены
sb.state.shifts = [{ id: 'p1', spaceId: 'sp', driverName: 'Иванов', startedAt: '2026-10-28T06:00:00Z', medStatus: 'pending' },
  { id: 'p2', spaceId: 'sp', driverName: 'Петров', startedAt: '2026-10-28T06:10:00Z', medStatus: 'pending', preTripMedical: { at: 'y', result: 'admitted' } }];
const rows = sb.medFirstPendingJournalRows('sp');
assert.equal(rows.length, 1);
assert.equal(rows[0].driverName, 'Иванов');
assert.equal(rows[0].result, 'ожидает осмотра');
// №135: после входа смена «ждёт медосмотр» восстанавливается на экран ожидания, не «Главная»
vm.runInContext(`armExitGuard=()=>{}; DRIVER='Иванов'; DRIVER_COMPANY_ID='co1'; driverSessionDriverId=()=>'d1';`, sb);
sb.state.shift = null; sb.state.step = 'idle';
sb.state.shifts = [{ id: 'q1', driverId: 'd1', driverName: 'Иванов', spaceId: 'sp', ownCompanyId: 'co1', startedAt: new Date().toISOString(), medStatus: 'pending', _entityRev: 3, messages: [] }];
assert.equal(vm.runInContext('(syncOpenShiftRuntime()||{}).id', sb), 'q1');
assert.equal(sb.state.step, 'awaitMedical', 'после входа — экран «ждёт медосмотр»');
// Логист/механик: смена «ждёт медосмотр» — в доске ЕТО есть кнопка «Медосмотр», шаг «Ждёт медосмотр»
vm.runInContext(readFileSync(new URL('../cabinets/tk/shared/admission/shift-admission-board.js', import.meta.url), 'utf8'), sb);
// смена админ-доски всегда в пространстве; модуль медосмотра включён (28.12: без space модули считаются неизвестными/выкл.)
sb.state.spaces = [{ id: 'spMed', moduleOverrides: { medical: true } }];
sb.adminOpenShifts = () => [{ id: 'm1', spaceId: 'spMed', driverName: 'Иванов', startedAt: new Date().toISOString(), medStatus: 'pending' }];
const board = vm.runInContext('renderAdminEtoBoard()', sb);
assert.match(board, /data-shift-med="m1"/, 'кнопка «Медосмотр» до ЕТО');
assert.doesNotMatch(board, /data-shift-tech="m1"/, 'техконтроль — только после ЕТО');
assert.match(board, /Ждёт медосмотр/);
// Отмена «ждёт медосмотр»: на сервер уходит именно отменённая смена с endedAt (01:45: уходила копия без endedAt)
sb.state.shift = { id: 'c1', driverId: 'd1', spaceId: 'sp', startedAt: new Date().toISOString(), medStatus: 'pending', _entityRev: 2, messages: [] };
sb.state.shifts = [structuredClone(sb.state.shift)];
let sentShift = null;
vm.runInContext(`armadaConfirm=async()=>true; renderInput=()=>{}; add=()=>{};`, sb);
sb.persistDriverShiftImmediate = async (o) => { sentShift = o && o.shift; return { ok: true }; };
await vm.runInContext('driverCancelPendingShift()', sb);
assert.ok(sentShift && sentShift.endedAt && sentShift.medStatus === 'cancelled', 'отправлена отменённая смена');
assert.equal(sb.state.shift, null);
// «Брошена» без endedAt — своя смена закрывается и уходит на сервер (смена 1398bf68)
let sealed = null;
sb.pushSealedShiftToEntity = (x) => { sealed = x; };
sb.state.shift = null;
sb.state.shifts = [{ id: 'g1', driverId: 'd1', spaceId: 'sp', startedAt: new Date().toISOString(), medStatus: 'pending', abandoned: true, _entityRev: 4, orders: [] }];
assert.equal(vm.runInContext('findOpenShift()', sb), null);
assert.ok(sealed && sealed.id === 'g1' && sealed.endedAt && sealed.medStatus === 'cancelled', 'закрыта и отправлена');
// Евгений 28.10: «медосмотр первым» — только при подключённом модуле «medical» (по умолчанию выключен)
assert.equal(sb.spaceModuleEnabled({ id: 'sp' }, 'medical'), false, 'без подключения — выключен');
assert.equal(sb.spaceModuleEnabled({ id: 'sp' }, 'fuel'), true, 'прочие модули — как раньше');
assert.equal(sb.spaceModuleEnabled({ id: 'sp', moduleOverrides: { medical: true } }, 'medical'), true);
sb.state.spaces = [{ id: 'spOff' }, { id: 'spOn', moduleOverrides: { medical: true } }];
assert.equal(sb.driverMedFirstEnabled({ spaceId: 'spOff' }), false);
assert.equal(sb.driverMedFirstEnabled({ spaceId: 'spOn' }), true);
// Допуск по модулям: без модулей — ЕТО достаточно; с модулями — нужны отметки медика и механика
sb.isEtoDone = () => true;
const sh0 = { id: 'a1', spaceId: 'spOff' };
assert.equal(sb.shiftLineAdmitted(sh0), true, 'без модулей — допуск по ЕТО');
sb.state.spaces.push({ id: 'spBoth', moduleOverrides: { medical: true, mechanic: true } });
const sh1 = { id: 'a2', spaceId: 'spBoth' };
assert.equal(sb.shiftLineAdmitted(sh1), false, 'с модулями — нужны отметки');
assert.match(sb.shiftLineAdmissionMissing(sh1).join(';'), /медосмотра/);
assert.match(sb.shiftLineAdmissionMissing(sh1).join(';'), /техконтрол/);
assert.equal(sb.shiftLineAdmissionMissing(sh0).length, 0);
console.log('med-first-shift.test.mjs passed');
process.exit(0);
