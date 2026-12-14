/**
 * RW8 / госномер РФ: латиница, ошибки, формат в документах.
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const sandbox = { globalThis: {}, console };
sandbox.globalThis = sandbox;
vm.runInNewContext(readFileSync(path.join(__dir, '../plate-ru.js'), 'utf8'), sandbox);
const plate = sandbox.armadaPlateRu;

assert.ok(plate);

{
  const r = plate.parseRuPlateInput('A123BC 750');
  assert.equal(r.ok, true);
  assert.equal(r.plate, 'А123ВС 750');
}

{
  const r = plate.parseRuPlateInput('а123вс750');
  assert.equal(r.ok, true);
  assert.equal(r.plate, 'А123ВС 750');
}

{
  const r = plate.parseRuPlateInput('В456ОР 50');
  assert.equal(r.ok, true);
  assert.equal(r.plate, 'В456ОР 50');
}

{
  const r = plate.parseRuPlateInput('А102КК 198');
  assert.equal(r.ok, true);
  assert.equal(r.plate, 'А102КК 198');
}

{
  const r = plate.parseRuPlateInput('a102kk198');
  assert.equal(r.ok, true);
  assert.equal(r.plate, 'А102КК 198');
}

{
  const r = plate.parseRuPlateInput('A123BC');
  assert.equal(r.ok, false);
  assert.match(r.message, /регион/i);
}

{
  const r = plate.parseRuPlateInput('A123BC@750');
  assert.equal(r.ok, false);
  assert.match(r.message, /лишние/i);
}

{
  const r = plate.parseRuPlateInput('А123БВ 750');
  assert.equal(r.ok, false);
  assert.match(r.message, /А В Е К/);
}

assert.equal(plate.formatRuPlateDisplay('a123bc750'), 'А123ВС 750');
assert.equal(plate.normPlateKey('А 123 ВС 750'), plate.normPlateKey('а123вс750'));

console.log('✅ plate-ru.test.mjs');
