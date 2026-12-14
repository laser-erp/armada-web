/** БАГИ №240: order.status должен следовать этапу заявки, а не оставаться «new». */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = { console };
vm.createContext(sb);
vm.runInContext(readFileSync(path.join(WP, 'core/app/app-upsert-order.js'), 'utf8'), sb);

const sync = (o) => { sb.syncOrderStatusField(o); return o.status; };
assert.equal(sync({}), 'new', 'пустая заявка — new');
assert.equal(sync({ driverName: 'Иванов' }), 'assigned', 'назначен водитель — assigned');
assert.equal(sync({ vehiclePlate: 'А111АА 77' }), 'assigned', 'назначена машина — assigned');
assert.equal(sync({ driverName: 'Иванов', departOdometer: 100 }), 'in_progress', 'выехал — in_progress');
assert.equal(sync({ driverName: 'Иванов', startOdometer: 100 }), 'in_progress', 'на погрузке — in_progress');
assert.equal(sync({ driverName: 'Иванов', closedAt: '2026-12-14T10:00:00Z' }), 'closed', 'закрыт — closed');
assert.equal(sync({ driverName: 'Иванов', cancelledAt: '2026-12-14T10:00:00Z' }), 'cancelled', 'отменён — cancelled');
assert.equal(sync({ driverName: 'Иванов', executorType: 'partner' }), 'assigned', 'партнёр — assigned');

console.log('order-status-field-sync.test.mjs: passed');
