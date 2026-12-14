import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = movedFullSource('space-modules.js');
const sandbox = { state: { platform: null } };
vm.runInNewContext(code, sandbox);

const sp = {
  id: 'sp1',
  moduleFunctions: { docs: { etrn_flow: false } },
};
assert.equal(sandbox.spaceFunctionEnabled(sp, 'docs', 'tn_print'), true);
assert.equal(sandbox.spaceFunctionEnabled(sp, 'docs', 'etrn_flow'), false);

console.log('space-module-functions.test.mjs: ok');
