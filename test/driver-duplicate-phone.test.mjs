import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = srcWithModules('store.js');
const admin = srcWithModules('admin.js');

assert.match(store, /function assessDriverDuplicateInCompany/, 'assess driver duplicate');
// после разделения список файлов кабинета ТК — cabinets/boot/boot-hub.js
const boot = readFileSync(path.join(root, 'boot-loader.js'), 'utf8') + readFileSync(path.join(root, 'cabinets/boot/boot-hub.js'), 'utf8');
assert.match(boot, /catalog-duplicates\.js/, 'catalog duplicates in boot-loader');
assert.match(admin, /guardDriverDuplicateBeforeSave/, 'admin guard driver');
assert.match(admin, /guardCustomerDuplicateBeforeSave/, 'admin guard customer');
assert.match(admin, /guardVehicleDuplicateBeforeSave/, 'admin guard vehicle');

console.log('driver-duplicate-phone.test.mjs: passed');
