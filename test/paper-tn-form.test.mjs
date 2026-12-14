/** Бумажная ТН по форме прил. № 4 (ПП 2200 ред. 2116): шапка, разделы 1–12 и 1а, данные заявки впечатаны (Евгений 16.11). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = vm.createContext({
  esc: (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;'),
  dateTime: (x) => 'DT(' + x + ')', dayOnly: (x) => (x ? String(x).slice(0, 10) : ''),
  formatPhone: (x) => x, orderDayLabelSuffix: () => '', routeText: () => 'СПб → Колпино',
  ensureRoutePoints: (o) => o.routePoints, orderTransportDeadlineLine: () => '',
  orderCargoWeightText: () => '1 500 кг', orderLicenseNo: () => '77 00 123456', orderDriverPhone: () => '+7 900 1',
  state: { vehicles: [{ plate: 'В412КМ178', companyId: 'co1', makeModel: 'ГАЗель NEXT', payloadTons: 1.5, trailerPlate: 'АА1234 78',
    ownership: { type: '3', doc: { kind: 'договор аренды', number: '12/2026', date: '2026-01-10', validTo: '2026-12-31' }, ownerName: 'Иванов Иван Иванович' } }] },
});
for (const f of ['core/fleet/vehicle-ownership.js', 'core/order-documents/odoc-paper-tn-form.js', 'core/order-documents/odoc-paper-tn-form-b.js']) {
  vm.runInContext(readFileSync(path.join(root, f), 'utf8'), sb, { filename: f });
}
const o = {
  sequentialNumber: 915, createdAt: '2026-11-15T09:00:00Z', vehicleAt: '2026-11-16T08:00:00Z', ownCompanyId: 'co1', vehiclePlate: 'В412КМ178',
  cargoKind: 'Стройматериалы', cargoPlaces: 4, arrivedAt: '2026-11-16T08:05:00Z', loadedDepartAt: '2026-11-16T09:00:00Z',
  endAt: '2026-11-16T11:00:00Z', closedAt: '2026-11-16T11:30:00Z', loadingOwnerInn: '7801000001',
  routePoints: [{ kind: 'loading', address: 'СПб, ул. Седова, 10' }, { kind: 'unloading', address: 'Колпино, ул. Ижорская, 5' }],
};
const html = sb.paperTnFormHtml(o, {
  shipper: { name: 'ООО Отправитель', inn: '7801000001' }, consignee: { name: 'ООО Получатель', inn: '7801000002' },
  customer: { name: 'ООО Отправитель' }, executor: { name: 'ООО Армада', inn: '7801000003', ogrn: '1027800000001' },
  driver: 'Иванов И. И.', plate: 'В412КМ178', paymentText: 'безнал, 5 дней',
});
for (const t of ['1. Грузоотправитель', '1а. Заказчик услуг', '2. Грузополучатель', '3. Груз', '4. Сопроводительные документы',
  '5. Указания грузоотправителя', '6. Перевозчик', '7. Транспортное средство', '8. Прием груза', '9. Переадресовка',
  '10. Выдача груза', '11. Отметки', '12. Стоимость перевозки груза', 'Заказ (заявка)', 'Экземпляр №', 'Тип владения']) {
  assert.ok(html.includes(t), 'нет: ' + t);
}
for (const t of ['ООО Отправитель, ИНН 7801000001', 'ООО Получатель', 'Колпино, ул. Ижорская, 5', 'ООО Армада, ИНН 7801000003, ОГРН 1027800000001',
  'Иванов И. И., ВУ 77 00 123456', 'ГАЗель NEXT, 1.5 т', 'В412КМ178, прицеп АА1234 78', 'ИНН 7801000001', 'DT(2026-11-16T08:05:00Z)',
  'DT(2026-11-16T11:30:00Z)', 'безнал, 5 дней', '>915<']) {
  assert.ok(html.includes(t), 'не впечатано: ' + t);
}
for (const t of ['ТС: 3 — аренда', 'договор аренды № 12/2026 от 10.01.2026 до 31.12.2026 собственник Иванов Иван Иванович']) assert.ok(html.includes(t), 'аренда не впечатана: ' + t);
const v0 = sb.state.vehicles[0];
assert.match(sb.vehicleOwnershipWarning(v0, '2027-01-05T10:00:00Z'), /договор аренды на машину истёк 31\.12\.2026/);
assert.equal(sb.vehicleOwnershipWarning(v0, '2026-11-17T10:00:00Z'), '');
assert.equal(JSON.stringify(sb.vehicleOwnershipMissing({ ownership: { type: '3', doc: {} } })), JSON.stringify(['№ договора (машина)', 'дата договора (машина)']));
assert.equal(JSON.stringify(sb.vehicleOwnershipMissing({ ownership: { type: '1' } })), JSON.stringify([]));
assert.match(sb.vehicleOwnershipTnLines({ ownership: { type: '3', doc: { kind: 'договор аренды', number: '№ 01/26' } } }).docLine, /^договор аренды № 01\/26$/);
assert.equal(sb.vehOwnOrgCompose('ООО', 'Ромашка'), 'ООО «Ромашка»'); assert.equal(sb.vehOwnOrgCompose('ИП', 'Иванов И. И.'), 'ИП Иванов И. И.');
assert.equal(sb.vehOwnOrgSplit({ ownerName: 'АО «Север»' }).form, 'АО'); assert.equal(sb.vehOwnOwnerKind({ ownerName: 'Стукалова Анна Николаевна' }), 'person');
assert.ok(!html.includes('Не юридический документ'), 'старая пометка «черновик» убрана');
console.log('paper-tn-form.test.mjs passed');
