import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'catalog-duplicates.js'), 'utf8');
const ctx = { globalThis: {}, console };
vm.createContext(ctx);
vm.runInContext(src, ctx);
const dup = ctx.globalThis.armadaCatalogDuplicates;
assert.ok(dup, 'armadaCatalogDuplicates loaded');

const drivers = [
  { id: 'd1', companyId: 'co1', name: 'Иванов Иван', phone: '79001112233', licenseNo: '77 01 123456', birthDate: '01.02.1990' },
  { id: 'd2', companyId: 'co1', name: 'Иванов Петр', phone: '79004445566', licenseNo: '77 02 654321', birthDate: '03.04.1991' },
];

// (а) тот же ВУ — block
assert.equal(
  dup.assessDriver(drivers, { companyId: 'co1', name: 'Новый', licenseNo: '7701123456' }, { companyId: 'co1' }).level,
  'block'
);

// (в) только фамилия — none
assert.equal(
  dup.assessDriver(drivers, { companyId: 'co1', name: 'Иванов Сидор' }, { companyId: 'co1' }).level,
  'none'
);

// (б) тот же телефон — warn
assert.equal(
  dup.assessDriver(drivers, { companyId: 'co1', name: 'Другой', phone: '79001112233' }, { companyId: 'co1' }).level,
  'warn'
);

// (б) ФИО + дата рождения — warn
assert.equal(
  dup.assessDriver(
    drivers,
    { companyId: 'co1', name: 'Иванов Иван', birthDate: '01.02.1990' },
    { companyId: 'co1' }
  ).level,
  'warn'
);

const companies = [
  { id: 'c1', spaceId: 'sp1', name: 'ООО Ромашка', inn: '7701234567' },
  { id: 'c2', spaceId: 'sp1', name: 'ИП Петров', inn: '123456789012' },
];

assert.equal(
  dup.assessCustomer(companies, { spaceId: 'sp1', name: 'X', inn: '7701234567' }, { spaceId: 'sp1' }).level,
  'block'
);
assert.equal(
  dup.assessCustomer(companies, { spaceId: 'sp1', name: 'ООО Ромашка 2' }, { spaceId: 'sp1' }).level,
  'none'
);

const vehicles = [
  { id: 'v1', companyId: 'co1', plate: 'А123ВС750', vin: 'XTA219110Y0123456' },
];

assert.equal(
  dup.assessVehicle(vehicles, { companyId: 'co1', plate: 'а123вс 750' }, { companyId: 'co1' }).level,
  'block'
);
assert.equal(
  dup.assessVehicle(vehicles, { companyId: 'co1', vin: 'XTA219110Y0123456' }, { companyId: 'co1' }).level,
  'block'
);

console.log('catalog-duplicates.test.mjs: passed');
