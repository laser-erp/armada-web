/**
 * Платёжный календарь в тёмной теме: таблица/карточки/фильтры читаются, светлая тема не меняется.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const AGG = read('redesign-paycal.css');
const DARK = read('redesign-paycal.part-04.css');

describe('Платёжный календарь: тёмная тема', () => {
  it('тёмная часть подключена и задаёт токены таблицы из темы', () => {
    assert.match(AGG, /#paycal-table[^}]*--pc-ink2:\s*var\(--text/);
    assert.match(DARK, /--pc-ink2:\s*var\(--text/);
    assert.match(DARK, /--pc-line-soft:\s*var\(--th-line-soft/);
    assert.match(DARK, /\.pc-table tbody tr:hover\s*\{\s*background:\s*var\(--surface-hover/);
    assert.match(DARK, /:is\(#paycal-table, \.pc-chips, \.pc-m-tabs, \.pc-m-viewrow\)/);
    assert.match(DARK, /\.pc-m-tab\.on\s*\{[^}]*var\(--surface2/);
  });

  it('все правила — только под тёмной темой, светлая не затронута', () => {
    const css = DARK.replace(/\/\*[\s\S]*?\*\//g, '').replace(/:is\([^)]*\)/g, ':is');
    const blocks = css.split('}').map((b) => b.trim()).filter(Boolean);
    for (const block of blocks) {
      const selector = block.split('{')[0].trim();
      for (const part of selector.split(',')) {
        assert.ok(part.trim().startsWith('html[data-armada-theme-dark="1"]'), `селектор без тёмной темы: ${part.trim()}`);
      }
    }
  });
});
