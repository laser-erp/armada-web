/**
 * /o/: owner-auth.js вместо auth.js — app.js не должен падать на migrateAdmins / isSuperAdmin.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shellRouteFiles } from './boot-shell-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const oFiles = shellRouteFiles('owner');
assert.ok(!oFiles.includes('owner-auth.js'), '№174: /o bundle must not load owner-auth.js (дубль OWNER_SESSION_FLAG_KEY)');
assert.ok(!oFiles.includes('auth.js'), '/o bundle must not load auth.js');

const bootSrc = readFileSync(path.join(root, 'boot-loader.js'), 'utf8');
assert.match(bootSrc, /ROUTE_BOOT_MANIFEST/, 'boot-loader loads boot-*.js manifest');

const appSrc = movedFullSource('app.js');
assert.match(
  appSrc,
  /if\(typeof migrateAdmins==='function'\) migrateAdmins\(\);/,
  'app.js boot migrateAdmins guarded for /o/'
);

const ownerAuthSrc = readFileSync(path.join(root, 'core/session/owner-session.js'), 'utf8');
assert.match(ownerAuthSrc, /function isSuperAdmin\(/, 'owner-session.js provides isSuperAdmin');
