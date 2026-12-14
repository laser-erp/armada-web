import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(dir, '..', 'armada-live-events.js'), 'utf8');
const boot = readFileSync(join(dir, '..', 'boot-loader.js'), 'utf8');
const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store

assert.match(src, /armadaLiveEventsSseEnabled/);
assert.match(src, /EventSource/);
assert.match(src, /pullRemoteUpdates/);
assert.match(boot, /armada-live-events\.js/);
assert.match(store, /armadaLiveEventsStart/);

console.log('armada-live-events.test.mjs: passed');
