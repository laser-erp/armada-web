// БАГИ №187: вход логиста/заказчика из другой вкладки подменил вход водителя — закрытие смены не уходит молча:
// driverFlushPersistAndPushServer возвращает понятную ошибку и НЕ шлёт общую отправку (PATCH /state) чужим входом.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(path.join(WP, 'cabinets/driver-employee/blocks/driver-cabinet-part12-eto-fuel.js'), 'utf8');

function sandbox(role) {
  const sb = { API_BASE: 'https://api', calls: [], console: { warn() {}, log() {} } };
  sb.persistLocalOnly = () => sb.calls.push('local');
  sb.armadaApiTokenRole = () => role;
  sb.persistDriverShiftImmediate = async () => { sb.calls.push('shift'); return { ok: true, rev: 2, serverEndedAt: '2026-11-09T20:00:00Z' }; };
  sb.pushServerStateQueued = async () => { sb.calls.push('state'); };
  sb.applySyncPushSuccess = () => {};
  sb.applySyncPushFailure = () => {};
  sb.clearTimeout = () => {};
  vm.createContext(sb);
  vm.runInContext(SRC, sb);
  return sb;
}

test('вход логиста в другой вкладке: ошибка водителю, общая отправка не идёт', async () => {
  for (const role of ['admin', 'customer']) {
    const sb = sandbox(role);
    const r = await sb.driverFlushPersistAndPushServer('t', { shift: { id: 's1' } });
    assert.equal(r.ok, false);
    assert.match(r.message, /войдите снова как водитель/);
    assert.deepEqual(sb.calls, ['local'], `${role}: ни смены, ни PATCH /state`);
  }
});

test('водитель: смена уходит как раньше', async () => {
  const sb = sandbox('driver');
  const r = await sb.driverFlushPersistAndPushServer('t', { shift: { id: 's1' } });
  assert.equal(r.ok, true);
  assert.deepEqual(sb.calls, ['local', 'shift']);
});
