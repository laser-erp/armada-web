/** Часть 5 плана подбора: тип кузова + способы погрузки/выгрузки (решение Евгения 02.11).
 *  Умолчание способов машины — по типу кузова (таблица custLoadMethodsForBodyType по справочнику Аси), правится в карточке (loadMethods). */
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
for (const f of ['vehicle-podbor.js', 'cabinets/shared/vehicle-load-methods.js', 'cabinets/customer/blocks/orders-chat/customer-chat-body-methods.js']) {
  vm.runInContext(read(f), sb, { filename: f });
}
const run = (code) => vm.runInContext(code, sb);
const veh = (bodyTypeId, extra = {}) => sb.normalizeFleetVehicle({
  plate: 'А111АА77', bodyTypeId, payloadTons: 5, bodyLengthM: 6, bodyWidthM: 2.4, bodyHeightM: 2.2, loadingFloorHeightM: 1.2, ...extra,
});
const hooks = () => run('vehiclePodborHooks()');
const pod = sb.armadaVehiclePodbor;
const fits = (v, o) => pod.fleetVehiclesMatchingOrder([v], o, hooks()).length === 1;

// 1) тент + «боковая» → подходит
assert.equal(fits(veh('tent'), { vehicleTypeIds: ['tent'], loadingMethods: ['side'] }), true);
// 2) фургон + «боковая» → не подходит, причина «только задняя погрузка»; тип той же группы (tent) его не спасает
{
  const van = veh('van');
  const o = { vehicleTypeIds: ['tent'], loadingMethods: ['side'] };
  assert.equal(fits(van, o), false);
  assert.deepEqual(Array.from(sb.vehicleMismatchReasons(van, o)), ['только задняя погрузка']);
  assert.equal(fits(van, { vehicleTypeIds: ['tent'], loadingMethods: ['rear'] }), true, 'фургон + «задняя» — подходит');
  assert.equal(fits(van, { vehicleTypeIds: ['tent'], loadingMethods: ['tail_lift'] }), true, 'фургон: гидроборт');
}
// 3) машина с loadMethods=[rear], выставленными руками, тип tent → «боковая» не подходит
{
  const t = veh('tent', { loadMethods: ['rear'] });
  const o = { vehicleTypeIds: ['tent'], loadingMethods: ['side'] };
  assert.equal(fits(t, o), false);
  assert.deepEqual(Array.from(sb.vehicleMismatchReasons(t, o)), ['только задняя погрузка']);
  assert.deepEqual(Array.from(t.loadMethods), ['rear']);
}
// выгрузка проверяется так же, причина называет выгрузку
{
  const van = veh('van');
  const o = { vehicleTypeIds: ['tent'], unloadingMethods: ['top'] };
  assert.equal(fits(van, o), false);
  assert.deepEqual(Array.from(sb.vehicleMismatchReasons(van, o)), ['только задняя выгрузка']);
}
// 4) тип без записи в таблице и без loadMethods: НЕ исключается, пометка «уточнить у перевозчика»
{
  const typeNoRecord = run(`ATI_BODY_TYPES.map(t=>t.id).find(id=>!custLoadMethodsHasRecord(id))`);
  assert.ok(typeNoRecord, 'в ATI есть тип без записи');
  const v = veh(typeNoRecord);
  const o = { vehicleTypeIds: [typeNoRecord], loadingMethods: ['side'] };
  assert.equal(sb.vehicleLoadMethodsKnown(v), false);
  assert.equal(fits(v, o), true, 'неизвестные способы не исключают');
  assert.match(sb.vehicleLoadMethodsNote(v, o), /уточните у перевозчика/);
  // заданные руками способы — строго
  const strict = veh(typeNoRecord, { loadMethods: ['rear'] });
  assert.equal(fits(strict, o), false);
  assert.equal(sb.vehicleLoadMethodsNote(strict, o), '');
  // без указанных в заявке способов пометки нет
  assert.equal(sb.vehicleLoadMethodsNote(v, { vehicleTypeIds: [typeNoRecord] }), '');
}
// 5) пустой выбор в заявке — без ограничений
for (const o of [{ vehicleTypeIds: ['tent'] }, { vehicleTypeIds: ['tent'], loadingMethods: [], unloadingMethods: [] }]) {
  assert.equal(fits(veh('van'), o), true);
  assert.equal(fits(veh('tent', { loadMethods: ['rear'] }), o), true);
}
// 6) перегруз и способ — обе причины в одном списке
{
  const van = veh('van', { payloadTons: 3.3 });
  const why = Array.from(sb.vehicleMismatchReasons(van, { vehicleTypeIds: ['tent'], loadingMethods: ['side'], reqPayloadTons: 5 }));
  assert.ok(why.some((x) => x.startsWith('перегруз: груз 5 т, грузоподъёмность 3,3 т')), why.join(' | '));
  assert.ok(why.includes('только задняя погрузка'));
  assert.equal(why.length, 2);
  // тип кузова — тоже причина в том же списке
  assert.ok(Array.from(sb.vehicleMismatchReasons(veh('dump'), { vehicleTypeIds: ['reefer'] })).includes('тип кузова не подходит'));
}
// 7) для каждого типа: список способов у заказчика = умолчание машины этого типа
{
  const ids = run(`ATI_BODY_TYPES.map(t=>t.id).concat(BODY_TYPES.map(t=>t.id))`);
  assert.ok(ids.length >= 61);
  for (const id of ids) {
    const customerList = Array.from(run(`custLoadMethodsForVehicleTypes([${JSON.stringify(id)}])`)).sort();
    const customerUnload = Array.from(run(`custUnloadMethodsForVehicleTypes([${JSON.stringify(id)}])`)).sort();
    const chatList = Array.from(sb.customerChatLoadMethodOptions(id), (x) => x.id).sort();
    const machineDefault = Array.from(sb.vehicleLoadMethods({ bodyTypeId: id })).sort();
    assert.deepEqual(customerList, machineDefault, `${id}: список заказчика (portal) = умолчанию машины`);
    assert.deepEqual(customerUnload, machineDefault, `${id}: выгрузка = умолчанию машины`);
    assert.deepEqual(chatList, machineDefault, `${id}: список в чате заказчика = умолчанию машины`);
  }
  assert.match(read('cabinets/customer/blocks/portal/customer-portal-part06-methods.js') + read('cabinets/customer/blocks/portal/customer-portal-part06-checklist.js'), /custLoadMethodsForVehicleTypes\(types\)/, 'форма заказчика берёт список из той же таблицы');
}
// 8) справочник Аси: способы колонки loadingMethods входят в умолчание типа; «Газели-тенты» больше не van
{
  const rows = readFileSync(path.join(root, '../docs/СПРАВОЧНИК_КУЗОВОВ_2026-10-05.csv'), 'utf8').trim().split('\n').map((l) => l.split(';'));
  const h = rows[0];
  const ib = h.indexOf('bodyTypeId'); const il = h.indexOf('loadingMethods'); const iu = h.indexOf('unloadingMethods');
  assert.ok(ib > 0 && il > 0);
  for (const r of rows.slice(1)) {
    const id = r[ib];
    const def = Array.from(sb.vehicleLoadMethods({ bodyTypeId: id }));
    [r[il], r[iu]].forEach((cell) => (cell || '').split(',').filter(Boolean).forEach((m) => {
      assert.ok(def.includes(m), `${r[1]}: «${m}» из справочника есть в умолчании типа ${id}`);
    }));
    if (id === 'van') assert.ok(!(r[il] || '').includes('side'), `${r[1]}: фургон — только сзади`);
  }
  assert.deepEqual(Array.from(sb.vehicleLoadMethods({ bodyTypeId: 'dump' })).includes('side'), true, 'самосвал: боковая');
}
// 9) нормализация машины: допустимые id, без дублей
{
  const v = sb.normalizeFleetVehicle({ plate: 'А111АА77', loadMethods: ['rear', 'rear', 'nonsense', ' side '] });
  assert.deepEqual(Array.from(v.loadMethods), ['rear', 'side']);
  assert.deepEqual(Array.from(sb.normalizeFleetVehicle({ plate: 'А111АА77' }).loadMethods), []);
}
// 10) карточка: набор равен умолчанию типа → [] (следует за типом), иначе явный список
{
  const mkHost = (ticked) => ({ querySelectorAll: () => ticked.map((id) => ({ checked: true, dataset: { loadMethod: id } })) });
  sb.document = { getElementById: (id) => (id === 'vc-load-methods' ? sb.__host : null) };
  sb.__host = mkHost(run(`custLoadMethodsForBodyType('van')`));
  assert.deepEqual(Array.from(sb.vehicleLoadMethodsRead('vc', 'van')), [], 'умолчание не записывается в машину');
  sb.__host = mkHost(['rear']);
  assert.deepEqual(Array.from(sb.vehicleLoadMethodsRead('vc', 'tent')), ['rear'], 'изменённый набор запоминается');
  const src = read('cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-card.js');
  assert.match(src, /vehicleLoadMethodsFieldsHtml\('vc', v\)/);
  assert.match(src, /vehicleLoadMethodsRead\('vc', v\.bodyTypeId\)/);
  assert.match(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part08.js'), /vehicleLoadMethodsRead\('od-veh', bodyTypeId\)/);
}
// 11) заказчик: псевдозаявка подбора и список машин получают способы
assert.match(read('cabinets/customer/blocks/portal/customer-portal-part09.js'), /loadingMethods:reqs\.loadingMethods/);
assert.match(read('cabinets/customer/blocks/portal/customer-portal-part09.js'), /loadingMethods:customerSelectedLoadMethods\(\)/);
console.log('vehicle-load-methods.test.mjs passed');
process.exit(0);
