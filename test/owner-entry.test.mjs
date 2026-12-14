import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shellRouteFiles } from './boot-shell-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const entryRoute = readFileSync(path.join(root, 'entry-route.js'), 'utf8');
assert.match(entryRoute, /\/\(o\)/, 'entry-route knows /o/');
assert.match(entryRoute, /owner-login/, 'owner-login screen');

const oFiles = shellRouteFiles('owner');
assert.ok(!oFiles.includes('owner-auth.js'), '№174: /o bundle without owner-auth.js');
assert.ok(!oFiles.includes('auth.js'), '/o bundle must not load auth.js');

const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store
assert.match(store, /'owner'/, 'ENTRY_MODES includes owner');

const app = movedFullSource('app.js');
const ownerBoot = app.match(/else if\(urlEntry==='owner'\)\{[\s\S]*?\} else if\(onRoleHub/);
assert.ok(ownerBoot, 'boot() has dedicated /o/ branch');
assert.doesNotMatch(ownerBoot[0], /tryDriver/, 'owner boot branch must not call tryDriver');

console.log('owner-entry.test.mjs: ok');
