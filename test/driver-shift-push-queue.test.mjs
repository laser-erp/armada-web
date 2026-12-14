import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const { sandbox: sb } = loadAdminBootScripts('app.js');

// 27.10 22:30 (след shift-409): два одновременных сохранения смены водителя шли с одной версией и перебивали друг друга.
let serverRev = 38;
const sent = [];
sb.state.shift = { id: 'sh-q', spaceId: 'sp', driverName: 'В', _entityRev: 38 };
sb.state.shifts = [sb.state.shift];
sb.ensureArmadaApiToken = async () => {};
sb.armadaApiTokenRole = () => 'driver';
sb.armadaDriverMustNotPatchState = () => true;
sb.stampShiftOwner = () => {};
sb.patchShiftPayload = async (shift, rev) => {
  sent.push(rev);
  await new Promise((r) => setTimeout(r, 20));
  if (rev !== serverRev) return { res: { ok: false, status: 409 }, data: { error: 'rev_conflict', rev: serverRev } };
  serverRev += 1;
  return { res: { ok: true, status: 200 }, data: { rev: serverRev, shift: { ...shift, _entityRev: serverRev } } };
};
sb.applyShiftApiResponse = async (data) => { sb.state.shift._entityRev = data.rev; };
vm.runInContext('syncPushInFlight=null', sb);
const [a, b] = await Promise.all([sb.persistDriverShiftImmediate({}), sb.persistDriverShiftImmediate({})]);
assert.equal(a.ok, true);
assert.equal(b.ok, true);
assert.deepEqual(sent, [38, 39], 'второе сохранение — после первого и с новой версией, без 409');
console.log('driver-shift-push-queue.test.mjs passed');
process.exit(0);
