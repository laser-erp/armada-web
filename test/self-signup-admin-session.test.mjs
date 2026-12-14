import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store
const reg = readFileSync(path.join(root, 'logist-register.js'), 'utf8');

assert.match(store, /function syncAdminSessionFromRoleJwt/, 'sync admin session from JWT');
assert.match(store, /syncAdminSessionFromRoleJwt\(row\)/, 'bootstrap calls JWT sync');
assert.match(store, /isSuper:jwtSuper/, 'JWT isSuper wins over stale admins[]');
assert.match(reg, /armada_admin_signup_pin_v1/, 'signup pin in sessionStorage for verify-admin retry');
assert.match(store, /armadaConsumeAdminSignupPin/, 'consume signup pin into rememberArmadaApiAuthOpts');
assert.doesNotMatch(reg, /localStorage\.setItem\([^)]*pin/i, 'logist-register must not persist pin in localStorage');

console.log('self-signup-admin-session.test.mjs: passed');
