/**
 * role-preview: JWT сессии супера при impersonation view.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const previewSrc = readFileSync(path.join(root, 'platform/role-preview.js'), 'utf8');
const apiSrc = readFileSync(path.join(root, 'platform/role-preview-api.js'), 'utf8');

function b64url(obj) {
  return Buffer.from(JSON.stringify(obj)).toString('base64url');
}

const impToken = `h.${b64url({
  role: 'admin',
  adminId: 'admin-super',
  superActorId: 'admin-super',
  isImpersonation: true,
  impersonationMode: 'view',
  spaceId: 'sp-b',
  impersonateSpaceId: 'sp-b',
  staffRole: 'logist',
})}.sig`;

const sandbox = {
  window: {},
  globalThis: {},
  state: { spaces: [{ id: 'sp-b', name: 'Тест' }], adminOwnerFilter: 'sp-b' },
  currentAdmin: { id: 'admin-super', isSuper: true },
  API_BASE: 'https://example.test/api',
  esc: (s) => String(s),
  decodeArmadaJwtPayload: (t) => {
    const p = t.split('.')[1];
    return JSON.parse(Buffer.from(p, 'base64url').toString());
  },
  armadaApiRoleToken: () => impToken,
  setArmadaApiRoleToken: () => {},
  isSuperAdmin: () => true,
  applySuperAdminOwnerFilter: () => {},
  updateAdminChrome: () => {},
  renderAdmin: () => {},
  armadaSuperReloadForFilter: async () => {},
  exitSuperCabinetViewMode: () => {},
  superAdminCabinetViewActive: () => true,
  document: {
    getElementById: () => null,
    querySelectorAll: () => [],
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);
vm.runInContext(apiSrc, ctx);
vm.runInContext(previewSrc, ctx);

assert.equal(ctx.armadaRolePreviewActive(), true);
assert.equal(ctx.armadaRolePreviewViewMode(), true);
assert.equal(ctx.armadaRolePreviewJwtSessionOk(), true);

console.log('role-preview.test.mjs passed');
