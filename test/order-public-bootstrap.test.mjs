/** order.html перед отправкой подтягивает каталог перевозчика из публичного API (с 21.10 bec36418 — без sync-входа). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs';

const src = movedFullSource('order-public.js'); // 7.4 пачка 31: части + остаток
assert.match(src, /ensurePublicTransportCatalogFromApi\(params\)/, 'каталог из публичного API');
assert.match(src, /await ensureStoreForSubmit\(\)/, 'каталог — до отправки');
assert.doesNotMatch(src, /pin:\s*'sync'/, 'гостевая страница без sync-входа');
console.log('order-public-bootstrap.test.mjs OK');
