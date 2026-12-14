// БАГИ №183 (клиент): отказ сервера «машина уже в открытой смене» — текст один раз, новая смена снимается, повторов нет.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(path.join(WP, 'core/sync/shift-vehicle-busy.js'), 'utf8');

function sandbox(shift) {
  const sb = { state: { shift }, alerts: [], aborted: 0, saved: 0, rendered: 0, queue: [] };
  sb.alert = (m) => sb.alerts.push(m);
  sb.setTimeout = (fn) => sb.queue.push(fn);
  sb.persistLocalOnly = () => sb.saved++;
  sb.abortQueuedStatePush = () => sb.aborted++;
  sb.renderDriverHome = () => sb.rendered++;
  vm.createContext(sb);
  vm.runInContext(SRC, sb);
  return sb;
}

test('№183: новая смена снимается, текст сервера показан один раз, повторы остановлены', () => {
  const shift = { id: 's2', vehiclePlate: 'М277НО198' };
  const sb = sandbox(shift);
  const data = { error: 'vehicle_in_open_shift', message: 'Машина М277НО198 уже в открытой смене (водитель Иванов).' };
  const r1 = sb.driverShiftVehicleBusy(shift, data);
  const r2 = sb.driverShiftVehicleBusy(shift, data);
  sb.queue.splice(0).forEach((f) => f());
  assert.equal(r1.ok, false); assert.equal(r1.err, 'vehicle_in_open_shift'); assert.equal(r2.rejected, true);
  assert.equal(sb.state.shift, null);
  assert.deepEqual(sb.alerts, [data.message]);
  assert.equal(sb.aborted, 2);
  assert.equal(sb.rendered, 1);
});

test('№183: смена уже на сервере (есть версия) — не снимаем, только текст', () => {
  const shift = { id: 's3', vehiclePlate: 'А111АА77', _entityRev: 4 };
  const sb = sandbox(shift);
  sb.driverShiftVehicleBusy(shift, { message: 'занята' });
  sb.queue.splice(0).forEach((f) => f());
  assert.equal(sb.state.shift, shift);
  assert.deepEqual(sb.alerts, ['занята']);
});

test('№183: отправка смены водителя зовёт обработчик на 409 vehicle_in_open_shift', () => {
  const ent = movedFullSource('core/sync/sync-entity.js');
  assert.match(ent, /res\.status===409&&data&&data\.error==='vehicle_in_open_shift'&&typeof driverShiftVehicleBusy==='function'/);
  assert.match(readFileSync(path.join(WP, 'boot-loader.js'), 'utf8'), /\['core\/sync\/sync-entity\.js', SYNC_ENTITY_PARTS\]/);
});
