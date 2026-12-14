/**
 * /v: app.js вызывает migrateAdmins() при загрузке — нужен auth.js в бандле boot-loader.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shellRouteFiles } from './boot-shell-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const vFiles = shellRouteFiles('driver');
assert.ok(vFiles.includes('auth.js'), '/v bundle must include auth.js before app.js');
assert.ok(vFiles.includes('owner-driver.js'), '/v bundle must include owner-driver.js');

const bootSrc = readFileSync(path.join(root, 'boot-loader.js'), 'utf8');
assert.match(
  bootSrc,
  /cabinets\/driver-employee\/blocks\/driver-cabinet-part01-exit\.js/,
  'boot injects driver cabinet before driver.js stub',
);

const appSrc = movedFullSource('app.js');
const topMigrate = appSrc.match(
  /^migrateCompanies\(\);\s*\nif\(typeof migrateAdmins==='function'\) migrateAdmins\(\);/m,
);
assert.ok(topMigrate, 'app.js boot migrateAdmins guarded — /v still needs auth.js for loginAdmin');
