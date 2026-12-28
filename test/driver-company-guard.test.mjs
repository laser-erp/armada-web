import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

// 28.12.2026: отсутствие space/модулей — внутренний сигнал, а не текст водителю.
const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const REL = 'cabinets/driver-employee/blocks/driver-company-data-guard.js';
const SRC = readFileSync(path.join(WP, REL), 'utf8');
const BOOT = readFileSync(path.join(WP, 'boot-loader.js'), 'utf8');
const SP = 'b713867e-1c60-4391-bf27-8262c1206e11';

function makeSb(state) {
  const errors = [];
  const ops = [];
  const sb = {
    console: { error: (...a) => errors.push(a), warn() {}, log() {}, info() {} },
    JSON, Math, Date, Object, Array, String, Number, Boolean, RegExp, Error,
    setTimeout() {},
    state,
    findSpaceById: (id) => (state.spaces || []).find((x) => x && x.id === id) || null,
    driverEtoShift: () => state.shift || null,
    armadaApiToken: () => 'tok',
    decodeArmadaJwtPayload: () => ({ role: 'driver', spaceId: SP }),
    logOpsEvent: (kind, detail, meta) => ops.push({ kind, detail, meta }),
    document: { readyState: 'complete', addEventListener() {}, getElementById: () => null },
    window: {},
    _errors: errors,
    _ops: ops,
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(SRC, sb, { filename: REL });
  return sb;
}
const shift = { id: 'e5ad5770', spaceId: SP, startedAt: '2026-12-28T06:18:51Z', endedAt: null };

test('guard: space есть — нет сигнала; space нет — missing true (по spaceId смены)', () => {
  const withSpace = makeSb({ spaces: [{ id: SP, name: 'ООО «Армада»' }], shift });
  assert.equal(withSpace.driverCompanySpaceGuardMissing(), false);
  const noSpace = makeSb({ spaces: [], shift });
  assert.equal(noSpace.driverCompanySpaceGuardMissing(), true);
  const wrongSpace = makeSb({ spaces: [{ id: 'other', name: 'Другая' }], shift });
  assert.equal(wrongSpace.driverCompanySpaceGuardMissing(), true);
});

test('guard: без смены space берётся из JWT водителя', () => {
  const sb = makeSb({ spaces: [], shift: null });
  assert.equal(sb.driverCompanySpaceGuardMissing(), true);
  const ok = makeSb({ spaces: [{ id: SP, name: 'ООО «Армада»' }], shift: null });
  assert.equal(ok.driverCompanySpaceGuardMissing(), false);
});

test('guard: пишет console.error и opsLog, но не показывает текст водителю', () => {
  const sb = makeSb({ spaces: [], shift });
  assert.equal(sb.driverCompanySpaceGuardReport(), true);
  assert.equal(sb._errors.length, 1);
  assert.match(JSON.stringify(sb._errors[0]), /нет данных о компании/i);
  assert.equal(sb._ops.length, 1);
  assert.equal(sb._ops[0].kind, 'driver-space-missing');
  assert.equal(sb._ops[0].meta.spaceId, SP);
  assert.equal(sb.driverCompanySpaceGuardReport(), false, 'повтор не спамит (дедуп 60 с)');
  assert.equal(sb._ops.length, 1);
  assert.doesNotMatch(SRC, /driver-banner|Обновите приложение|drv-company-guard/, 'водителю не показываем текст');
  assert.match(SRC, /console\.error/);
  assert.match(SRC, /logOpsEvent/);
});

test('guard подключён в boot-loader /v', () => {
  assert.ok(BOOT.includes("cabinets/driver-employee/blocks/driver-company-data-guard.js"));
});
