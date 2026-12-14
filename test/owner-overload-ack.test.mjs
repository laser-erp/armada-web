import { srcWithModules } from './src-with-modules.mjs';
/** Перегруз у частника (решение Евгения 02.11): не запрет, а принятие под ответственность.
 *  Без галочки — не берёт; с галочкой — берёт и пишет overloadAck; логист по-прежнему заблокирован; пометка у заказчика и логиста. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs';
import vm from 'node:vm';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => movedFullSource(rel); // фаза 7.4: для разделённых файлов — части + остаток
const sb0 = loadTariffSandbox({});
vm.runInContext(read('cabinets/shared/vehicle-sts-mass.js'), sb0);
vm.runInContext(read('vehicle-podbor.js'), sb0);
// Валдай: масса без нагрузки 4,0 т, СТС 3,5 т (РММ 7,5 т), 2 оси
const gaz = sb0.normalizeFleetVehicle({ id: 'v-gaz', plate: 'В603СА47', bodyTypeId: 'board', stsMaxMassKg: 7500, stsCurbMassKg: 4000, axles: 2 });
assert.equal(gaz.payloadTons, 3.5);
assert.equal(gaz.axles, 2, 'число осей переносится normalizeFleetVehicle');
const gazNoAxles = sb0.normalizeFleetVehicle({ id: 'v-gaz2', plate: 'В604СА47', bodyTypeId: 'board', stsMaxMassKg: 7500, stsCurbMassKg: 4000 });
assert.equal(gazNoAxles.axles, null);
// шаланда: 3 оси, G 14 т, РММ 28 т → 14 т; груз 15 т → 29 > 25 (ПП 2060) → тяжеловесное
const shalanda = sb0.normalizeFleetVehicle({ id: 'v-sh', plate: 'Е777КХ47', bodyTypeId: 'board', stsMaxMassKg: 28000, stsCurbMassKg: 14000, axles: 3 });
assert.equal(shalanda.payloadTons, 14);

function makeCtx(veh = gaz, cargo = 5) {
  const els = {};
  ['overload-owner-ack-check', 'overload-owner-ack-ok', 'overload-owner-ack-cancel'].forEach((id) => { els[id] = { disabled: true, checked: false }; });
  const alerts = [];
  const order = { id: 'ex1', onExchange: true, reqPayloadTons: cargo, ownCompanyId: 'cust', sequentialNumber: 7, spaceId: 'sp' };
  const upserts = [];
  const ctx = vm.createContext({
    console, Math, JSON, String, Number, Array, Object, Date, Promise, setTimeout,
    state: { vehicles: [veh], drivers: [], orders: [order], shift: { vehiclePlate: veh.plate } },
    document: {
      body: { appendChild(el) { els[el.id] = el; } },
      createElement() { return { style: {}, set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; } }; },
      getElementById: (id) => els[id] || null,
    },
    esc: (s) => String(s),
    armadaVehiclePodbor: sb0.armadaVehiclePodbor,
    alert: (m) => alerts.push(m),
    DRIVER: 'Иванов',
    ownerDriverIsMyFirmOrder: () => false, ownerDriverSpaceId: () => 'sp',
    billingGuard: () => ({ ok: true }),
    ownerDriverOwnCompany: () => ({ id: 'myco', name: 'ИП Иванов' }),
    ownerDriverFleetVehicles: () => [veh],
    vehicleFitsOrder: () => true,
    ownerDriverLinkedAdmin: () => null,
    findCompanyById: () => null,
    findDriverRecord: () => ({ id: 'drv1', name: 'Иванов' }),
    uuid: () => 'u1', routeText: () => 'A-B',
    driverPercent: () => 30, driverPhone: () => '',
    upsertOrder: (o) => upserts.push(o.id), persist() {}, renderOwnerDriverExchange() {},
  });
  vm.runInContext(read('cabinets/shared/overload-warning.js'), ctx);
  vm.runInContext(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part05-counterparty.js'), ctx);
  vm.runInContext(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part05-exchange.js'), ctx);
  return { ctx, els, alerts, order, upserts };
}
const tick = () => new Promise((r) => setImmediate(r));

// 1) без галочки кнопка неактивна, «Взять» не срабатывает; «Отмена» — заказ не берётся
{
  const { ctx, els, order, upserts } = makeCtx();
  ctx.ownerDriverClaimExchangeOrder('ex1');
  await tick(); await tick();
  const html = els['overload-owner-ack-overlay']._html;
  assert.ok(html.includes('Взять под свою ответственность') && html.includes('Отмена'));
  assert.ok(html.includes('Я понимаю, что перевозка с перегрузом нарушает ПДД п.23.1 и КоАП ст.12.21, 12.21.1; ответственность на мне'));
  assert.ok(html.includes('Попросите заказчика уменьшить вес') && html.includes('Разделите груз на 2 рейса'));
  assert.ok(!html.includes('300 000') && !html.includes('Грузоотправитель'), 'уровень 1: только применимое, без 300–600 тыс.');
  assert.ok(html.includes('предупреждение или 500 ₽') && html.includes('7 500 ₽') && html.includes('3.11') && html.includes('3.12') && !html.includes('3.4') && html.includes('КАСКО'));
  assert.ok(!/АПВГК|автоматическ|ДПС|прим\.2/i.test(html), 'уровень 1: без утверждений про ДПС/АПВГК/прим.2 (сверка 02.11)');
  assert.ok(html.includes('Для проверки на тяжеловесность') === false, 'оси и масса известны — подсказки нет');
  assert.ok(/id="overload-owner-ack-ok" disabled/.test(html), 'без галочки кнопка неактивна');
  els['overload-owner-ack-ok'].onclick(); // нажали без галочки
  await tick();
  assert.equal(order.onExchange, true, 'без галочки заказ не взят');
  els['overload-owner-ack-cancel'].onclick();
  await tick(); await tick();
  assert.equal(order.onExchange, true, 'Отмена — заказ не берётся');
  assert.equal(order.overloadAck, undefined);
  assert.equal(upserts.length, 0);
}
// 2) с галочкой — берёт, overloadAck записан
{
  const { ctx, els, order, upserts } = makeCtx();
  ctx.ownerDriverClaimExchangeOrder('ex1');
  await tick(); await tick();
  els['overload-owner-ack-check'].checked = true;
  els['overload-owner-ack-check'].onchange();
  assert.equal(els['overload-owner-ack-ok'].disabled, false, 'с галочкой кнопка активна');
  els['overload-owner-ack-ok'].onclick();
  await tick(); await tick();
  assert.equal(order.onExchange, false, 'заказ взят');
  assert.equal(order.vehiclePlate, 'В603СА47');
  assert.equal(order.overloadAck.by, 'drv1');
  assert.equal(order.overloadAck.byName, 'Иванов');
  assert.equal(order.overloadAck.cargoTons, 5);
  assert.equal(order.overloadAck.payloadTons, 3.5);
  assert.equal(order.overloadAck.level, 1);
  assert.ok(!isNaN(Date.parse(order.overloadAck.at)));
  assert.deepEqual([...upserts], ['ex1']);
  // 4) пометка у заказчика и логиста (orderOverloadWarningHtml)
  ctx.state.vehicles = [gaz];
  const html = ctx.orderOverloadWarningHtml(order);
  assert.match(html, /⚠ Перегруз — принят водителем под свою ответственность \(\d\d\.\d\d\.\d{4}\)/);
  const noAck = { ...order }; delete noAck.overloadAck;
  assert.ok(!ctx.orderOverloadWarningHtml(noAck).includes('принят водителем'));
}
// 3) без перегруза — окна нет, заказ берётся сразу
{
  const { ctx, els, order } = makeCtx();
  order.reqPayloadTons = 3;
  ctx.ownerDriverClaimExchangeOrder('ex1');
  await tick(); await tick();
  assert.equal(els['overload-owner-ack-overlay'], undefined);
  assert.equal(order.onExchange, false);
  assert.equal(order.overloadAck, undefined);
}
// 7) нет числа осей → уровень 1 с подсказкой (частник берёт с галочкой)
{
  const { ctx, els, order } = makeCtx(gazNoAxles);
  ctx.ownerDriverClaimExchangeOrder('ex1');
  await tick(); await tick();
  const html = els['overload-owner-ack-overlay']._html;
  assert.ok(html.includes('Для проверки на тяжеловесность укажите массу без нагрузки и число осей в карточке машины.'));
  els['overload-owner-ack-check'].checked = true; els['overload-owner-ack-check'].onchange(); els['overload-owner-ack-ok'].onclick();
  await tick(); await tick();
  assert.equal(order.onExchange, false);
  assert.equal(order.overloadAck.level, 1);
}
// 8) шаланда 3 оси, G 14 + груз 15 = 29 > 25: уровень 2 — запрет всем, частник тоже
{
  const { ctx, els, order } = makeCtx(shalanda, 15);
  const info = ctx.orderOverloadCheck(order, shalanda);
  assert.equal(info.level, 2);
  assert.equal(info.actualMassTons, 29);
  assert.equal(info.maxMassTons, 25);
  ctx.ownerDriverClaimExchangeOrder('ex1');
  await tick(); await tick();
  assert.equal(els['overload-owner-ack-overlay'], undefined, 'окна принятия нет');
  assert.ok(els['overload-warning-overlay']._html.includes('тяжеловесное ТС') && els['overload-warning-overlay']._html.includes('300 000 / 450 000 / 600 000 ₽'), 'окно запрета с полной таблицей');
  assert.equal(order.onExchange, true, 'тяжеловесное: частник не берёт');
  assert.equal(order.overloadAck, undefined);
  assert.equal(ctx.overloadAssignGuard(order, shalanda).ok, false, 'логист: запрет');
  // 4 оси: лимит 32 т; 5+ осей — не заложено → уровень 1 с пояснением
  assert.equal(ctx.orderOverloadCheck({ reqPayloadTons: 22 }, { ...shalanda, axles: 4, payloadTons: 14 }).level, 2, '14 + 22 = 36 > 32 на 12,5 %');
  assert.equal(ctx.orderOverloadCheck({ reqPayloadTons: 20 }, { ...shalanda, axles: 4, payloadTons: 14 }).level, 1, '14 + 20 = 34 > 32 на 6,3 % — уровень 1');
  // 5 и более осей — 38 т (ПП 2060 Прил.3)
  const five = ctx.orderOverloadCheck({ reqPayloadTons: 20 }, { ...shalanda, axles: 5, payloadTons: 14 });
  assert.equal(five.maxMassTons, 38);
  assert.equal(five.level, 1, '14 + 20 = 34 ≤ 38 → уровень 1');
  const five2 = ctx.orderOverloadCheck({ reqPayloadTons: 28 }, { ...shalanda, axles: 6, payloadTons: 14 });
  assert.equal(five2.level, 2, '14 + 28 = 42 > 38 на 10,5 % → уровень 2');
  assert.equal(five2.maxMassTons, 38);
}
// 13) превышение допустимой массы ПП 2060 до 10 % включительно — частник берёт под ответственность; больше 10 % — запрет (решение Евгения 02.11)
for (const [cargo, pct, takes] of [[14.5, 2.8, true], [15.8, 10, true], [15.9, 10.6, false]]) {
  const { ctx, els, order } = makeCtx(gaz, cargo);
  const info = ctx.orderOverloadCheck(order, gaz);
  assert.equal(info.level, takes ? 1 : 2, `груз ${cargo} (${pct} %)`);
  ctx.ownerDriverClaimExchangeOrder('ex1');
  await tick(); await tick();
  if (!takes) {
    assert.equal(els['overload-owner-ack-overlay'], undefined, `${pct} %: окна принятия нет`);
    assert.equal(order.onExchange, true, `${pct} %: запрет`);
    continue;
  }
  const html = els['overload-owner-ack-overlay']._html;
  assert.ok(html.includes(`Превышение допустимой массы на ${String(pct).replace('.', ',')} % — тяжеловесное ТС; штрафа по ст.12.21.1 нет (ч.2–3 утратили силу).`), `${pct} %: текст в окне`);
  els['overload-owner-ack-check'].checked = true; els['overload-owner-ack-check'].onchange(); els['overload-owner-ack-ok'].onclick();
  await tick(); await tick();
  assert.equal(order.onExchange, false, `${pct} %: берёт с галочкой`);
  assert.equal(order.overloadAck.level, 1);
  assert.equal(order.overloadAck.pct, pct, 'в overloadAck — pct');
}
// 10) поле «число осей» в формах: чтение, ошибка, перенос в машину
{
  const el = (v) => ({ value: v, classList: { add() {}, remove() {} } });
  const err = { textContent: '', hidden: true };
  const r = sb0.vehicleStsMassRead(el('7500'), el('4000'), el(''), err, el('2'));
  assert.equal(r.ok, true); assert.equal(r.axles, 2); assert.equal(r.payloadTons, 3.5);
  assert.equal(sb0.vehicleStsMassRead(el(''), el(''), el(''), err, el('')).axles, null, 'пусто — null');
  const bad = sb0.vehicleStsMassRead(el('7500'), el('4000'), el(''), err, el('12'));
  assert.equal(bad.ok, false); assert.equal(err.textContent, 'Число осей — целое число от 1 до 9');
  const v = {}; sb0.vehicleStsMassApplyToVehicle(v, r); assert.equal(v.axles, 2);
  for (const rel of ['cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-card.js', 'cabinets/tk/shared/catalogs/catalog-fleet-add.js', 'cabinets/owner-driver/blocks/owner-driver-cabinet-part07-vehicle.js']) {
    assert.match(read(rel), /axles/, rel + ': поле «Число осей»');
  }
}
// 5) логист по-прежнему заблокирован (назначение и биржа)
{
  const g = sb0.armadaVehiclePodbor && null; void g;
  const sb = loadTariffSandbox({});
  vm.runInContext(read('cabinets/shared/overload-warning.js'), sb);
  const r = sb.overloadAssignGuard({ id: 'x', reqPayloadTons: 5 }, gaz);
  assert.equal(r.ok, false);
  assert.equal(r.overloadShown, true);
  const claim = read('cabinets/tk/roles/logist/blocks/exchange/logist-exchange-claim.js');
  assert.ok(claim.includes('overloadAssignGuard(o, veh)'));
  assert.ok(!/overloadAck|overloadOwnerClaimGuard/.test(claim), 'биржа логиста: принятия под ответственность нет — запрет');
}
// 6) клиентский merge и серверный список сохраняют overloadAck
assert.match(read('core/order/order-guards.js'), /lo\.overloadAck&&!cur\.overloadAck/);
assert.match(readFileSync(path.join(root, '../armada-api/src/entity/order-state-merge.js'), 'utf8'), /'overloadAck'/); // ключи слияния заказа вынесены из state-hydrate.js (18.11)

// 11) логист: свой парк — «запрещать» / «разрешать с подтверждением»; партнёр — уровень 1 с пометкой, уровень 2 запрет
function logistCtx(mode, vehicles) {
  const els = {};
  ['overload-owner-ack-check', 'overload-owner-ack-ok', 'overload-owner-ack-cancel'].forEach((id) => { els[id] = { disabled: true, checked: false }; });
  const upserts = [];
  const ctx = vm.createContext({
    console, Math, JSON, String, Number, Array, Object, Date, Promise,
    state: { vehicles, drivers: [{ id: 'd1', name: 'Иванов' }], orders: [], spaces: [{ id: 'sp1', ...(mode ? { overloadLogistMode: mode } : {}) }] },
    document: { body: { appendChild(el) { els[el.id] = el; } }, createElement() { return { style: {}, set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; } }; }, getElementById: (id) => els[id] || null },
    esc: (x) => String(x), alert() {},
    armadaVehiclePodbor: sb0.armadaVehiclePodbor,
    findSpaceById: (id) => ctx.state.spaces.find((x) => x.id === id) || null,
    currentAdmin: { id: 'a1', name: 'Логист Петров', spaceId: 'sp1' },
    adminFleetCompanyId: () => 'co1', resolveAssignPlate: (d, p) => p,
    fleetDriversForCompany: () => [{ id: 'd1', name: 'Иванов' }], fleetVehiclesForCompany: () => vehicles,
    vehicleMissingAssignBlockParams: () => [], vehicleFitsOrder: () => true, adminConfirmVehicleFleetMismatch: () => true,
    findDriverRecord: () => ({ id: 'd1', name: 'Иванов' }), driverPercent: () => 30, driverPhone: () => '', stampOrderDriverPhone() {},
    upsertOrder: (o) => { upserts.push(o.id); }, persist() {}, renderAdmin() {}, samePersonName: (a, b) => a === b, formatPhone: (x) => x,
    companyHasRole: () => true, findCompanyById: () => null, bumpDataEpoch() {}, clearOrderBooking() {}, syncOrderDocsOnAssign() {},
  });
  vm.runInContext(read('cabinets/shared/overload-warning.js'), ctx);
  vm.runInContext(read('cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-own.js'), ctx);
  vm.runInContext(read('cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-assign-carrier.js'), ctx);
  return { ctx, els, upserts };
}
const asg = async (ctx, o) => ctx.applyOwnFleetAssignment(o, 'Иванов', 'В603СА47', 'co1', { driverRec: { id: 'd1', name: 'Иванов' }, allowMismatch: true, skipDocsConfirm: true, assignReason: 'тест' });
{ // свой парк + «запрещать» (по умолчанию) → запрет, заказ не меняется
  const { ctx } = logistCtx(null, [gaz]);
  const o = { id: 'o1', reqPayloadTons: 5 };
  const r = await asg(ctx, o);
  assert.equal(r.ok, false); assert.equal(o.driverName, undefined); assert.equal(o.overloadAck, undefined);
}
{ // свой парк + «разрешать с подтверждением»: окно, без галочки не назначает; с галочкой — назначено + overloadAck логиста
  const { ctx, els, upserts } = logistCtx('confirm', [gaz]);
  const o = { id: 'o2', reqPayloadTons: 5 };
  const r = await asg(ctx, o);
  assert.equal(r.ok, false); assert.equal(r.overloadPending, true); assert.equal(r.overloadShown, true);
  assert.equal(o.driverName, undefined, 'до подтверждения заказ не изменён');
  assert.ok(els['overload-owner-ack-overlay']._html.includes('Взять под свою ответственность'));
  els['overload-owner-ack-ok'].onclick(); await tick(); await tick();
  assert.equal(o.driverName, undefined, 'без галочки не назначено');
  els['overload-owner-ack-check'].checked = true; els['overload-owner-ack-check'].onchange(); els['overload-owner-ack-ok'].onclick();
  await tick(); await tick();
  assert.equal(o.vehiclePlate, 'В603СА47', 'с галочкой назначено');
  assert.equal(o.overloadAck.role, 'logist'); assert.equal(o.overloadAck.byName, 'Логист Петров'); assert.equal(o.overloadAck.level, 1);
  assert.deepEqual([...upserts], ['o2']);
  assert.match(ctx.orderOverloadWarningHtml(o), /подтверждён логистом, Логист Петров/);
  // тяжеловесное (уровень 2) в режиме confirm — всё равно запрет
  const { ctx: c2 } = logistCtx('confirm', [shalanda]);
  const o2 = { id: 'o3', reqPayloadTons: 15 };
  const r2 = await c2.applyOwnFleetAssignment(o2, 'Иванов', 'Е777КХ47', 'co1', { driverRec: { id: 'd1', name: 'Иванов' }, allowMismatch: true, skipDocsConfirm: true });
  assert.equal(r2.ok, false); assert.equal(r2.overloadPending, undefined); assert.equal(o2.driverName, undefined);
}
{ // партнёр: уровень 1 — назначается с пометкой; уровень 2 — запрет
  const mk = (veh) => ({ id: 'carr1', partnerSpaceId: 'sp-partner', name: 'ООО Партнёр', drivers: [{ id: 'pd1', name: 'Сидоров', phone: '' }], vehicles: [veh] });
  const { ctx } = logistCtx(null, [gaz]);
  const o = { id: 'p1', reqPayloadTons: 5 };
  const r = ctx.applyCarrierDirectoryAssignment(o, mk(gaz), 'Сидоров', 'В603СА47');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(o.overloadAck.partner, true); assert.equal(o.overloadAck.role, 'logist'); assert.equal(o.overloadAck.byName, 'Логист Петров');
  assert.match(ctx.orderOverloadWarningHtml({ ...o, vehicleId: 'v-gaz', vehiclePlate: 'В603СА47' }), /машина партнёра, назначено логистом/);
  const { ctx: c2 } = logistCtx(null, [shalanda]);
  const o2 = { id: 'p2', reqPayloadTons: 15 };
  const r2 = c2.applyCarrierDirectoryAssignment(o2, mk(shalanda), 'Сидоров', 'Е777КХ47');
  assert.equal(r2.ok, false); assert.equal(o2.driverName, undefined); assert.equal(o2.overloadAck, undefined);
}
// 12) настройка кабинета: нормализация space и поле в «Свой автопарк»
assert.match(srcWithModules('store.js'), /overloadLogistMode==='confirm'\) out\.overloadLogistMode='confirm'/);
assert.match(read('admin-cabinet-settings.js'), /id="cab-overload-mode"[\s\S]*запрещать[\s\S]*разрешать с подтверждением логиста/);
console.log('owner-overload-ack.test.mjs passed');
process.exit(0);
