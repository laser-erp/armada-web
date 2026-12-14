/** Перегруз (задание Пети 01.11, решение Евгения 01.11 22:27): вес груза > грузоподъёмности по СТС.
 *  ГАЗ 33104: РММ 7400, без нагрузки 4100 → 3,3 т. Груз 5 т → нет в подборе, назначение заблокировано; груз 3 т → предупреждения нет. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => movedFullSource(rel); // фаза 7.4: для разделённых файлов — части + остаток
const sb = loadTariffSandbox({});
vm.runInContext(read('cabinets/shared/vehicle-sts-mass.js'), sb, { filename: 'vehicle-sts-mass.js' });
vm.runInContext(read('vehicle-podbor.js'), sb, { filename: 'vehicle-podbor.js' });
vm.runInContext(read('cabinets/shared/overload-warning.js'), sb, { filename: 'overload-warning.js' });

const gaz = sb.normalizeFleetVehicle({
  id: 'v-gaz', plate: 'В603СА47', makeModel: 'ГАЗ 33104 Валдай', bodyTypeId: 'board',
  stsMaxMassKg: 7400, stsCurbMassKg: 4100, bodyLengthM: 6, bodyWidthM: 2.4, bodyHeightM: 2.2,
});
assert.equal(gaz.payloadTons, 3.3, 'ГАЗ 33104: 7400 − 4100 = 3,3 т');
const FULL_TEXT = 'Вес груза 5 т больше грузоподъёмности машины 3,3 т (по СТС: РММ − масса без нагрузки). Это перегруз: ПДД п.23.1, КоАП ст.12.21 ч.1. Штрафы указаны ниже.'; // уровень 1: перегруз по СТС

// 1) подбор: груз 5 т — машины нет; груз 3 т — есть
const hooks = { missingBlock: () => [], bodyMatch: () => true };
const pod = sb.armadaVehiclePodbor;
assert.equal(pod.fleetVehiclesMatchingOrder([gaz], { reqPayloadTons: 5 }, hooks).length, 0, 'груз 5 т — нет в подборе');
assert.equal(pod.fleetVehiclesMatchingOrder([gaz], { reqPayloadTons: 3 }, hooks).length, 1, 'груз 3 т — в подборе');

// 2) проверка перегруза и текст
{
  const o5 = { id: 'o5', reqPayloadTons: 5 };
  const c5 = sb.orderOverloadCheck(o5, gaz);
  assert.equal(c5.overloaded, true);
  assert.equal(c5.text, FULL_TEXT, 'дословный текст предупреждения');
  const c3 = sb.orderOverloadCheck({ id: 'o3', reqPayloadTons: 3 }, gaz);
  assert.equal(c3.overloaded, false);
  assert.equal(c3.text, '', 'груз 3 т — предупреждения нет');
  // вес в позициях груза (кг) считается как в подборе
  assert.equal(sb.orderOverloadCheck({ cargoItems: [{ weightValue: 4000, weightUnit: 'kg' }, { weightValue: 1500, weightUnit: 'kg' }] }, gaz).overloaded, true);
  // вес неизвестен — не перегруз
  assert.equal(sb.orderOverloadCheck({ id: 'o0' }, gaz).overloaded, false);
  // машина без СТС и без payloadTons — вес/грузоподъёмность неизвестны: НЕ перегруз
  assert.equal(sb.orderOverloadCheck(o5, { plate: 'А111АА77' }).overloaded, false);
  assert.equal(sb.overloadAssignGuard(o5, { plate: 'А111АА77' }), null, 'без СТС и payloadTons назначение не блокируется');
}

// 3) html для заказчика/водителя: текст + таблица штрафов + ссылки; пусто без перегруза
{
  sb.state.vehicles = [gaz];
  const heavy = { id: 'h', vehiclePlate: 'В603СА47', vehicleId: 'v-gaz', reqPayloadTons: 5 };
  const html = sb.orderOverloadWarningHtml(heavy);
  assert.ok(html.includes('Вес груза 5 т больше грузоподъёмности машины 3,3 т'));
  assert.ok(html.includes('Штрафы и ссылки'));
  assert.ok(html.includes('https://www.consultant.ru/document/cons_doc_LAW_34661/d3c69bb61208edc333be1246111ca044c873d4a2/'), 'ссылка на КоАП 12.21');
  assert.ok(html.includes('https://www.consultant.ru/document/cons_doc_LAW_34661/f727c535f35518ba16c7d51b782a5f6ed67b76a3/'), 'ссылка на КоАП 12.21.1');
  // уровень 1 (перегруз по СТС): только применимое, без штрафов 300–600 тыс.
  assert.ok(html.includes('предупреждение или 500 ₽') && html.includes('7 500 ₽') && html.includes('КАСКО'));
  assert.ok(!html.includes('300 000') && !html.includes('600 000'), 'уровень 1: без строк про 300–600 тыс.');
  // уровень 2 (тяжеловесное): полная таблица
  const gaz3ax = { ...gaz, axles: 2 };
  sb.state.vehicles = [gaz3ax];
  const heavy2 = sb.orderOverloadWarningHtml({ ...heavy, reqPayloadTons: 17 }); // 4,1 + 17 = 21,1 > 18 (+17 %)
  assert.ok(heavy2.includes('300 000 / 450 000 / 600 000 ₽') && heavy2.includes('Тяжеловесное ТС'));
  sb.state.vehicles = [gaz];
  assert.ok(!html.includes('2200'), 'ПП № 2200 в тексте не упоминается');
  assert.equal(sb.orderOverloadWarningHtml({ ...heavy, reqPayloadTons: 3 }), '');
  assert.equal(sb.orderOverloadWarningHtml({ ...heavy, closedAt: '2026-11-02T10:00:00Z' }), '', 'закрытая заявка — без предупреждения');
  assert.equal(sb.orderOverloadWarningHtml({ id: 'n', reqPayloadTons: 5 }), '', 'машина не назначена');
  // машины нет в state (заказчик): грузоподъёмность из снимка заявки
  sb.state.vehicles = [];
  assert.ok(sb.orderOverloadWarningHtml({ ...heavy, transportApp: { vehiclePayloadTons: 3.3 } }).includes('3,3 т'));
  assert.equal(sb.orderOverloadWarningHtml(heavy), '', 'ни машины, ни снимка — не перегруз');
}

// 4) ручное назначение логистом блокируется (applyOwnFleetAssignment) и не меняет заявку
{
  const shown = [];
  const ctx = vm.createContext({
    console, Math, JSON, String, Number, Array, Object, Date, Promise,
    state: { vehicles: [gaz], drivers: [{ id: 'd1', name: 'Иванов' }], orders: [] },
    document: {
      body: { appendChild(el) { shown.push(el); }, classList: { add() {}, remove() {} } },
      createElement() { return { style: {}, set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; } }; },
      getElementById() { return null; },
    },
    esc: (s) => String(s),
    armadaVehiclePodbor: pod,
    adminFleetCompanyId: () => 'co1',
    resolveAssignPlate: (d, p) => p,
    fleetDriversForCompany: () => [{ id: 'd1', name: 'Иванов' }],
    fleetVehiclesForCompany: () => [gaz],
    vehicleMissingAssignBlockParams: () => [],
    vehicleFitsOrder: () => true,
    adminConfirmVehicleFleetMismatch: () => true,
    findDriverRecord: () => ({ id: 'd1', name: 'Иванов' }),
    driverPercent: () => 30, driverPhone: () => '', stampOrderDriverPhone() {},
    currentAdmin: { id: 'a1' },
  });
  vm.runInContext(read('cabinets/shared/overload-warning.js'), ctx);
  vm.runInContext(read('cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-own.js'), ctx);
  const heavy = { id: 'o-h', reqPayloadTons: 5 };
  const r = await ctx.applyOwnFleetAssignment(heavy, 'Иванов', 'В603СА47', 'co1', { driverRec: { id: 'd1', name: 'Иванов' }, allowMismatch: true });
  assert.equal(r.ok, false, 'перегруз — назначение не выполнено');
  assert.equal(r.message, FULL_TEXT);
  assert.equal(heavy.driverName, undefined, 'заявка не изменена');
  assert.equal(heavy.vehiclePlate, undefined);
  assert.equal(shown.length, 1, 'логисту показано окно с таблицей штрафов');
  assert.ok(shown[0].innerHTML.includes('Штрафы и ссылки') && shown[0].innerHTML.includes('consultant.ru'));
  const light = { id: 'o-l', reqPayloadTons: 3 };
  const r2 = await ctx.applyOwnFleetAssignment(light, 'Иванов', 'В603СА47', 'co1', { driverRec: { id: 'd1', name: 'Иванов' }, allowMismatch: true, skipDocsConfirm: true, assignReason: 'тест' });
  assert.equal(r2.ok, true, 'груз 3 т — назначение проходит');
  assert.equal(light.vehiclePlate, 'В603СА47');
  assert.equal(shown.length, 1, 'окна нет');
}
// 5) охват: все ручные назначения идут через applyOwnFleetAssignment / applyCarrierDirectoryAssignment — оба зовут проверку до подтверждений
for (const [rel, call] of [['cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-own.js', 'overloadAssignGuard(o, veh, {'], ['cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-carrier.js', 'overloadPartnerGuard(o, veh)']]) {
  const src = read(rel);
  const gi = src.indexOf(call);
  assert.ok(gi > 0, rel + ': проверка перегруза вызывается');
  assert.ok(gi < src.indexOf('o.driverName'), rel + ': проверка раньше записи назначения в заявку');
}

// 6) (а) окно уже показано — вызывающие не дублируют alert(res.message)
{
  const r = sb.overloadAssignGuard({ id: 'x', reqPayloadTons: 5 }, gaz);
  assert.equal(r.overloadShown, true, 'результат guard помечен overloadShown');
}
for (const [rel, re] of [
  ['cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-bulk.js', /if\(!res\.ok\)\{ if\(!res\.overloadShown\) alert\(res\.message/],
  ['cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js', /if\(!res\.ok\)\{ if\(!res\.overloadShown\) alert\(res\.message\|\|'Не удалось назначить партнёра'/],
  ['cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail.js', /if\(!res\.ok\)\{ if\(!res\.overloadShown\) alert\(res\.message\|\|'Не удалось назначить'\)/],
  ['cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js', /if \(!res\.overloadShown\) alert\(res\.message/],
]) {
  assert.match(read(rel), re, rel + ': alert только если окно перегруза не показано');
}
// массовое назначение: перегруженный заказ пропускается, окно показано (не alert на каждый)
// 7) (б) частник: перегруз — не запрет, а принятие под ответственность (тест owner-overload-ack); логист на бирже — запрет
{
  // то же для логиста при принятии заявки с биржи на свою машину
  const claim = read('cabinets/tk/roles/logist/blocks/exchange/logist-exchange-claim.js');
  assert.ok(claim.indexOf('overloadAssignGuard(o, veh)') > 0 && claim.indexOf('overloadAssignGuard(o, veh)') < claim.indexOf('o.transportApp={'), 'биржа → своя машина: проверка до записи');
}
// 8) (в) карточка заявки логиста показывает предупреждение рядом с блоком назначения (сохранение не блокируется)
{
  const src = read('cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-hero.js'); // фаза 7.4j: раздел назначения вынесен из logist-order-detail.js
  const fnStart = src.indexOf('function adminOrderDetailAssignSectionHtml');
  const fnEnd = src.indexOf('function refreshAdminOrderInvoicePayments');
  const fn = src.slice(fnStart, fnEnd);
  assert.match(fn, /orderOverloadWarningHtml\(o\)/, 'в разделе назначения логиста есть предупреждение');
  assert.ok(!/overloadAssignGuard/.test(fn), 'отрисовка карточки ничего не блокирует');
  sb.state.vehicles = [gaz];
  const heavyAssigned = { id: 'h2', vehiclePlate: 'В603СА47', vehicleId: 'v-gaz', reqPayloadTons: 4 }; // вес изменили после назначения
  assert.ok(sb.orderOverloadWarningHtml(heavyAssigned).includes('Вес груза 4 т больше грузоподъёмности машины 3,3 т'));
}
console.log('overload-warning.test.mjs passed');
process.exit(0);
