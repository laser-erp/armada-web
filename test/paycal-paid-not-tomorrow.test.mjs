// 27.12.2026: оплаченные строки не должны попадать в «Сегодня»/«Завтра» и показывать «завтра».
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const code = ['00-state-utils.js','01-filters.js','03-table.js'].map((m) => read('payment-calendar/' + m)).join('\n');
const sb = { console, Math, Date, JSON, String, Number, Array, Object };
vm.createContext(sb); vm.runInContext(code, sb);
const TODAY = '2026-12-27';
const paidSoon = { calendarId: 'p', status: 'paid', paymentState: 'paid', dueDate: '2026-12-28', isOpen: false };
const openSoon = { calendarId: 'o', status: 'in_progress', paymentState: 'unpaid', dueDate: '2026-12-28', isOpen: true };
const paidToday = { calendarId: 'pt', status: 'paid', paymentState: 'paid', dueDate: TODAY, isOpen: false };
test('оплаченная строка не попадает в «Завтра»/«Сегодня»', () => {
  assert.equal(sb.paycalRowMatchesFilter(paidSoon, 'tomorrow', TODAY), false);
  assert.equal(sb.paycalRowMatchesFilter(openSoon, 'tomorrow', TODAY), true);
  assert.equal(sb.paycalRowMatchesFilter(paidToday, 'today', TODAY), false);
  const counts = sb.paycalFilterCounts([paidSoon, openSoon, paidToday], TODAY);
  assert.equal(counts.tomorrow, 1);
  assert.equal(counts.today, 0);
});
test('у оплаченной строки нет подписи «завтра»/«через N дн.»', () => {
  assert.equal(sb.paycalDueRel(paidSoon, TODAY), '');
  assert.equal(sb.paycalDueRel(paidToday, TODAY), '');
  assert.equal(sb.paycalDueRel(openSoon, TODAY), 'завтра');
});
