/**
 * 16.12 (task-17): «Погрузочная высота» / данные машин в «Своём автопарке» не сохранялись.
 *
 * Причина (воспроизведено на staging): карточка ТС (`#vc-save-head`) писала только в локальный
 * `state.vehicles` + отложенный `persist()` (2.2 с). Любой пришедший в это окно полный remote-payload
 * (`applyPayload` из ответа по другой машине/смене, pull, reconcile) возвращал `state.vehicles` к серверной
 * копии — правка терялась до PATCH. Плюс сигнатуры «уже отправлено» зависели от порядка ключей, поэтому
 * каждый persist пере-PATCH-ил все машины (rev рос без правок, ответы по чужим записям затирали карточку).
 *
 * Тест проверяет:
 *  (1) pending-правка существующей машины переживает `applyPayload` до подтверждения PATCH;
 *  (2) pending снимается, когда сервер вернул именно эту версию; после — сервер источник правды;
 *  (3) `saveVehicleCardNow` помечает pending и вызывает `persistAdminFleetEntityImmediate('vehicle', id)`;
 *  (4) обработчик `#vc-save-head` реально пишет floor в state и сохраняет через `saveVehicleCardNow`;
 *  (5) `armadaFleetItemSig`/`adminOrderEntitySig`/`adminShiftEntitySig` не зависят от порядка ключей;
 *      seeding baseline после remote-merge помечает неизменённые записи «уже на сервере»;
 *  (6) `readFleetVehicleRowFromDom` читает «Погрузочную высоту» из `veh-floor-i` и не теряет её без поля.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => movedFullSource(rel);

function world() {
  const sb = loadTariffSandbox({});
  vm.runInContext(read('core/sync/sync-core.js'), sb);
  return sb;
}
const V = (over) => ({
  id: 'v1',
  plate: 'М277НО 198',
  bodyTypeId: 'board',
  payloadTons: 5,
  bodyLengthM: 6,
  bodyWidthM: 2.4,
  bodyHeightM: 2.2,
  loadingFloorHeightM: 1,
  spaceId: 'sp1',
  companyId: 'co1',
  ...over,
});
const remotePayload = (vehicles, extra = {}) => ({
  vehicles,
  drivers: [],
  companies: [],
  orders: [],
  shifts: [],
  spaces: [],
  dataEpoch: 100,
  ...extra,
});

// ── (1)-(2) pending-правка существующей машины переживает applyPayload ──────────────────────────────
{
  const sb = world();
  const other = sb.normalizeFleetVehicle(V({ id: 'v-other', plate: 'О535МВ 198', loadingFloorHeightM: null }));
  const edit = sb.normalizeFleetVehicle(V({ id: 'v-edit', plate: 'М277НО 198', loadingFloorHeightM: 1 }));
  sb.state.vehicles = [other, edit];
  // пользователь ввёл 1.55 в карточке ТС: локальная правка + pending до PATCH
  sb.state.vehicles[1] = sb.normalizeFleetVehicle({ ...edit, loadingFloorHeightM: 1.55 });
  sb.markLocalVehiclePending('v-edit');
  assert.equal(sb.state.vehicles[1].loadingFloorHeightM, 1.55);

  // пришёл полный payload от PATCH другой машины (О535МВ) — в нём у М277НО ещё старый floor
  const staleRemote = remotePayload(
    [
      sb.normalizeFleetVehicle(V({ id: 'v-other', plate: 'О535МВ 198', loadingFloorHeightM: null })),
      // entity-порядок ключей (как отдаёт сервер) — не должен ломать сравнение
      { loadingFloorHeightM: 1, bodyHeightM: 2.2, bodyLengthM: 6, bodyWidthM: 2.4, bodyTypeId: 'board', payloadTons: 5, plate: 'М277НО 198', id: 'v-edit', spaceId: 'sp1', companyId: 'co1' },
    ],
    { dataEpoch: 101 }
  );
  sb.applyPayload(staleRemote, { remoteSeq: true, remoteWinsAuth: true });
  assert.equal(
    sb.state.vehicles.find((v) => v.id === 'v-edit')?.loadingFloorHeightM,
    1.55,
    'локальная правка (pending) не должна затираться устаревшим remote-payload'
  );
  assert.equal(vm.runInContext('pendingLocalVehicleIds', sb).has('v-edit'), true, 'pending сохраняется до подтверждения PATCH');

  // сервер подтвердил именно эту версию (ответ PATCH по М277НО) — floor 1.55, ключи в порядке сервера.
  // location берём из локальной правки: normalizeFleetVehicle дописывает updatedAt, если location нет (это не правка пользователя).
  const localLoc = sb.state.vehicles.find((v) => v.id === 'v-edit').location;
  const ackRemote = remotePayload(
    [
      sb.normalizeFleetVehicle(V({ id: 'v-other', plate: 'О535МВ 198', loadingFloorHeightM: null })),
      { location: localLoc, loadingFloorHeightM: 1.55, bodyHeightM: 2.2, bodyLengthM: 6, bodyWidthM: 2.4, bodyTypeId: 'board', payloadTons: 5, plate: 'М277НО 198', id: 'v-edit', spaceId: 'sp1', companyId: 'co1' },
    ],
    { dataEpoch: 102 }
  );
  sb.applyPayload(ackRemote, { remoteSeq: true, remoteWinsAuth: true });
  assert.equal(sb.state.vehicles.find((v) => v.id === 'v-edit')?.loadingFloorHeightM, 1.55);
  assert.equal(vm.runInContext('pendingLocalVehicleIds', sb).has('v-edit'), false, 'после подтверждения версии pending снимается');

  // после снятия pending сервер — источник правды (правку убрали на другом устройстве)
  sb.applyPayload(staleRemote, { remoteSeq: true, remoteWinsAuth: true });
  assert.equal(
    sb.state.vehicles.find((v) => v.id === 'v-edit')?.loadingFloorHeightM,
    1,
    'после подтверждения PATCH сервер снова источник правды'
  );
}

// ── (3) saveVehicleCardNow: pending + немедленный entity PATCH ─────────────────────────────────────
const guardsSrc = readFileSync(
  path.join(root, 'cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-guards.js'),
  'utf8'
);
{
  const calls = [];
  const g = {
    state: { vehicles: [] },
    alert() {},
    $: () => null,
    document: { getElementById: () => null },
    markLocalVehiclePending: (id) => calls.push(['pending', id]),
    persistAdminFleetEntityImmediate: async (kind, id) => {
      calls.push(['immediate', kind, id]);
      return { ok: true };
    },
    persist: () => calls.push(['persist']),
  };
  g.globalThis = g;
  vm.runInNewContext(guardsSrc, g);
  const res = await g.saveVehicleCardNow({ id: 'v1' });
  assert.equal(res.ok, true);
  assert.deepEqual(calls, [['pending', 'v1'], ['immediate', 'vehicle', 'v1']], 'pending ДО PATCH, затем immediate entity PATCH');
}
{
  // legacy-режим: нет persistAdminFleetEntityImmediate → обычный persist(), pending всё равно ставится
  const calls = [];
  const g = {
    state: { vehicles: [] },
    alert() {},
    $: () => null,
    document: { getElementById: () => null },
    markLocalVehiclePending: (id) => calls.push(['pending', id]),
    persist: () => calls.push(['persist']),
  };
  g.globalThis = g;
  vm.runInNewContext(guardsSrc, g);
  const res = await g.saveVehicleCardNow({ id: 'v2' });
  assert.equal(res.ok, true);
  assert.deepEqual(calls, [['pending', 'v2'], ['persist']]);
}

// ── (4) обработчик #vc-save-head: floor из DOM → state → saveVehicleCardNow ─────────────────────────
{
  const els = {};
  const el = (id, value = '') => ({ id, value: String(value), hidden: false, style: {}, classList: { add() {}, remove() {} }, onclick: null, addEventListener() {} });
  const set = (id, value) => { els[id] = el(id, value); return els[id]; };
  set('vc-model', 'ГАЗ Валдай');
  set('vc-catalog-model', '');
  set('vc-catalog-manual', '');
  set('vc-body-type', 'board');
  set('vc-vin', '');
  set('vc-payload', '5');
  set('vc-l', '6');
  set('vc-w', '2.4');
  set('vc-h', '2.2');
  set('vc-floor-h', '1.55');
  set('vc-odo', '');
  set('vc-sts-max', '');
  set('vc-sts-curb', '');
  set('vc-sts-err', '');
  set('vc-axles', '');
  set('vc-save-head', '');
  set('vc-save-crew', '');
  set('veh-card-back', '');
  set('vc-body-search', '');
  const saved = [];
  const state = { vehicles: [], _vehicleCardId: null };
  const sb = {
    state,
    show() {},
    $: (id) => els[id] || null,
    document: { getElementById: (id) => els[id] || null, querySelectorAll: () => [] },
    window: {},
    esc: (s) => String(s ?? ''),
    numOrNull: (raw) => { const n = +String(raw ?? '').replace(',', '.'); return n > 0 && !Number.isNaN(n) ? n : null; },
    normalizeFleetVehicle: (v) => ({ ...v }),
    bumpDataEpoch() {},
    persist() {},
    flashCatOk() {},
    alert() {},
    wireFleetBodyTypeSearch() {},
    wireFleetTrailerToggles() {},
    wireVehicleCardHeightFields() {},
    wireVehicleCatalogPicker() {},
    readFleetTrailerFromDom: () => ({ hasTrailer: false, trailerPlate: '' }),
    validateFleetTrailer: () => true,
    vehicleStsMassRead: () => ({ ok: true }),
    vehicleStsMassApplyToVehicle() {},
    vehicleLoadMethodsRead: () => null,
    vehicleLoadMethodsBind() {},
    vehicleStsMassBind() {},
    assertFleetVehicleRequired: () => true,
    guardVehicleDuplicateBeforeSave: async () => true,
    fleetVehicleFieldIdsCard: () => ({}),
  };
  sb.globalThis = sb;
  const v = { id: 'v1', plate: 'М277НО 198', bodyTypeId: 'board', payloadTons: 5, bodyLengthM: 6, bodyWidthM: 2.4, bodyHeightM: 2.2, loadingFloorHeightM: 1 };
  state.vehicles = [v];
  Object.assign(sb, {
    saveVehicleCardNow: async (vehicle) => { saved.push({ ...vehicle }); return { ok: true }; },
    openVehicleCard: () => {},
  });
  vm.runInNewContext(readFileSync(path.join(root, 'cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-wire-1.js'), 'utf8'), sb);
  sb.logistVehicleCardWire1(v, 0, { innerHTML: '' }, { textContent: '' });
  assert.equal(typeof els['vc-save-head'].onclick, 'function', 'обработчик #vc-save-head назначен');
  await els['vc-save-head'].onclick();
  assert.equal(state.vehicles[0].loadingFloorHeightM, 1.55, 'floor из #vc-floor-h записан в state');
  assert.equal(saved.length, 1, 'saveVehicleCardNow вызван (немедленный entity PATCH + pending)');
  assert.equal(saved[0].id, 'v1');
  assert.equal(saved[0].loadingFloorHeightM, 1.55);
}

// ── (5) канонические sig + seeding baseline ────────────────────────────────────────────────────────
{
  const sb = world();
  sb.shiftCloneForApi = (s) => { const c = structuredClone(s); delete c._entityRev; return c; };
  const fleetA = { id: 'v1', plate: 'М277НО 198', loadingFloorHeightM: 1.2, bodyTypeId: 'board', nested: { b: 2, a: 1 }, list: [1, { y: 2, x: 1 }] };
  const fleetB = { list: [1, { x: 1, y: 2 }], nested: { a: 1, b: 2 }, bodyTypeId: 'board', loadingFloorHeightM: 1.2, plate: 'М277НО 198', id: 'v1' };
  assert.equal(sb.armadaFleetItemSig('vehicle', fleetA), sb.armadaFleetItemSig('vehicle', fleetB), 'sig машины не зависит от порядка ключей');
  const ordA = { id: 'o1', status: 'new', _entityRev: 5, cargo: { b: 2, a: 1 } };
  const ordB = { cargo: { a: 1, b: 2 }, status: 'new', id: 'o1' };
  assert.equal(sb.adminOrderEntitySig(ordA), sb.adminOrderEntitySig(ordB), 'sig заказа не зависит от порядка ключей');
  const shA = { id: 's1', endedAt: '2026-12-16T10:00:00Z', _entityRev: 3, draft: { b: 2, a: 1 } };
  const shB = { draft: { a: 1, b: 2 }, endedAt: '2026-12-16T10:00:00Z', id: 's1' };
  assert.equal(sb.adminShiftEntitySig(shA), sb.adminShiftEntitySig(shB), 'sig смены не зависит от порядка ключей');

  // seeding: state-машина в порядке normalizeFleetVehicle, remote — в порядке entity API (другой порядок ключей)
  const stateV = sb.normalizeFleetVehicle(V({ id: 'v-seed', plate: 'О535МВ 198', loadingFloorHeightM: 1.2 }));
  sb.state.vehicles = [stateV];
  // remote — та же машина, но с ключами в порядке entity API (как отдаёт сервер)
  const remoteV = Object.fromEntries(Object.entries(stateV).sort(([a], [b]) => a.localeCompare(b)));
  remoteV._entityRev = 7;
  const remote = { vehicles: [remoteV], orders: [{ id: 'o1', status: 'new' }], shifts: [{ id: 's1', endedAt: 'x' }] };
  sb.state.orders = [{ id: 'o1', status: 'new' }];
  sb.state.shifts = [{ id: 's1', endedAt: 'x' }];
  vm.runInContext('armadaFleetPushedSig.clear(); armadaOrdersPushedSig.clear(); armadaShiftsPushedSig.clear();', sb);
  sb.seedAdminEntityPushBaselineAfterRemoteMerge(remote);
  assert.equal(sb.fleetNeedsPush('vehicle', sb.state.vehicles[0]), false, 'неизменённая машина после seeding не пере-PATCH-ится');
  assert.equal(sb.adminOrderNeedsPush(sb.state.orders[0]), false, 'неизменённый заказ после seeding не пере-PATCH-ится');
  assert.equal(sb.adminShiftNeedsPush(sb.state.shifts[0]), false, 'неизменённая смена после seeding не пере-PATCH-ится');
  sb.state.vehicles[0] = sb.normalizeFleetVehicle({ ...sb.state.vehicles[0], loadingFloorHeightM: 1.55 });
  assert.equal(sb.fleetNeedsPush('vehicle', sb.state.vehicles[0]), true, 'изменённая машина должна уйти на сервер');
}

// ── (6) readFleetVehicleRowFromDom: «Погрузочная высота» ───────────────────────────────────────────
{
  const els = {};
  const g = {
    state: { vehicles: [] },
    alert() {},
    $: (id) => els[id] || null,
    document: { getElementById: (id) => els[id] || null },
    normalizeFleetVehicle: (v) => ({ ...v }),
    numOrNull: (raw) => { const n = +String(raw ?? '').replace(',', '.'); return n > 0 && !Number.isNaN(n) ? n : null; },
    readFleetTrailerFromDom: () => ({ hasTrailer: false, trailerPlate: '' }),
    validateFleetTrailer: () => true,
    fleetVehicleHeightUiMode: () => 'open',
    fleetVehicleFieldIdsCatalog: () => ({}),
    assertFleetVehicleRequired: () => true,
  };
  g.globalThis = g;
  vm.runInNewContext(guardsSrc, g);
  for (const [id, value] of [['veh-0', '20'], ['veh-body-0', 'board'], ['veh-pay-0', '5'], ['veh-l-0', '6'], ['veh-w-0', '2.4'], ['veh-h-0', '2.2']]) els[id] = { value };
  const prev = { id: 'v1', plate: 'М277НО 198', bodyTypeId: 'board', loadingFloorHeightM: 1 };
  // поле отрисовано → читаем введённое значение
  els['veh-floor-0'] = { value: '1.55' };
  let got = g.readFleetVehicleRowFromDom(0, prev);
  assert.equal(got.loadingFloorHeightM, 1.55, 'readFleetVehicleRowFromDom читает «Погрузочную высоту» из veh-floor-i');
  // поля нет (старая разметка) → значение из prev не теряется
  delete els['veh-floor-0'];
  got = g.readFleetVehicleRowFromDom(0, prev);
  assert.equal(got.loadingFloorHeightM, 1, 'без поля veh-floor-i прежнее значение сохраняется');
}

console.log('vehicle-card-save-pending.test.mjs: ok');
process.exit(0);
