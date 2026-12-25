/**
 * Модалка карточки заказа в тёмной теме: шапка/тело/футер, табы, кнопки и поля — из темы.
 * Светлая тема не меняется: все добавленные правила только под data-armada-theme-dark="1".
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = readFileSync(path.join(ROOT, 'styles.part-19-mobile-route.css'), 'utf8');
const MARK = '/* 25.12: модалка карточки заказа — тёмная тема';
const DARK = CSS.slice(CSS.indexOf(MARK));

describe('Модалка карточки заказа: тёмная тема', () => {
  it('модалка целиком берёт фон/текст/рамки из темы', () => {
    assert.ok(DARK.length > 0, 'блок тёмной темы не найден');
    assert.match(DARK, /\.ota-modal\{background:var\(--surface\)[^}]*color:var\(--text\)/);
    assert.match(DARK, /\.ota-modal-head\{background:var\(--surface\)[^}]*border-bottom-color:var\(--border\)/);
    assert.match(DARK, /\.ota-modal-body\{background:var\(--bg0\)\}/);
    assert.match(DARK, /\.ota-modal-foot\{background:var\(--surface\)[^}]*border-top-color:var\(--border\)/);
    assert.match(DARK, /\.ota-modal-head h2\{color:var\(--text\)\}/);
    assert.match(DARK, /\.ota-modal-head p,\s*html\[data-armada-theme-dark="1"\] \.ota-modal-overlay \.ota-modal-head::before\{color:var\(--muted\)\}/);
  });

  it('табы, кнопки и поля используют токены темы', () => {
    assert.match(DARK, /\.ota-tab\{background:var\(--field\);color:var\(--muted\)/);
    assert.match(DARK, /\.ota-tab\.on\{background:var\(--accent\);color:var\(--on-accent\)/);
    assert.match(DARK, /button\.primary\{background:var\(--accent\);color:var\(--on-accent\)/);
    assert.match(DARK, /button\.secondary\{background:var\(--field\);color:var\(--text\)/);
    assert.match(DARK, /input:not\(\[type=checkbox\]\):not\(\[type=radio\]\)/);
    assert.match(DARK, /\.ota-modal-overlay select/);
    assert.match(DARK, /\.ota-modal-overlay textarea\{background:var\(--field\);color:var\(--text\)/);
  });

  it('внутренние светлые хардкоды «Времени по статусам» и «Итогов» перекрыты', () => {
    assert.match(DARK, /\.ota-time-card\{background:var\(--surface\)/);
    assert.match(DARK, /\.ota-time-legend/);
    assert.match(DARK, /\.ota-time-next\{color:var\(--warning\)/);
    assert.match(DARK, /\.ota-chk-title/);
    assert.match(DARK, /\.ota-chk-row\.tot b\{color:var\(--text\)\}/);
  });

  it('мобильные табы: фон бара и активный — из темы', () => {
    assert.match(DARK, /@media \(max-width:699px\)\{[\s\S]*\.ota-tabs\{background:var\(--surface2,var\(--surface\)\)\}/);
    assert.match(DARK, /\.ota-tabs \.ota-tab\.on\{background:var\(--accent\);color:var\(--on-accent\)\}/);
  });

  it('все правила — только под тёмной темой, светлая не затронута', () => {
    const css = DARK.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '');
    const blocks = css.split('}').map((b) => b.trim()).filter(Boolean);
    for (const block of blocks) {
      const selector = block.split('{')[0].trim();
      for (const part of selector.split(',')) {
        assert.ok(part.trim().startsWith('html[data-armada-theme-dark="1"]'), `селектор без тёмной темы: ${part.trim()}`);
      }
    }
  });
});
