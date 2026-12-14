import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store
assert.match(store, /function createOwnerDriverCabinet/, 'createOwnerDriverCabinet in store.js');
assert.match(store, /cabinetKind:'owner_driver'/, 'owner cabinet kind');
assert.match(store, /accountKind:'owner_driver'/, 'owner driver account');

const ent = movedFullSource('admin-entitlements.js'); // фаза 7.4: части + остаток
assert.match(ent, /ent-new-owner-submit/, 'super create form');

console.log('create-owner-driver.test.mjs: ok');
