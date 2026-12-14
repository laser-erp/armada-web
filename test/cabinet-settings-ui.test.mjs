import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const settings = movedFullSource('admin-cabinet-settings.js');
const profile = movedFullSource('admin-profile.js');
const app = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;
const theme = movedFullSource('admin-cabinet-theme.js');

assert.match(settings, /cabinetStaffAdminsForSpace/, 'staff count helper');
assert.match(settings, /cabinetFleetDriversForStats/, 'driver stats exclude mirror');
assert.match(settings, /escDisplay\(st\.ownCo\.name\)/, 'company name display decode');
assert.match(profile, /admin-nav-label/, 'profile nav keeps icon');
assert.match(app, /function escDisplay/, 'escDisplay');
assert.match(theme, /cabinetThemePreserveDraft/, 'theme logo draft preserved on re-render');
assert.match(theme, /cabinetSettingsEffectiveSpaceId/, 'theme uses effective space id');
assert.match(theme, /const sid = cabinetThemeSpaceId\(\)/, 'theme resolves space from effective id first');
assert.match(theme, /persistCabinetSpaceImmediate/, 'theme save pushes space entity immediately');

console.log('cabinet-settings-ui.test.mjs: ok');
