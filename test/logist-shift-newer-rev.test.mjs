import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// БАГИ №143: логист берёт смену с сервера по версии строки (_entityRev), даже если серверная эпоха не выше локальной
vm.runInContext(`DRIVER=null;`, sb);
sb.state.shifts = [{ id: 's1', driverId: 'd1', _entityRev: 2, vehiclePlate: null, orders: [{ id: 'o1' }], messages: [{ t: 'a' }] }];
const remote = { shifts: [
  { id: 's1', driverId: 'd1', _entityRev: 3, vehiclePlate: 'QA7140BOR77', odometer: 100, completedAt: 'x', orders: [], messages: [] },
  { id: 's2', driverId: 'd2', _entityRev: 1, vehiclePlate: null },
] };
assert.equal(sb.mergeRemoteShiftsNewerRev(remote), true);
const s1 = sb.state.shifts.find((s) => s.id === 's1');
assert.equal(s1.vehiclePlate, 'QA7140BOR77', 'машина с сервера');
assert.equal(s1._entityRev, 3);
assert.equal(s1.orders.length, 1, 'заказы смены не потеряны');
assert.ok(sb.state.shifts.find((s) => s.id === 's2'), 'новая смена с сервера добавлена');
// старая версия с сервера не перетирает
assert.equal(sb.mergeRemoteShiftsNewerRev({ shifts: [{ id: 's1', _entityRev: 2, vehiclePlate: null }] }), false);
assert.equal(s1.vehiclePlate, 'QA7140BOR77');
// у водителя — не применяется (у него свои несохранённые правки)
vm.runInContext(`DRIVER='Иванов';`, sb);
assert.equal(sb.mergeRemoteShiftsNewerRev({ shifts: [{ id: 's1', _entityRev: 9, vehiclePlate: 'X' }] }), false);
console.log('logist-shift-newer-rev.test.mjs passed');
process.exit(0);
