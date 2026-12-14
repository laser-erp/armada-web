import { movedFullSource } from './app-core-parts.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const dir = dirname(fileURLToPath(import.meta.url));
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/
const appSrc = srcWithModules('app.js');
const orderGuardSrc = movedFullSource('core/order/order-guards.js'); // фаза 7.4
const adminSrc = srcWithModules('admin.js') /* фаза 7.4: функции — в cabinets/ */;

function sliceFn(src, name, endMarker) {
  const start = src.indexOf(`function ${name}`);
  assert.ok(start >= 0, name);
  const end = src.indexOf(endMarker, start);
  return src.slice(start, end > start ? end : start + 4000);
}

const sandbox = { console, Date, Intl, state: { orders: [], shifts: [], dataEpoch: 0 } };
vm.createContext(sandbox);
vm.runInContext(
  sliceFn(orderGuardSrc, 'adminOrderPastPickup', 'function shouldBlockPhantomCloseMerge') +
    sliceFn(appSrc, 'adminOrderIsOverdue', 'function adminOverdueOrdersVisible') +
    sliceFn(appSrc, 'adminOverdueOrdersVisible', 'function adminOverdueOrdersCount') +
    sliceFn(appSrc, 'adminOverdueOrdersCount', '/** Перенос даты'),
  sandbox,
);

const { adminOrderIsOverdue } = sandbox;
const past = { id: '1', vehicleAt: '2026-10-19T08:00:00.000Z' };
const future = { id: '2', vehicleAt: '2026-10-25T08:00:00.000Z' };
const now = Date.parse('2026-10-21T12:00:00.000Z');
assert.equal(adminOrderIsOverdue(past, now), true);
assert.equal(adminOrderIsOverdue(future, now), false);

assert.match(adminSrc, /data-filter="overdue"/);
assert.match(adminSrc, /renderAdminOverdueBoard/);
assert.match(adminSrc, /updateAdminOverdueBadge/);

console.log('admin-overdue-list.test.mjs: ok');
