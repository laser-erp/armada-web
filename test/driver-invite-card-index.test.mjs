import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store
import { srcWithModules } from './src-with-modules.mjs';
const admin = srcWithModules('admin.js'); // после фазы 7.4 openDriverCard — в cabinets/tk/roles/logist/blocks/driver-card/

assert.match(store, /function resolveDriverInviteTarget/, 'resolveDriverInviteTarget exists');
assert.match(store, /state\._driverCardId/, 'invite uses driver card id from state');
assert.match(store, /getElementById\('dc-phone'\)/, 'invite reads phone from driver card form');
assert.match(admin, /createDriverInvite\(cardKey\)/, 'dc-invite passes stable card key not stale index');
assert.match(admin, /resolveDriverCardIndex\(cardKey\)/, 'dc-invite re-resolves driver before invite');

console.log('driver-invite-card-index.test.mjs: passed');
