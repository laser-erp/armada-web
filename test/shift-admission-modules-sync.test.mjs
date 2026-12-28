import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

// 28.12.2026: «Нужен допуск» у водителя при выключенных модулях медосмотра/техконтроля.
// Причина: локальный state без space смены → shiftModuleOn считал модули включёнными;
// нормализация space теряла серверные флаги modules.
const { sandbox: sb } = loadAdminBootScripts('app.js');
const SP = 'b713867e-1c60-4391-bf27-8262c1206e11';
sb.isEtoDone = () => true;
sb.shiftEtoOpenDefects = () => [];
const openShift = { id: 'e5ad5770', spaceId: SP, startedAt: '2026-12-28T06:18:51.481Z', endedAt: null };

function reset(spaces) {
  sb.state.spaces = spaces;
  sb.state.shifts = [{ ...openShift }];
  sb.state.shift = null;
}
const spaceOff = { id: SP, name: 'ООО «Армада»', modules: { payroll: true } };
const spaceOn = { id: SP, name: 'ООО «Армада»', modules: { payroll: true, medical: true, mechanic: true } };

// 1) Модули выключены (как в прод-/state): ЕТО пройден — допуск есть, чипа и сообщения нет.
reset([spaceOff]);
assert.equal(sb.shiftModuleOn(openShift, 'medical'), false);
assert.equal(sb.shiftModuleOn(openShift, 'mechanic'), false);
assert.equal(sb.shiftLineAdmitted(openShift), true, 'модули выключены — ЕТО достаточно');
assert.equal(sb.shiftLineAdmissionMissing(openShift).length, 0, 'нет требований медосмотра/техконтроля');

// 2) Space смены отсутствует в локальном state (старый кэш /v): не блокируем водителя.
reset([]);
assert.equal(sb.shiftModuleOn(openShift, 'medical'), false, 'неизвестно → медосмотр не требуем');
assert.equal(sb.shiftModuleOn(openShift, 'mechanic'), false, 'неизвестно → техконтроль не требуем');
assert.equal(sb.shiftModuleOn(openShift, 'fuel'), true, 'не-opt-in модули — как раньше');
assert.equal(sb.shiftLineAdmitted(openShift), true);
assert.equal(sb.shiftLineAdmissionMissing(openShift).length, 0);
assert.equal(sb.shiftLineAdmissionBlockMessage(openShift), null);
assert.equal(sb.canDriverDepartAfterAdmission(openShift), true);

// 3) Модули реально включены: требование отметок сохраняется.
reset([spaceOn]);
assert.equal(sb.shiftModuleOn(openShift, 'medical'), true);
assert.equal(sb.shiftModuleOn(openShift, 'mechanic'), true);
assert.equal(sb.shiftLineAdmitted(openShift), false);
assert.match(sb.shiftLineAdmissionMissing(openShift).join(';'), /медосмотра/);
assert.match(sb.shiftLineAdmissionMissing(openShift).join(';'), /техконтрол/);
const withMarks = { ...openShift, preTripMedical: { at: '2026-12-28T06:30:00Z', result: 'admitted' },
  preTripTech: { at: '2026-12-28T06:31:00Z', releaseAllowed: true, result: 'release_allowed', odometer: 100 } };
assert.equal(sb.shiftLineAdmitted(withMarks), true, 'с отметками — допущен');
assert.equal(sb.shiftLineAdmissionMissing(withMarks).length, 0);

// 4) Синк обновляет spaces: старые флаги не остаются, серверные modules сохраняются после migrateSpaces.
sb.state.spaces = [{ id: SP, name: 'ООО «Армада»', modules: { medical: true, mechanic: true } }];
sb.state.companies = []; sb.state.admins = []; sb.state.drivers = []; sb.state.vehicles = [];
sb.state.orders = []; sb.state.shifts = [];
sb.applyPayload({ spaces: [spaceOff], companies: [], orders: [], shifts: [] }, { remoteSeq: true });
const synced = sb.findSpaceById(SP);
assert.equal(JSON.stringify(synced.modules), JSON.stringify({ payroll: true }), 'серверные modules дошли до state');
assert.equal(sb.shiftLineAdmitted(openShift), true, 'после синка допуск по актуальным модулям');
assert.equal(JSON.stringify(sb.normalizeSpace({ id: SP, name: 'ООО «Армада»', modules: { payroll: true } }).modules), JSON.stringify({ payroll: true }));
assert.equal(sb.normalizeSpace({ id: SP, name: 'ООО «Армада»' }).modules, undefined, 'без modules — не выдумываем');

// 5) Регресс: смена/ЕТО/выезд/закрытие — как было.
sb.isEtoDone = () => false;
reset([spaceOff]);
assert.equal(sb.shiftLineAdmitted(openShift), false);
assert.match(sb.shiftLineAdmissionMissing(openShift).join(';'), /завершите ЕТО/);
assert.doesNotMatch(sb.shiftLineAdmissionMissing(openShift).join(';'), /медосмотра|техконтрол/);
sb.isEtoDone = () => true;
assert.equal(sb.shiftLineAdmitted({ ...openShift, endedAt: '2026-12-28T18:00:00Z' }), false, 'закрытая смена не допущена');
assert.equal(sb.shiftLineAdmissionMissing(null).join(';'), 'откройте смену');
assert.equal(sb.canDriverDepartAfterAdmission({ ...openShift, endedAt: '2026-12-28T18:00:00Z' }), false);
assert.equal(sb.canDriverDepartAfterAdmission({ ...withMarks }), true);

console.log('shift-admission-modules-sync.test.mjs passed');
process.exit(0);
