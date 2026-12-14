import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = srcWithModules('store.js');
assert.match(src, /function purgeCancelledOrders\(\)\s*\{[\s\S]*purgeDeadOrdersEverywhere/);
assert.match(src, /if\(typeof purgeCancelledOrders==='function'\) purgeCancelledOrders\(\)/);
console.log('store-purge-cancelled.test.mjs OK');
