/**
 * Пустой одометр при закрытии смены — ошибка, endedAt не ставится.
 */
import assert from 'node:assert/strict';
import { loadF0Sandbox, seedF0World, completeEto } from './f0-eto-harness.mjs';

const sb = loadF0Sandbox();
sb.driverFlushPersistAndPushServer = async () => ({ ok: true });
seedF0World(sb);
await completeEto(sb, { odo: 100000, fuel: 50 });
sb.state.orderStep = 'closeShiftParking';
sb.state.error = '';
await sb.acceptCloseShiftParking('');
assert.match(sb.state.error, /одomet|одометр|Введите/i);
assert.equal(sb.state.shift.endedAt, null);

console.log('driver-close-shift-empty-odo.test.mjs OK');
