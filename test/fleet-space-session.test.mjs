import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = srcWithModules('store.js');

assert.match(store, /function armadaAdminSessionSpaceId/, 'JWT session space helper');
assert.match(store, /bindFleetItemToAdminSpace/, 'fleet bind to admin space');
assert.match(store, /Array\.isArray\(p\.vehicles\)/, 'empty vehicles[] from server must not load DEFAULT_VEHICLES');
assert.match(store, /jwtSid&&!adm\.spaceId/, 'backfill admin.spaceId from JWT after signup');
assert.match(store, /space_mismatch/, 'user message for space_mismatch');

console.log('fleet-space-session.test.mjs: passed');
