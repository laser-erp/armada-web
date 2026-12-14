import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = srcWithModules('store.js');
const auth = srcWithModules('auth.js');

assert.match(store, /function armadaVerifiedAdminJwtPrincipal/, 'JWT principal helper');
assert.match(store, /isSuper:jwtSuper/, 'sync session isSuper from JWT');
assert.match(store, /if\(hasApi\)\s*\{\s*if\(!jwtPr\) return false/, 'API mode: no JWT — not super');
assert.match(store, /function armadaReconcileAdminCabinetLocalState/, 'reconcile after F5');
assert.match(auth, /armadaAdminIsSuperSession/, 'isSuperAdmin uses JWT-aware session');
// с 22.10 (щит) — isSuper из JWT только при включённом щите (armadaJwtSuperElevatedPayload), иначе !!pl.isSuper
assert.match(auth, /adm\.isSuper=typeof armadaJwtSuperElevatedPayload==='function'\?armadaJwtSuperElevatedPayload\(pl\):!!pl\.isSuper/, 'verify-admin isSuper from JWT only');

console.log('admin-is-super-jwt.test.mjs: passed');
