/** №268: previousOdometer уходит в PATCH /driver/orders (клиентский белый список). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'core/sync/sync-entity.js'), 'utf8');
const m = src.match(/DRIVER_TRIP_KEYS_CLIENT=\[([^\]]+)\]/);
assert.ok(m, 'DRIVER_TRIP_KEYS_CLIENT найден');
const keys = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
assert.ok(keys.includes('previousOdometer'), 'previousOdometer в клиентском списке');
assert.ok(keys.includes('departOdometer'));
assert.ok(keys.includes('closedAt'));
assert.ok(keys.includes('refuelOdometer'), 'refuelOdometer в клиентском списке (заправка при закрытии смены)');
