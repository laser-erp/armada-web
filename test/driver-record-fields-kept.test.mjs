/** №171: migrateCompanies (вызывается при каждой синхронизации) не должна терять поля записи водителя вне белого списка. */
import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const { sandbox: sb } = loadAdminBootScripts('app.js');
sb.state.drivers = [{
  id: 'd1', name: 'Корнилов А. В.', phone: '+7 900 000-12-34', accountKind: 'owner_driver', spaceId: 'sp1', companyId: 'co1',
  snils: '112-233-445 95', licenseNo: '77 00 123456', licenseIssuedAt: '2020-05-17', licenseValidUntil: '2030-05-17', medicalCertValidUntil: '2027-01-01',
}];
sb.migrateCompanies();
const d = sb.state.drivers.find((x) => x.id === 'd1');
assert.equal(d.accountKind, 'owner_driver', 'accountKind не потерян — иначе вход частника: phone_not_found');
assert.equal(d.snils, '112-233-445 95');
assert.equal(d.licenseValidUntil, '2030-05-17');
assert.equal(d.medicalCertValidUntil, '2027-01-01');
assert.equal(d.licenseNo, '77 00 123456');
assert.equal(d.spaceId, 'sp1');
// повторная синхронизация ничего не ломает
sb.migrateCompanies();
assert.equal(sb.state.drivers.find((x) => x.id === 'd1').accountKind, 'owner_driver');
console.log('driver-record-fields-kept.test.mjs passed');
process.exit(0);
