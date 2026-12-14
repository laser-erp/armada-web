import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const admin = srcWithModules('admin.js');
const app = srcWithModules('app.js'); // после разделения кода функции — в core/ и cabinets/
assert.match(admin, /onExchangeNav.*adminFilter.*exchange/);
assert.match(admin, /onExchangeNav&&dispatcher.*create-exec-mode.*exchange/);
assert.match(app, /onExchangeNav.*adminFilter.*exchange/);
assert.match(app, /onExchangeNav&&dispatcher\) sel\.value='exchange'/);
console.log('admin-create-exchange-nav.test.mjs OK');
