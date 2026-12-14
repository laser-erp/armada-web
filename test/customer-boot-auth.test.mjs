/**
 * /z/: app.js → companyInMySpace вызывает isSuperAdmin; нужен auth.js в бандле boot-loader.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shellRouteFiles, loadBootShellRegistry } from './boot-shell-harness.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const zFiles = shellRouteFiles('customer');
const authIdx = zFiles.indexOf('auth.js');
const customerIdx = zFiles.indexOf('customer.js');
assert.ok(authIdx >= 0, '/z bundle must include auth.js');
assert.ok(customerIdx > authIdx, 'auth.js before customer.js on /z');

const reg = loadBootShellRegistry();
assert.ok(reg.routes.customer && reg.routes.customer.length, 'boot-customer.js registers /z scripts');

const guardsSrc = readFileSync(path.join(root, 'core/tenant-guards.js'), 'utf8');
assert.match(guardsSrc, /function companyInMySpace/, 'companyInMySpace in tenant-guards.js');
assert.match(guardsSrc, /isSuperAdmin\(\)/, 'companyInMySpace uses isSuperAdmin');

const bootSrc = readFileSync(path.join(root, 'boot-loader.js'), 'utf8');
const tail = bootSrc.match(/boot\.tail|vehicle-podbor\.js',\s*'app\.js'/);
assert.ok(tail, 'shell tail includes vehicle-podbor then app.js');
