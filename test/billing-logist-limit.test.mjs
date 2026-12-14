/** Решение 18.11: лимит тарифа — только логисты; руководитель, механик, медик, бухгалтер, суперадмин — не считаются. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'core/billing/billing-billing-root.js'), 'utf8');
const fn = src.slice(src.indexOf('function billingUsageForSpace'), src.indexOf('function resolveBillingStatus'));
const sb = vm.createContext({
  state: {
    drivers: [{ spaceId: 'sp1' }],
    vehicles: [{ spaceId: 'sp1' }, { spaceId: 'sp1' }],
    admins: [
      { id: 'head', spaceId: 'sp1' },
      { id: 'l1', spaceId: 'sp1', staffRole: 'logist' },
      { id: 'l2', spaceId: 'sp1' },
      { id: 'm', spaceId: 'sp1', staffRole: 'mechanic' },
      { id: 'md', spaceId: 'sp1', staffRole: 'medical' },
      { id: 'acc', spaceId: 'sp1', staffRole: 'accountant' },
      { id: 'sup', spaceId: 'sp1', isSuper: true },
      { id: 'other', spaceId: 'sp2' },
    ],
  },
  findSpaceById: (id) => (id === 'sp1' ? { id: 'sp1', adminId: 'head' } : null),
});
vm.runInContext(fn, sb);
const u = sb.billingUsageForSpace('sp1');
assert.equal(u.admins, 2, 'логисты: l1 и l2 (без роли = логист)');
assert.equal(u.logists, 2);
assert.equal(u.staffTotal, 6, 'всего сотрудников кабинета без суперадмина');
assert.equal(u.drivers, 1); assert.equal(u.vehicles, 2);
console.log('billing-logist-limit.test.mjs passed');
