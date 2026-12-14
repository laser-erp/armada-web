/** Гонка закрытия смены (S5-STAFF 12:57): пока летит более раннее сохранение, ответ сервера (без endedAt) подменял state.shift,
 *  и закрытие уходило на сервер без endedAt при ответе ok. Проверяем результат «на сервере», не только в state. */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

async function scenario(useOptsShift) {
  const { sandbox: sb } = loadAdminBootScripts('app.js');
  const server = { rev: 10, shift: null };
  const shift0 = { id: 'sh-r', spaceId: 'sp', driverName: 'В', vehiclePlate: 'А111АА77', odometer: 100, endedAt: null, parkingOdometer: null, _entityRev: 10 };
  sb.state.shift = shift0;
  sb.state.shifts = [structuredClone(shift0)];
  sb.state.orders = [];
  sb.ensureArmadaApiToken = async () => {};
  sb.armadaApiTokenRole = () => 'driver';
  sb.armadaDriverMustNotPatchState = () => true;
  sb.stampShiftOwner = () => {};
  sb.persistLocalOnly = () => {};
  sb.patchShiftPayload = async (shift, rev) => {
    const sentCopy = JSON.parse(JSON.stringify(shift)); // что реально ушло в запросе — снимок в момент отправки
    await new Promise((r) => setTimeout(r, 30));
    if (rev !== server.rev) return { res: { ok: false, status: 409 }, data: { error: 'rev_conflict', rev: server.rev } };
    server.rev += 1;
    server.shift = sentCopy; // «сохранённое на сервере» = то, что отправлено
    return { res: { ok: true, status: 200 }, data: { rev: server.rev, shift: { ...server.shift, _entityRev: server.rev } } };
  };
  vm.runInContext('syncPushInFlight=null', sb);
  // 1) раннее сохранение (смена ещё не закрыта) — в полёте
  const early = sb.persistDriverShiftImmediate({});
  await new Promise((r) => setTimeout(r, 5));
  // 2) водитель закрывает смену, пока early летит
  const closing = sb.state.shift;
  closing.parkingOdometer = 278700;
  closing.lastOdometerPoint = 278700;
  closing.endedAt = '2026-11-02T10:00:00.000Z';
  const closeRes = await sb.persistDriverShiftImmediate(useOptsShift ? { shift: closing } : {});
  await early;
  assert.equal(closeRes.ok, true);
  assert.ok(server.shift && server.shift.endedAt, `на сервере смена закрыта (opts.shift=${useOptsShift})`);
  assert.equal(server.shift.parkingOdometer, 278700, 'одометр стоянки дошёл до сервера');
  assert.equal(closeRes.serverEndedAt, server.shift.endedAt, 'ответ содержит endedAt');
  assert.ok(sb.state.shift.endedAt, 'в state закрытие не стёрто');
  assert.ok(sb.state.shifts[0].endedAt, 'в state.shifts закрытие не стёрто');
}
await scenario(true);
await scenario(false);

// ответ сервера без закрытия: не стирает локальное закрытие (keepLocal)
{
  const { sandbox: sb } = loadAdminBootScripts('app.js');
  sb.persistLocalOnly = () => {};
  sb.state.shift = { id: 's9', vehiclePlate: 'А1', endedAt: '2026-11-02T10:00:00.000Z', parkingOdometer: 5, _entityRev: 1 };
  sb.state.shifts = [{ ...sb.state.shift }];
  await sb.applyShiftApiResponse({ rev: 2, shift: { id: 's9', vehiclePlate: 'А1', endedAt: null, parkingOdometer: null } });
  assert.equal(sb.state.shift.endedAt, '2026-11-02T10:00:00.000Z');
  assert.equal(sb.state.shift.parkingOdometer, 5);
  assert.equal(sb.state.shifts[0].endedAt, '2026-11-02T10:00:00.000Z');
}
console.log('driver-close-shift-race.test.mjs passed');
process.exit(0);
