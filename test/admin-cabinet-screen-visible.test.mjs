import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store

assert.match(store, /function isAdminCabinetScreenVisible/, 'admin sub-screens helper');
assert.match(store, /#admin-create\.show/, 'create order screen counts as admin cabinet');
assert.match(store, /isAdminCabinetScreenVisible\(\)/, 'entry visible includes admin cabinet');

console.log('admin-cabinet-screen-visible.test.mjs: passed');
