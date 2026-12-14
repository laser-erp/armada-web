/** З35: путевой лист по приказу № 390 — ВУ, модель/тип/прицеп, вид перевозки и сообщения, выпуск без механика, ИП, issuer один раз. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { movedFullSource } from './app-core-parts.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => movedFullSource(rel); // фаза 7.4: для разделённых файлов — части + остаток

function world() {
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
  sb.state.vehicles = [{ id: 'v1', plate: 'В412КМ178', spaceId: 'sp1', makeModel: 'ГАЗель NEXT', bodyTypeId: 'tent', hasTrailer: true, trailerPlate: 'АА1234 78' }];
  vm.runInContext(read('waybill-fill.js'), sb);
  vm.runInContext(read('waybill-doc.js'), sb);
  return sb;
}
const baseShift = () => ({
  id: 's1', spaceId: 'sp1', driverName: 'Иванов И. И.', vehiclePlate: 'в412км178',
  startedAt: '2026-11-03T05:00:00.000Z', lineAdmission: { admittedAt: '2026-11-03T05:10:00.000Z' },
  orders: [{ id: 'o1', tripMode: 'city' }, { id: 'o2', tripMode: 'intercity' }, { id: 'o3', tripMode: 'city', cancelledAt: 'x' }],
});

{ // 1. ВУ (licenseNo) и дата выдачи
  const sb = world(); const sh = baseShift();
  const wb = sb.ensureWaybillForShift(sh);
  assert.equal(wb.driver.license, '77 00 123456');
  assert.equal(wb.driver.licenseIssuedAt, '2020-05-17');
  assert.match(sb.buildWaybillHtml(sh), /77 00 123456, выдано 17\.05\.2020/);
}
{ // 2. модель/тип/прицеп по госномеру
  const sb = world(); const sh = baseShift();
  const wb = sb.ensureWaybillForShift(sh);
  assert.equal(wb.vehicle.model, 'ГАЗель NEXT');
  assert.equal(wb.vehicle.bodyType, 'Тент');
  assert.equal(wb.vehicle.hasTrailer, true);
  const html = sb.buildWaybillHtml(sh);
  assert.match(html, /Тент, ГАЗель NEXT/); assert.match(html, /рег\. номер АА1234 78/);
}
{ // 3. вид перевозки/сообщения по заказам смены, по-русски
  const sb = world(); const sh = baseShift();
  const html = (sb.ensureWaybillForShift(sh), sb.buildWaybillHtml(sh));
  assert.match(html, /коммерческая перевозка грузов по договору перевозки</); assert.match(html, /городское, междугородное</);
  assert.ok(!/cargo|intercity/.test(html), 'без английских значений на печати');
  const sh2 = baseShift(); sh2.orders = [{ id: 'o1', tripMode: 'city' }];
  assert.match(sb.buildWaybillHtml(sh2), />городское</);
}
{ // 4. выпуск на линию без механика — из допуска
  const sb = world(); const sh = baseShift();
  assert.equal(sb.ensureWaybillForShift(sh).lineReleasedAt, '2026-11-03T05:10:00.000Z');
}
{ // 5. ИП: ОГРНИП, адрес регистрации, телефон
  const sb = world();
  const line = sb.waybillIssuerReqLine({ name: 'ИП Корнилов', inn: '781234567890', ogrn: '316784700012345', address: 'СПб, ул. Т., 1', phone: '+7 900 000-00-01' });
  assert.match(line, /адрес регистрации: СПб/); assert.match(line, /ОГРНИП 316784700012345/); assert.match(line, /тел\. \+7 900/);
  const ul = sb.waybillIssuerReqLine({ name: 'ООО', inn: '7801234567', ogrn: '1027800000001', address: 'СПб', phone: '' });
  assert.match(ul, /ОГРН 1027800000001/); assert.ok(!/ОГРНИП|адрес регистрации/.test(ul));
}
{ // 6. issuer фиксируется: полный не пересобирается, неполный дособирается
  const sb = world(); const sh = baseShift();
  sh.waybill = { number: 'ПЛ-1', issuer: { name: 'ИП Корнилов', inn: '781234567890', address: 'А' } };
  assert.equal(sb.ensureWaybillForShift(sh).issuer.name, 'ИП Корнилов');
  assert.equal(sh.waybill.issuer.address, 'А');
}
console.log('waybill-390-fill.test.mjs passed');
process.exit(0);
