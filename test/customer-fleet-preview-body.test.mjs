import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'cabinets/customer/blocks/portal/customer-portal-helpers.js'), 'utf8'); // фаза 7.3: функция в кабинете заказчика
const fn = src.match(/function availableFleetForCustomer\([\s\S]*?\n\}/);
assert.ok(fn, 'availableFleetForCustomer');
assert.match(fn[0], /missingBlock.*\.length\) return false/s);
assert.match(fn[0], /vehiclePodborHooks/s);
