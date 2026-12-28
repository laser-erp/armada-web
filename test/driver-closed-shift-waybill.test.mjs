/** /v → ЕТО и История: путевой лист закрытой смены (28.12.2026).
 *  Закрытая смена: блок «Смена закрыта · … · одометр возврата N» + кнопка ПЛ, «Открыть смену» остаётся.
 *  Открытая смена — как раньше; печать идёт через существующий openWaybillPrint(shift). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadF0Sandbox, seedF0World, setDriverSession } from './f0-eto-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');
const BOOT = read('boot-loader.js');

const closedShift = (over = {}) => ({
  id: 'sh-closed', driverId: 'drv-staff', driverName: 'Иванов Иван',
  ownCompanyId: 'co-f0-own', spaceId: 'sp-f0-qa',
  startedAt: '2026-12-28T05:00:00.000Z', endedAt: '2026-12-28T17:00:00.000Z',
  vehiclePlate: 'А111АА77', odometer: 99900, parkingOdometer: 100500, orders: [],
  ...over,
});

/** Песочница /v с закрытой сменой; ensureWaybillForShift выдаёт номер по счётчику. */
function closedEnv(shift, opts = {}) {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  setDriverSession(sb, 'Иванов Иван', 'co-f0-own');
  const calls = { ensure: 0, persist: 0, printed: [] };
  sb.ensureWaybillForShift = opts.ensure || ((s) => {
    calls.ensure++;
    s.waybill = s.waybill || {};
    if (!s.waybill.number) s.waybill.number = `ПЛ-28.12.2026-${calls.ensure}`;
    s.waybill.odometerIn = s.parkingOdometer != null ? +s.parkingOdometer : null;
    return s.waybill;
  });
  sb.persistDriverShiftImmediate = () => { calls.persist++; return Promise.resolve(); };
  sb.openWaybillPrint = (s) => calls.printed.push(s);
  sb.state.shifts = [shift];
  sb.state.shift = shift;
  const body = sb.$('eto-body');
  const btn = { dataset: { wbShift: shift.id }, onclick: null, disabled: false, textContent: '' };
  body.querySelectorAll = (sel) => (sel === 'button.driver-waybill-print' ? [btn] : []);
  return { sb, body, btn, calls };
}

test('boot-loader подключает модуль ПЛ закрытой смены', () => {
  assert.match(BOOT, /driver-closed-shift-waybill\.js/);
});

test('/v ЕТО: закрытая смена показывает ПЛ и «Открыть смену»', () => {
  const sh = closedShift();
  const { sb, body, btn, calls } = closedEnv(sh);
  sb.renderEtoPanel();
  const html = body.innerHTML;
  assert.match(html, /class="hint ok-hint driver-closed-shift-line"/, 'строка читаема в тёмной теме');
  assert.match(html, /Смена закрыта · 28\.12\.2026 · А111АА77 · одометр возврата 100500/);
  assert.match(html, /Путевой лист № ПЛ-28\.12\.2026-1 — Печать/);
  assert.match(html, /class="secondary driver-waybill-print"[^>]*style="color:#1E1F22"/, 'текст кнопки читаем на белой карточке');
  assert.match(html, /id="open-shift-eto">Открыть смену/);
  assert.equal(calls.ensure, 1);
  assert.equal(calls.persist, 1, 'новый номер сохраняется один раз');
  assert.equal(typeof btn.onclick, 'function');
  btn.onclick({ stopPropagation() {} });
  assert.equal(calls.printed.length, 1);
  assert.equal(calls.printed[0].id, 'sh-closed');
  assert.equal(calls.printed[0].waybill.odometerIn, 100500, 'wb.odometerIn = parkingOdometer');
});

test('/v ЕТО: старый ПЛ без номера не меняется при повторном открытии', () => {
  const sh = closedShift();
  const { sb, body, calls } = closedEnv(sh);
  sb.renderEtoPanel();
  const first = body.innerHTML;
  sb.renderEtoPanel();
  assert.equal(body.innerHTML, first);
  assert.equal(calls.ensure, 2, 'номер не генерируется заново');
  assert.equal(calls.persist, 1, 'повторно не сохраняется');
  assert.match(first, /ПЛ-28\.12\.2026-1/);
});

test('/v ЕТО: если ПЛ не сформирован — понятная строка, смена открывается', () => {
  const sh = closedShift();
  const { sb, body } = closedEnv(sh, { ensure: () => null });
  sb.renderEtoPanel();
  assert.match(body.innerHTML, /Путевой лист не сформирован — обновите экран или обратитесь к логисту/);
  assert.match(body.innerHTML, /id="open-shift-eto">Открыть смену/);
  assert.doesNotMatch(body.innerHTML, /driver-waybill-print/);
});

test('/v ЕТО: открытая смена — прежний вид с «Допущен на линию»', () => {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  setDriverSession(sb, 'Иванов Иван', 'co-f0-own');
  const sh = closedShift({ id: 'sh-open', endedAt: null, parkingOdometer: null, waybill: { number: 'ПЛ-28.12.2026-9' } });
  sb.state.shifts = [sh];
  sb.state.shift = sh;
  sb.driverEtoPanelShowsDone = () => true;
  sb.shiftLineAdmitted = () => true;
  sb.renderEtoDepartQuickHtml = () => '';
  const body = sb.$('eto-body');
  sb.renderEtoPanel();
  assert.match(body.innerHTML, /Допущен на линию · ПЛ № ПЛ-28\.12\.2026-9/);
  assert.match(body.innerHTML, /id="eto-waybill-print">Путевой лист \(печать\)/);
  assert.doesNotMatch(body.innerHTML, /driver-closed-shift-line|Смена закрыта/);
});

