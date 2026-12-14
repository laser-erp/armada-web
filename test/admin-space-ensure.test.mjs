import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store
const themes = movedFullSource('themes.js');

assert.match(store, /function armadaEnsureAdminSpaceInState\(/, 'store ensure helper');
assert.match(store, /armadaHydrateAdminTenantFromApi\(sid\)/, 'ensure triggers hydrate');
assert.match(themes, /armadaEnsureAdminSpaceInState/, 'sync branding uses ensure');

console.log('admin-space-ensure.test.mjs: ok');
