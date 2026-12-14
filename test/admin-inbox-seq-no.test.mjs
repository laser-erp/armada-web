import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const adminSrc = srcWithModules('admin.js'); // фаза 7.4: часть функций — в cabinets/

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const sandbox = {
  esc,
  state: {},
  dayOnly: (d) => {
    if (!d) return '';
    return new Date(d).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  },
};
const fnStart = adminSrc.indexOf('function adminOrderNumberTitle(o)');
const fnEnd = adminSrc.indexOf('\nfunction adminParkListUsesCompact', fnStart);
vm.runInNewContext(adminSrc.slice(fnStart, fnEnd), sandbox);

const { adminOrderSeqNo, adminOrderNumberTitle, adminParkListNumLabel, adminDayKeyLabel } = sandbox;

test('adminOrderNumberTitle: без номера — Черновик / Новая заявка', () => {
  assert.equal(adminOrderNumberTitle({ id: 'x' }), 'Черновик');
  assert.equal(adminOrderNumberTitle({}), 'Новая заявка');
  assert.equal(adminOrderNumberTitle({ sequentialNumber: 12 }), '№12');
  assert.equal(adminOrderNumberTitle({ id: 'y', sequentialNumber: '' }), 'Черновик');
});

test('adminOrderSeqNo: совместимость без «№—»', () => {
  assert.equal(adminOrderSeqNo({ id: 'x' }), 'Черновик');
  assert.equal(adminOrderSeqNo({ sequentialNumber: 12 }), '12');
});

test('adminParkListNumLabel: без дубля Черновик в колонке номера', () => {
  assert.equal(adminParkListNumLabel({ id: 'x' }), 'Новая');
  assert.equal(adminParkListNumLabel({ sequentialNumber: 12 }), '№ 12');
  assert.equal(adminParkListNumLabel({}), '—');
});

test('adminDayKeyLabel: без-даты → Без даты', () => {
  assert.equal(adminDayKeyLabel('без-даты', null), 'Без даты');
  assert.equal(adminDayKeyLabel('2026-10-20', '2026-10-20T12:00:00Z'), '20.10.2026');
});

test('renderAdminInboxBoard: номер через adminOrderSeqNo', () => {
  const inboxSrc = readFileSync(
    path.join(root, 'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-inbox-board.js'),
    'utf8',
  );
  const start = inboxSrc.indexOf('function renderAdminInboxBoard');
  const fn = inboxSrc.slice(start);
  assert.match(fn, /adminOrderSeqNo\(o\)/);
  assert.doesNotMatch(fn, /№\$\{o\.sequentialNumber\}/);
});