test('/v ЕТО: владелец-водитель /o — старая смена без driverId по компании', () => {
  const sh = closedShift({ driverId: undefined });
  const { sb, body } = closedEnv(sh);
  sb.renderEtoPanel();
  assert.match(body.innerHTML, /Смена закрыта · 28\.12\.2026/);
  assert.match(body.innerHTML, /driver-waybill-print/);
});

test('/v История: у закрытой смены кнопка ПЛ, у открытой — нет', () => {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  setDriverSession(sb, 'Иванов Иван', 'co-f0-own');
  const closed = closedShift({ waybill: { number: 'ПЛ-28.12.2026-7' } });
  const open = closedShift({
    id: 'sh-open', endedAt: null, startedAt: '2026-12-29T05:00:00.000Z',
    vehiclePlate: 'В222ВВ77', waybill: { number: 'ПЛ-29.12.2026-1' },
  });
  sb.state.shifts = [closed, open];
  sb.state.shift = open;
  sb.openDriverPanel = () => {};
  const list = sb.$('shifts-list');
  sb.showShifts();
  const html = list.innerHTML;
  assert.match(html, /data-wb-shift="sh-closed"[^>]*>Путевой лист № ПЛ-28\.12\.2026-7 — Печать/);
  assert.doesNotMatch(html, /data-wb-shift="sh-open"/);
});

test('/v История: кнопка вызывает openWaybillPrint(shift), ПЛ создаётся при клике', () => {
  const sb = loadF0Sandbox();
  seedF0World(sb);
  setDriverSession(sb, 'Иванов Иван', 'co-f0-own');
  const calls = { ensure: 0, persist: 0, printed: [] };
  sb.ensureWaybillForShift = (s) => {
    calls.ensure++;
    s.waybill = s.waybill || {};
    if (!s.waybill.number) s.waybill.number = 'ПЛ-28.12.2026-7';
    s.waybill.odometerIn = 100500;
    return s.waybill;
  };
  sb.persistDriverShiftImmediate = () => { calls.persist++; return Promise.resolve(); };
  sb.openWaybillPrint = (s) => calls.printed.push(s);
  const sh = closedShift();
  sb.state.shifts = [sh];
  sb.state.shift = sh;
  sb.openDriverPanel = () => {};
  const list = sb.$('shifts-list');
  sb.showShifts();
  assert.match(list.innerHTML, /Путевой лист \(печать\)/, 'без номера кнопка всё равно есть');
  const btn = { dataset: { wbShift: sh.id }, onclick: null, disabled: false, textContent: '' };
  list.querySelectorAll = (sel) => (sel === 'button.driver-waybill-print' ? [btn] : []);
  sb.driverWireClosedShiftWaybill(list);
  btn.onclick({ stopPropagation() {} });
  assert.equal(calls.ensure, 1);
  assert.equal(calls.persist, 1);
  assert.equal(calls.printed[0].id, 'sh-closed');
  assert.equal(calls.printed[0].waybill.number, 'ПЛ-28.12.2026-7');
});

test('ПЛ: «Одометр при возврате» печатается из parkingOdometer', () => {
  const sb = loadTariffSandbox({});
  Object.assign(sb, {
    shiftLineAdmitted: () => true,
    normalizeRuPlate: (p) => String(p || '').trim().toUpperCase().replace(/\s+/g, ' '),
    esc: (x) => String(x == null ? '' : x),
    dateTime: (x) => String(x),
    printWindowToolbarHtml: () => '',
    bodyTypeLabel: (id) => ({ tent: 'Тент' }[id] || ''),
    findSpaceById: () => null,
    currentOwnCompany: () => null,
    findDriverRecord: () => ({ name: 'Иванов И. И.', licenseNo: '77 00 123456', licenseIssuedAt: '2020-05-17' }),
  });
  sb.state.vehicles = [{ id: 'v1', plate: 'В412КМ178', spaceId: 'sp1', makeModel: 'ГАЗель NEXT', bodyTypeId: 'tent', hasTrailer: false, trailerPlate: '' }];
  vm.runInContext(movedFullSource('waybill-fill.js'), sb);
  vm.runInContext(movedFullSource('waybill-doc.js'), sb);
  const sh = {
    id: 's1', spaceId: 'sp1', driverName: 'Иванов И. И.', vehiclePlate: 'в412км178',
    startedAt: '2026-12-28T05:00:00.000Z', endedAt: '2026-12-28T17:00:00.000Z',
    parkingOdometer: 100500, lineAdmission: { admittedAt: '2026-12-28T05:10:00.000Z' }, orders: [],
  };
  const wb = sb.ensureWaybillForShift(sh);
  assert.equal(wb.odometerIn, 100500);
  const html = sb.buildWaybillHtml(sh);
  assert.match(html, /Одометр при возврате, км<\/th><td>100500<\/td>/);
});
