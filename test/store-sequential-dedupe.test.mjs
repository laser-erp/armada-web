import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = srcWithModules('store.js');
assert.match(src, /function repairDuplicateOrderSequentialNumbers/);
assert.match(src, /repairDuplicateOrderSequentialNumbers\(\)/);
const app = srcWithModules('app.js');
assert.match(app, /reconcileOrdersAfterSync[\s\S]*syncSequentialCounter/);
console.log('store-sequential-dedupe.test.mjs OK');
