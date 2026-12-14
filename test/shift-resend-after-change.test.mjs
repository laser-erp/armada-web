import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// БАГИ №144: машину выбрали, пока летело сохранение смены — после ответа смена отправляется ещё раз
vm.runInContext(`DRIVER='Иванов'; ensureArmadaApiToken=async()=>({}); armadaApiTokenRole=()=>'driver'; armadaDriverMustNotPatchState=()=>true;`, sb);
sb.state.shift = { id: 's1', spaceId: 'sp', driverId: 'd1', medStatus: 'admitted', _entityRev: 3 };
sb.state.shifts = [{ ...sb.state.shift }];
const sent = [];
sb.patchShiftPayload = async (sh) => {
  sent.push(sh.vehiclePlate || null);
  if (sent.length === 1) sb.state.shift.vehiclePlate = 'QA7140BOR77'; // водитель выбрал машину, пока летит PATCH
  return { res: { ok: true, status: 200 }, data: { rev: 3 + sent.length, shift: { id: 's1', vehiclePlate: sent.length === 1 ? null : sh.vehiclePlate } } };
};
await sb.persistDriverShiftImmediate();
await new Promise((r) => setTimeout(r, 50));
await vm.runInContext('driverShiftPushChain', sb);
assert.equal(sent.length, 2, 'повторная отправка после изменения');
assert.equal(sent[1], 'QA7140BOR77', 'во второй — машина');
// без изменений — второй отправки нет
sent.length = 0;
sb.patchShiftPayload = async (sh) => { sent.push(sh.vehiclePlate); return { res: { ok: true, status: 200 }, data: { rev: 9, shift: { id: 's1', vehiclePlate: sh.vehiclePlate } } }; };
await sb.persistDriverShiftImmediate();
await new Promise((r) => setTimeout(r, 50));
assert.equal(sent.length, 1, 'без изменений — одна отправка');
console.log('shift-resend-after-change.test.mjs passed');
process.exit(0);
