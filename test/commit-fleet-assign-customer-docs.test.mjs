/**
 * commitOwnFleetAssignment: заказчику подтверждение и при первом назначении, не только при swap.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const adminSrc = srcWithModules('admin.js');
const fnMatch = adminSrc.match(/function commitOwnFleetAssignment\([\s\S]*?\n\}/);
assert.ok(fnMatch, 'commitOwnFleetAssignment');

let publishCalls = 0;
const order = {
  id: 'ord1',
  driverName: 'Иванов',
  vehiclePlate: 'А111АА77',
};
const ctx = {
  order,
  publishCustomerDriverDocsConfirm: (o) => {
    publishCalls += 1;
    assert.equal(o.id, 'ord1');
    return true;
  },
  ensureEtrnForOrder: () => {},
  orderTransportDocUsesEtrn: () => false,
  upsertOrder: () => {},
  persistOrderAssignmentImmediate: () => Promise.resolve({ ok: true }),
  persist: () => {},
};
vm.createContext(ctx);
vm.runInContext(`${fnMatch[0]}\n`, ctx);

publishCalls = 0;
ctx.commitOwnFleetAssignment(order, { reassign: false });
assert.equal(publishCalls, 1, 'первое назначение публикует customerDriverDocsConfirm');

publishCalls = 0;
ctx.commitOwnFleetAssignment(order, { reassign: true });
assert.equal(publishCalls, 1, 'swap тоже публикует');

console.log('commit-fleet-assign-customer-docs.test.mjs OK');
