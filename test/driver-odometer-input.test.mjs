/**
 * Единый ввод одометра: пустой, меньше предыдущего, порог предупреждения компании.
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadOdoSandbox(extra = {}) {
  const sandbox = {
    console,
    state: {
      companies: [{ id: 'co1', name: 'Тест', shiftKmWarnThreshold: 500 }],
      finance: {},
    },
    armadaConfirm: async () => true,
    ...extra,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(readFileSync(path.join(WP, 'core/driver/driver-odometer-input.js'), 'utf8'), sandbox, {
    filename: 'driver-odometer-input.js',
  });
  return sandbox;
}

{
  const sb = loadOdoSandbox();
  assert.equal(sb.parseDriverOdometerRaw('').ok, false);
  assert.equal(sb.parseDriverOdometerRaw('  ').ok, false);
  assert.equal(sb.parseDriverOdometerRaw('0123').value, 123);
  assert.equal(sb.parseDriverOdometerRaw('12345678').ok, false);
}

{
  const sb = loadOdoSandbox();
  assert.equal(sb.validateDriverOdometerValue(100, { prev: 150 }).ok, false);
  assert.equal(sb.validateDriverOdometerValue(200, { prev: 150 }).ok, true);
}

{
  const sb = loadOdoSandbox({ armadaConfirm: async () => false });
  const r = await sb.driverOdometerSubmitFlow('900', { prev: 100, companyId: 'co1' });
  assert.equal(r.ok, false);
  assert.equal(r.cancelled, true);
}

{
  const sb = loadOdoSandbox();
  const r = await sb.driverOdometerSubmitFlow('700', { prev: 100, companyId: 'co1' });
  assert.equal(r.ok, true);
  assert.equal(r.value, 700);
}

{
  const sb = loadOdoSandbox();
  assert.equal(sb.companyShiftKmWarnThreshold('co1'), 500);
  sb.state.companies[0].shiftKmWarnThreshold = 300;
  assert.equal(sb.companyShiftKmWarnThreshold('co1'), 300);
}

console.log('driver-odometer-input.test.mjs OK');
