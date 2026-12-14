/** БАГИ №170: у частника не сохранялась машина.
 *  (а) пока нет space и «нашей фирмы» — не сохранять сразу (№177: ждать данные и сохранить самим, без окна «нажмите ещё раз»);
 *  (б) начальная синхронизация/pull не затирает локально добавленную, ещё не ушедшую машину своего space;
 *  (в) после сохранения не рисуется пустая форма, если машина в state есть. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => movedFullSource(rel); // фаза 7.4: для разделённых файлов — части + остаток

function world({ company = true } = {}) {
  const sb = loadTariffSandbox({});
  vm.runInContext(read('cabinets/shared/vehicle-sts-mass.js'), sb);
  vm.runInContext(read('plate-ru.js'), sb); // armadaPlateRu — как в браузере
  const els = {};
  const field = (id, value) => { els[id] = { id, value, classList: { add() {}, remove() {} }, hidden: false }; };
  field('od-veh-plate', 'В412КМ178'); field('od-veh-body', 'tent'); field('od-veh-pay', '');
  field('od-veh-sts-max', '8700'); field('od-veh-sts-curb', '4300'); field('od-veh-axles', '2');
  field('od-veh-l', '6.2'); field('od-veh-w', '2.45'); field('od-veh-h', '2.3');
  els['od-veh-sts-err'] = { textContent: '', hidden: true };
  const log = { els, alerts: [], persisted: 0, rendered: 0 };
  Object.assign(sb, {
    alert: (m) => log.alerts.push(m),
    ownerDriverOwnCompany: () => (company ? { id: 'co1', name: 'ИП Корнилов А. В.' } : null),
    ownerDriverSpaceId: () => (company ? 'sp1' : null),
    ownerDriverEntitlementsForSession: () => ({ maxVehicles: 10 }),
    ownerDriverFleetVehicles: () => (sb.state.vehicles || []).filter((v) => v.spaceId === 'sp1'),
    ownerDriverLinkVehicleToSessionDriver() {},
    ownerDriverHighlightVehicleFields() {},
    ownerDriverVehicleIdFieldsRead: () => ({}), // поля модели/VIN/СТС/ОСАГО (part07-vehicle) — здесь не проверяются
    vehicleLoadMethodsRead: () => null,
    vehicleMissingRequiredParams: () => [],
    persist: () => { log.persisted += 1; },
    bumpDataEpoch() {},
    renderOwnerDriverVehicle: () => { log.rendered += 1; },
  });
  sb.document.getElementById = (id) => els[id] || null; // $ в приложении — обёртка над document.getElementById
  sb.state.vehicles = [];
  vm.runInContext(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part08.js'), sb);
  return { sb, log };
}

// (а) нет фирмы/space — не сохраняем, подсказка
{
  const { sb, log } = world({ company: false });
  sb.ownerDriverSaveVehicleSpecs(-1);
  assert.equal(sb.state.vehicles.length, 0, 'машина не добавлена');
  assert.equal(log.persisted, 0, 'на сервер ничего не ушло');
  assert.equal(log.rendered, 0, 'форма не перерисована (введённое не стёрто)');
  assert.deepEqual([...log.alerts], [], '№177: без окна «нажмите ещё раз» — ждём данные (owner-vehicle-save-wait-177.test.mjs)');
}
// (а) фирма и space есть — сохраняем с companyId и spaceId
{
  const { sb, log } = world({ company: true });
  sb.ownerDriverSaveVehicleSpecs(-1);
  assert.equal(sb.state.vehicles.length, 1, `не сохранилось; окна: ${log.alerts.join(' | ')}; err: ${log.els['od-veh-sts-err'].textContent}`);
  const v = sb.state.vehicles[0];
  assert.equal(v.companyId, 'co1');
  assert.equal(v.spaceId, 'sp1');
  assert.equal(v.bodyTypeId, 'tent');
  assert.equal(v.payloadTons, 4.4);
  assert.equal(log.persisted, 1);
  assert.deepEqual([...log.alerts], []);
}

// (б) гонка: сервер отвечает раньше, чем машина ушла на сервер — локальная машина своего space не теряется
{
  const { sb } = world({ company: true });
  vm.runInContext(read('core/sync/sync-core.js'), sb);
  sb.ownerDriverSaveVehicleSpecs(-1);
  assert.equal(sb.state.vehicles.length, 1);
  const id = sb.state.vehicles[0].id;
  // ответ сервера (начальная синхронизация) без этой машины, но с другой машиной другого space
  const remote = { vehicles: [{ id: 'v-other', plate: 'К111КК78', spaceId: 'sp-other' }], drivers: [], companies: [{ id: 'co1', name: 'ИП Корнилов А. В.', spaceId: 'sp1', roles: ['own'] }], spaces: [{ id: 'sp1', cabinetKind: 'owner_driver' }], orders: [], shifts: [], dataEpoch: 5 };
  sb.applyPayload(remote, { remoteSeq: true, remoteWinsAuth: true });
  const plates = sb.state.vehicles.map((v) => String(v.plate).replace(/\s/g, ''));
  assert.ok(plates.includes('В412КМ178'), `машина не потеряна после ответа сервера: ${plates}`);
  assert.ok(plates.includes('К111КК78'), 'машина с сервера на месте');
  assert.equal(sb.state.vehicles.filter((v) => v.id === id).length, 1);
  // повторный ответ сервера всё ещё без машины (пуш не ушёл) — тоже не теряется
  sb.applyPayload(remote, { remoteSeq: true, remoteWinsAuth: true });
  assert.equal(sb.state.vehicles.filter((v) => v.id === id).length, 1, 'после второго ответа сервера машина на месте');
  // сервер узнал машину (пришла с сервера) — дубля нет, защита снята
  const withIt = { ...remote, vehicles: [...remote.vehicles, { ...sb.state.vehicles.find((v) => v.id === id) }] };
  sb.applyPayload(withIt, { remoteSeq: true, remoteWinsAuth: true });
  assert.equal(sb.state.vehicles.filter((v) => String(v.plate).replace(/\s/g, '') === 'В412КМ178').length, 1, 'без дубля');
  // машина, которую удалили локально, не воскресает
  sb.state.vehicles = sb.state.vehicles.filter((v) => v.id !== id);
  sb.applyPayload(remote, { remoteSeq: true, remoteWinsAuth: true });
  assert.ok(!sb.state.vehicles.some((v) => v.id === id), 'удалённая локально машина не возвращается');
}
// (б) после успешного пуша защита снимается: сервер — источник правды
{
  const { sb } = world({ company: true });
  vm.runInContext(read('core/sync/sync-core.js'), sb);
  sb.ownerDriverSaveVehicleSpecs(-1);
  const id = sb.state.vehicles[0].id;
  sb.pushServerState = async () => ({ ok: true });
  sb.assertPushServerStateSuccess = (r) => r;
  await sb.pushServerStateQueued();
  const remote = { vehicles: [], drivers: [], companies: [], spaces: [], orders: [], shifts: [], dataEpoch: 9 };
  sb.applyPayload(remote, { remoteSeq: true, remoteWinsAuth: true });
  assert.ok(!sb.state.vehicles.some((v) => v.id === id), 'после успешного пуша сервер вправе убрать машину (удалили на другом устройстве)');
}
// (в) пока нет space/фирмы — вместо пустой формы «Добавьте машину» подсказка «загружаются»; с фирмой и без машин — форма
{
  for (const [company, expectForm] of [[false, false], [true, true]]) {
    const { sb } = world({ company });
    const view = { innerHTML: '', classList: { add() {}, remove() {} } };
    const prev = sb.document.getElementById;
    sb.document.getElementById = (id) => (id === 'owner-driver-view' ? view : prev(id));
    sb.$ = sb.document.getElementById;
    sb.ownerDriverFleetVehicles = () => [];
    sb.ownerDriverVehicleNavEnabled = () => false;
    sb.ownerDriverVehicleSpecsFormHtml = () => '<form-stub/>';
    sb.ownerDriverWireVehicleSpecsForm = () => {};
    vm.runInContext(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part09.js'), sb);
    sb.renderOwnerDriverVehicle();
    assert.equal(view.innerHTML.includes('<form-stub/>'), expectForm, `company=${company}: ${view.innerHTML.slice(0, 120)}`);
    if (!expectForm) assert.match(view.innerHTML, /загружаются/);
  }
}
console.log('owner-vehicle-save.test.mjs passed');
process.exit(0);
