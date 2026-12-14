/** Номер рейса за день считает программа (Евгений 23.11). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = vm.createContext({});
for (const f of ['core/order-trip-no/otn-trip-number.js', 'core/app/app-date-time.js']) vm.runInContext(readFileSync(path.join(root, f), 'utf8'), sb);
sb.orders = [
  { id: 'a', driverName: 'Петров', vehiclePlate: 'А111АА77', vehicleAt: '2026-11-24T07:00:00Z', createdAt: '2026-11-23T10:00:00Z' },
  { id: 'b', driverName: 'Петров', vehiclePlate: 'А111АА77', vehicleAt: '2026-11-24T12:00:00Z', createdAt: '2026-11-23T11:00:00Z' },
  { id: 'c', driverName: 'Сидоров', vehiclePlate: 'В222ВВ77', vehicleAt: '2026-11-24T08:00:00Z', createdAt: '2026-11-23T09:00:00Z' },
  { id: 'x', driverName: 'Петров', vehicleAt: '2026-11-24T09:00:00Z', createdAt: '2026-11-23T09:30:00Z', cancelledAt: '2026-11-23T09:40:00Z' },
];
const n = (js) => vm.runInContext(js, sb);
assert.equal(n("orderTripNumberOfDay(orders[0], orders)"), 1, 'первый рейс Петрова');
assert.equal(n("orderTripNumberOfDay(orders[1], orders)"), 2, 'второй рейс Петрова, отменённый не считается');
assert.equal(n("orderTripNumberOfDay(orders[2], orders)"), 1, 'у другого водителя свой счёт');
assert.equal(n("orderTripNumberOfDay({id:'new', vehiclePlate:'А 111 АА 77', vehicleAt:'2026-11-24T15:00:00Z', createdAt:'2026-11-23T12:00:00Z'}, orders)"), 3, 'по машине тоже');
assert.equal(n("orderTripNumberOfDay({id:'new', vehicleAt:'2026-11-24T15:00:00Z'}, orders)"), 1, 'водитель не назначен — 1');
assert.equal(n("orderTripNumberOfDay({id:'new', driverName:'Петров', vehicleAt:'2026-11-25T07:00:00Z', createdAt:'2026-11-23T12:00:00Z'}, orders)"), 1, 'другой день — снова 1');
assert.equal(n("orderDayLabel(2)"), 'рейс 2 за день');
assert.equal(n("orderDayLabel(1)"), '');
console.log('order-trip-number-2311: OK');
