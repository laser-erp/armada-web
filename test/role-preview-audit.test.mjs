import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const auditSrc = readFileSync(path.join(root, 'platform/role-preview-audit.js'), 'utf8');

const posts = [];
const sandbox = {
  window: {},
  globalThis: {},
  armadaRolePreviewApi: {
    postJson: async (url, body) => {
      posts.push({ url, body });
      return { ok: true, status: 200, data: { ok: true } };
    },
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);
vm.runInContext(auditSrc, ctx);

const out = await ctx.armadaLogSuperPreviewAction('assign_vehicle', { spaceId: 'sp-b', orderId: 'o1' });
assert.equal(out.ok, true);
assert.equal(posts.length, 1);
assert.equal(posts[0].url, '/platform/audit-log');
assert.equal(posts[0].body.action, 'assign_vehicle');

console.log('role-preview-audit.test.mjs passed');
