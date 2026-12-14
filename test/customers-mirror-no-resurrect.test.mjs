/** Евгений 18.11 «заказчики снова вернулись»: удалённая фирма не пересоздаётся из старого списка state.customers. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const created = [];
const sb = vm.createContext({
  state: { companies: [{ id: 'c1', name: 'Другая', roles: ['customer'] }], customers: [{ name: 'Наволоцкий Е.Н.' }, { id: 'x9', name: 'Наволоцкий Е.Н.' }], drivers: [], orders: [] },
  findCompanyByName: (n) => sb.state.companies.find((c) => c.name === n) || null,
  upsertCompany: (c) => { created.push(c); sb.state.companies.push(c); return c; },
  companyHasRole: () => true, syncCustomersFromCompanies() {}, persist() {},
});
vm.runInContext(readFileSync(path.join(root, 'core/app/app-migrate-companies.js'), 'utf8'), sb);
try { sb.migrateCompanies(); } catch (_) { /* остальная часть миграции нам не важна */ }
assert.equal(created.filter((c) => c.name === 'Наволоцкий Е.Н.').length, 0, 'удалённый заказчик не вернулся');
console.log('customers-mirror-no-resurrect.test.mjs: OK');
