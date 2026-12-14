import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function load() {
  const sm = movedFullSource('space-modules.js');
  const guard = readFileSync(path.join(root, 'core/cabinet-module-guard.js'), 'utf8');
  const sandbox = {
    state: { spaces: [{ id: 'sp1', moduleOverrides: { exchange: false } }] },
    currentSpaceId: () => 'sp1',
    findSpaceById: (id) => sandbox.state.spaces.find((s) => s.id === id),
  };
  vm.runInNewContext(sm + '\n' + guard, sandbox);
  return sandbox;
}

const s = load();
assert.equal(s.cabinetModuleEnabledForUi('exchange'), false);
assert.equal(s.cabinetModuleEnabledForUi('docs'), true);

const spDocs = {
  id: 'sp1',
  moduleOverrides: { exchange: false },
  moduleFunctions: { docs: { etrn_flow: false } },
};
assert.equal(s.cabinetFunctionEnabledForUi('docs', 'tn_print', spDocs), true);
assert.equal(s.cabinetFunctionEnabledForUi('docs', 'etrn_flow', spDocs), false);

console.log('cabinet-module-guard.test.mjs: ok');
