import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const boot = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'boot-loader.js'), 'utf8');
assert.match(boot, /SCRIPT_LOAD_BATCH/, 'batched script load');
assert.match(boot, /nextBatch/, 'sequential batches');
assert.match(boot, /SCRIPT_LOAD_TIMEOUT_MS/, 'per-script timeout');
assert.match(boot, /ROUTE_BOOT_MANIFEST/, 'shellScripts lists in boot-*.js');

console.log('boot-loader-script-batch.test.mjs: passed');
