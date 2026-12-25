/**
 * Тёмная тема: «Профиль логиста» и «Бухгалтерия» (вкладки) — карточки/поля/текст из темы.
 * Светлая тема не меняется: правки профиля только под html[data-armada-theme-dark="1"],
 * в «Бухгалтерии» светлые fallback-токены заменены на переменные темы (--border/--surface).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const PROFILE = read('redesign-profile.css');
const DARK = read('redesign-profile.part-02.css');
const ACCT = read('core/payroll/payroll-accounting.js');
const SCREEN = read('core/payroll/payroll-screen.js');

describe('Профиль логиста: тёмная тема', () => {
  it('тёмная часть подключена к стилям профиля', () => {
    /* css-preload разворачивает @import, поэтому тёмные правила видны прямо в PROFILE */
    assert.match(PROFILE, /html\[data-armada-theme-dark="1"\] body #admin-profile-screen/);
    assert.match(PROFILE, /--prof-sheet:\s*var\(--bg0/);
  });

  it('фон/текст/подписи/рамки/поля берутся из токенов темы', () => {
    assert.match(DARK, /--prof-ink:\s*var\(--text/);
    assert.match(DARK, /--prof-muted:\s*var\(--muted/);
    assert.match(DARK, /--prof-line:\s*var\(--border/);
    assert.match(DARK, /--prof-sheet:\s*var\(--bg0/);
    assert.match(DARK, /\.form-topbar\{[^}]*background:\s*var\(--surface/);
    assert.match(DARK, /\.admin-profile-fields input\{[^}]*background:\s*var\(--field/);
    assert.match(DARK, /\.admin-profile-fields input\{[^}]*color:\s*var\(--text/);
    assert.match(DARK, /\.hint\{[^}]*color:\s*var\(--muted/);
    assert.match(DARK, /\.file-pick-btn\{[^}]*background:\s*var\(--surface/);
    assert.match(DARK, /\.file-pick-btn__label\{[^}]*background:\s*var\(--surface/);
    assert.match(DARK, /\.adm-profile-section--kontur \.epd-sign-card[\s\S]*?background:\s*var\(--surface/);
    assert.match(DARK, /\.adm-profile-section--sign \.epd-sign-card[\s\S]*?background:\s*var\(--surface/);
    assert.match(DARK, /\.admin-profile-sample\{[^}]*background:\s*var\(--surface/);
  });

  it('все правила — только под тёмной темой, светлая не затронута', () => {
    const css = DARK.replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = css.split('}').map((b) => b.trim()).filter(Boolean);
    for (const block of blocks) {
      const selector = block.split('{')[0].trim();
      for (const part of selector.split(',')) {
        assert.ok(
          part.trim().startsWith('html[data-armada-theme-dark="1"]'),
          `селектор без тёмной темы: ${part.trim()}`,
        );
      }
    }
  });
});

describe('Бухгалтерия: карточки читаются в тёмной теме', () => {
  it('инжектируемые стили используют --surface/--border вместо светлых --card/--line', () => {
    for (const src of [ACCT, SCREEN]) {
      assert.doesNotMatch(src, /var\(--line,/);
      assert.doesNotMatch(src, /var\(--card,/);
    }
    assert.match(ACCT, /\.pr-acct-card\{[^}]*background:\s*var\(--surface/);
    assert.match(ACCT, /\.pr-acct-tab\{[^}]*background:\s*var\(--surface/);
    assert.match(SCREEN, /\.pr-balance\{[^}]*background:\s*var\(--surface/);
    assert.match(SCREEN, /\.pr-card\{[^}]*background:\s*var\(--surface/);
    assert.match(SCREEN, /\.pr-finance\{[^}]*background:\s*var\(--surface/);
    assert.match(SCREEN, /\.pr-tochka\{[^}]*background:\s*var\(--surface/);
  });

  it('текст и подписи остаются из темы', () => {
    assert.match(ACCT, /\.pr-acct-card small\{[^}]*color:\s*var\(--muted/);
    assert.match(ACCT, /\.pr-acct-tab\{[^}]*color:\s*var\(--text/);
    assert.match(SCREEN, /\.pr-balance>p\{[^}]*color:\s*var\(--muted/);
    assert.match(SCREEN, /\.pr-fin-tot b\{[^}]*color:\s*var\(--text/);
  });
});
