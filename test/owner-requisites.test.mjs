/** №169 (З39): реквизиты ИП, банк, машина, ВУ и СНИЛС водителя — форматы, сохранение, путевой лист. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');
const { sandbox: sb } = loadAdminBootScripts('app.js');
const run = (rel) => vm.runInContext(read(rel), sb, { filename: rel });
['requisites-validate.js', 'cabinets/owner-driver/blocks/owner-driver-cabinet-part06-requisites.js'].forEach(run); // waybill-fill/doc уже в списке /a

// --- допустимые значения (считаем контрольные цифры по тем же правилам)
const ogrnip = (b14) => b14 + String(Number(BigInt(b14) % 13n) % 10);
const innIp = (b10) => {
  const d = b10.split('').map(Number);
  const c1 = ([7, 2, 4, 10, 3, 5, 9, 4, 6, 8].reduce((s, w, i) => s + w * d[i], 0) % 11) % 10;
  d.push(c1);
  const c2 = ([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8].reduce((s, w, i) => s + w * d[i], 0) % 11) % 10;
  return b10 + c1 + c2;
};
const snils = (b9) => { const d = b9.split('').map(Number); let s = d.reduce((a, x, i) => a + x * (9 - i), 0); if (s > 101) s %= 101; if (s === 100 || s === 101) s = 0; return b9 + String(s).padStart(2, '0'); };
const account = (bik, b19) => { for (let k = 0; k < 10; k++) { const a = b19 + k; if (sb.reqCheckingAccountOk(bik, a)) return a; } throw new Error('no account'); };
const BIK = '044525225';
const good = {
  director: 'Петров Пётр Петрович', inn: innIp('7812345678'), ogrn: ogrnip('30450011600015'), address: 'г. СПб, ул. Т., 1', postalAddress: 'а/я 5',
  phone: '+7 900 000-00-01', email: 'ip@example.ru', bankName: 'ПАО Банк', bik: BIK, account: account(BIK, '4080281040000000000'), corr: '',
  licenseNo: '77 00 123456', licenseIssuedAt: '2020-05-17', snils: snils('112233445'),
};

// 1. форматы
assert.equal(sb.reqValidateOwnerRequisites(good, '2026-11-03').ok, true, JSON.stringify(sb.reqValidateOwnerRequisites(good, '2026-11-03').errors));
const bad = (patch) => sb.reqValidateOwnerRequisites({ ...good, ...patch }, '2026-11-03').errors;
assert.ok(bad({ inn: '781234567891' }).inn, 'ИНН: контрольные цифры');
assert.ok(bad({ inn: '7812345678' }).inn, 'ИНН ИП — 12 цифр');
assert.ok(bad({ ogrn: good.ogrn.slice(0, 14) + String((Number(good.ogrn[14]) + 1) % 10) }).ogrn, 'ОГРНИП: контрольная цифра');
assert.ok(bad({ ogrn: '123' }).ogrn, 'ОГРНИП 15 цифр');
assert.ok(bad({ snils: good.snils.replace(/.$/, (c) => String((Number(c) + 1) % 10)) }).snils, 'СНИЛС: контрольное число');
assert.ok(bad({ bik: '123456789' }).bik, 'БИК с 04');
assert.ok(bad({ account: '40802810400000000000' }).account, 'р/с не сходится с БИК');
assert.ok(bad({ corr: '30101810400000000000' }).corr, 'к/с не сходится');
assert.ok(bad({ email: 'не-почта' }).email, 'e-mail');
assert.ok(bad({ licenseIssuedAt: '2030-01-01' }).licenseIssuedAt, 'дата ВУ не в будущем');
assert.equal(sb.reqValidateOwnerRequisites({}, '2026-11-03').ok, true, 'пустая форма допустима');

// 2. сохранение: фирма (companies) + запись водителя
sb.state.spaces = [{ id: 'sp1', cabinetKind: 'owner_driver' }];
sb.state.companies = [{ id: 'co1', name: 'ИП Петров', roles: ['own'], spaceId: 'sp1' }];
sb.state.drivers = [{ id: 'd1', name: 'Петров П. П.', phone: '+79000000001', spaceId: 'sp1', companyId: 'co1', accountKind: 'owner_driver' }];
Object.assign(sb, {
  ownerDriverOwnCompany: () => sb.state.companies.find((c) => c.id === 'co1'),
  ownerDriverSpaceId: () => 'sp1',
  ownerDriverSessionRecord: () => sb.state.drivers[0],
  persist() { sb.__persisted = (sb.__persisted || 0) + 1; },
  bumpDataEpoch() {},
});
const res = sb.ownerDriverRequisitesSave(good);
assert.equal(res.ok, true, JSON.stringify(res));
const co = sb.state.companies.find((c) => c.id === 'co1');
assert.equal(co.director, good.director); assert.equal(co.ogrn, good.ogrn); assert.equal(co.inn, good.inn);
assert.equal(co.address, good.address); assert.equal(co.postalAddress, 'а/я 5'); assert.equal(co.docEmail, 'ip@example.ru'); assert.equal(co.phone, '+7 900 000-00-01');
assert.equal(co.bank.bankBik, BIK); assert.equal(co.bank.bankAccount, good.account); assert.equal(co.bank.bankName, 'ПАО Банк');
const drv = sb.state.drivers[0];
assert.equal(drv.licenseNo, '77 00 123456'); assert.equal(drv.licenseIssuedAt, '2020-05-17'); assert.equal(drv.snils, sb.reqSnilsFormat(good.snils));
assert.equal(sb.__persisted, 1);
// повторный upsert другим кодом (без этих полей) их не затирает
sb.upsertCompany({ id: 'co1', name: 'ИП Петров', roles: ['own'], spaceId: 'sp1', kpp: '' });
const co2 = sb.state.companies.find((c) => c.id === 'co1');
assert.equal(co2.director, good.director); assert.equal(co2.phone, '+7 900 000-00-01'); assert.equal(co2.bank.bankBik, BIK);
// неверное не сохраняется
const before = JSON.stringify(sb.state.companies);
assert.equal(sb.ownerDriverRequisitesSave({ ...good, inn: '1' }).ok, false);
assert.equal(JSON.stringify(sb.state.companies), before);

// 2б. машина: поля формы читаются и не теряются нормализацией
run('cabinets/owner-driver/blocks/owner-driver-cabinet-part07-vehicle.js');
const els = { 'od-veh-model': 'ГАЗель NEXT', 'od-veh-vin': 'x96a21r2dn0000001', 'od-veh-sts-series': '77АА', 'od-veh-sts-number': '123456', 'od-veh-osago': '2027-01-31' };
sb.document.getElementById = (id) => (id in els ? { value: els[id] } : null); // $ в приложении — обёртка над document.getElementById
const idf = sb.ownerDriverVehicleIdFieldsRead();
assert.equal(idf.makeModel, 'ГАЗель NEXT'); assert.equal(idf.vin, 'X96A21R2DN0000001'); assert.equal(idf.stsSeries, '77АА'); assert.equal(idf.stsNumber, '123456'); assert.equal(idf.osagoValidUntil, '2027-01-31');
const nv = sb.normalizeFleetVehicle({ plate: 'В412КМ178', ...idf });
assert.equal(nv.makeModel, 'ГАЗель NEXT'); assert.equal(nv.vin, 'X96A21R2DN0000001'); assert.equal(nv.stsSeries, '77АА'); assert.equal(nv.osagoValidUntil, '2027-01-31');
assert.match(sb.ownerDriverVehicleSpecsFormHtml(nv, 0), /od-veh-vin[^>]*value="X96A21R2DN0000001"/);

// 3. путевой лист у водителя/частника (нет currentAdmin): фирма берётся по space, СНИЛС печатается
Object.assign(sb, {
  shiftLineAdmitted: () => true, esc: (x) => String(x == null ? '' : x), dateTime: (x) => String(x),
  printWindowToolbarHtml: () => '', findDriverRecord: () => sb.state.drivers[0], bodyTypeLabel: () => '',
});
const shift = { id: 's1', spaceId: 'sp1', ownCompanyId: 'co1', driverName: 'Петров П. П.', vehiclePlate: 'В412КМ178', startedAt: '2026-11-03T05:00:00.000Z', lineAdmission: { admittedAt: '2026-11-03T05:10:00.000Z' }, orders: [] };
const wb = sb.ensureWaybillForShift(shift);
assert.equal(wb.issuer.inn, good.inn); assert.equal(wb.issuer.ogrn, good.ogrn); assert.equal(wb.issuer.address, good.address); assert.equal(wb.issuer.phone, '+7 900 000-00-01');
const html = sb.buildWaybillHtml(shift);
assert.match(html, /ОГРНИП</); assert.match(html, /Адрес регистрации по месту жительства<\/th><td>г\. СПб/); assert.match(html, /СНИЛС<\/th><td>112-233-445 /); assert.match(html, /77 00 123456, выдано 17\.05\.2020/);
console.log('owner-requisites.test.mjs passed');
process.exit(0);
