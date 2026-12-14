import { srcWithModules } from './src-with-modules.mjs';
/**
 * Канбан/список: безопасная дата (не «Invalid Date»).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSrc = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;
const adminSrc = srcWithModules('admin.js'); // фаза 7.4: часть функций — в cabinets/

function sliceFn(src, name, nextFn) {
  const start = src.indexOf(`function ${name}`);
  assert.ok(start >= 0, `${name} not found`);
  const end = nextFn ? src.indexOf(`function ${nextFn}`, start + 1) : src.length;
  return src.slice(start, end);
}

const block =
  sliceFn(appSrc, 'formatRuDateTimeAt', 'orderListWhenLabel') +
  sliceFn(appSrc, 'orderListWhenLabel', 'toDatetimeLocalValue') +
  `function dateTime(d){
  const x=new Date(d);
  if(Number.isNaN(x.getTime())) return 'Invalid Date';
  return x.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
}`;

const sandbox = {};
vm.runInNewContext(block, sandbox);

const { orderListWhenLabel, formatRuDateTimeAt } = sandbox;

assert.equal(orderListWhenLabel({ vehicleAt: '2026-10-19T10:30:00.000Z' }), formatRuDateTimeAt('2026-10-19T10:30:00.000Z'));
assert.equal(orderListWhenLabel({ createdAt: '2026-10-01T08:00:00.000Z' }), sandbox.dateTime('2026-10-01T08:00:00.000Z'));
assert.equal(orderListWhenLabel({ vehicleAt: 'not-a-date', createdAt: 'also-bad' }), 'без даты');
assert.equal(orderListWhenLabel({}), 'без даты');
assert.equal(orderListWhenLabel(null), 'без даты');

assert.match(adminSrc, /orderListWhenLabel\(o\)/, 'admin kanban/list uses orderListWhenLabel');

console.log('admin-kanban-when.test.mjs: ok');
