/**
 * Тема «Брендбук 2.0» (task-41): пресет в «Оформлении кабинета», локальный Golos Text,
 * официальный логотип, и правило «кабинеты следуют теме только при выбранной теме».
 * Без темы (прод, компания не выбирала оформление) — прежний вид: тёмно-зелёный
 * сайдбар / #E01F26 / Onest (форс-правила остаются в redesign-cabinet-unified.css).
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { movedFullSource } from './app-core-parts.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

function themeSandbox(host, search) {
  const attrs = {};
  const elems = [];
  const rootEl = {
    style: {
      setProperty(k, v) { attrs['style:' + k] = v; },
      removeProperty(k) { delete attrs['style:' + k]; },
      getPropertyValue(k) { return attrs['style:' + k] || ''; },
    },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] != null ? attrs[k] : null; },
    removeAttribute(k) { delete attrs[k]; },
  };
  const doc = {
    documentElement: rootEl,
    createElement() { return { rel: '', href: '', style: {} }; },
    head: { appendChild(el) { elems.push(el); } },
    querySelector() { return null; },
    querySelectorAll() { return []; },
  };
  const storage = {};
  const sandbox = {
    globalThis: {},
    URLSearchParams,
    location: { hostname: host, search: search || '', pathname: '/a/' },
    document: doc,
    localStorage: {
      getItem(k) { return storage[k] || null; },
      setItem(k, v) { storage[k] = String(v); },
    },
    findSpaceById: () => null,
    setTimeout(fn) { try { fn(); } catch (_) {} return 0; },
  };
  sandbox.window = sandbox.globalThis;
  return { sandbox, attrs };
}

function loadThemes(host = 'localhost', search = '') {
  const { sandbox, attrs } = themeSandbox(host, search);
  vm.runInNewContext(movedFullSource('themes.js'), sandbox);
  return { g: sandbox.globalThis, attrs, sandbox };
}

describe('тема «Брендбук 2.0» (task-41)', () => {
  it('пресет: Golos Text, #E5242A, графит, Warm Paper, линии #E3E5E5, radius 14, официальный логотип', () => {
    const { g } = loadThemes();
    const t = g.ARMADA_THEMES.brandbook;
    assert.ok(t, 'brandbook в списке тем');
    assert.equal(t.name, 'Брендбук 2.0');
    assert.equal(t.accent, '#E5242A');
    assert.equal(t.menuBg, '#17191A');
    assert.equal(t.bg, '#F4F4F2');
    assert.equal(t.surface, '#FFFFFF');
    assert.equal(t.line, '#E3E5E5');
    assert.equal(t.font, 'Golos Text');
    assert.equal(t.head, 'Golos Text');
    assert.equal(t.radius, 14);
    assert.equal(t.officialLogo, true);
    assert.equal(t.menuPos, 'left');
    assert.ok(g.ARMADA_THEME_IDS.includes('brandbook'));
  });

  it('переменные темы: акцент, фон, линии, шрифт, меню', () => {
    const { g } = loadThemes();
    const p = g.armadaThemePresetFromId('brandbook');
    const vars = g.armadaThemeVars(p);
    assert.equal(vars['--accent'], '#E5242A');
    assert.equal(vars['--bg0'], '#F4F4F2');
    assert.equal(vars['--surface'], '#FFFFFF');
    assert.equal(vars['--text'], '#17191A');
    assert.equal(vars['--ink'], '#17191A');
    assert.equal(vars['--muted'], '#5C6064');
    assert.equal(vars['--rl-line'], '#E3E5E5');
    assert.equal(vars['--border'], '#E3E5E5');
    assert.equal(vars['--rl-field-border'], '#CFD2D2');
    assert.equal(vars['--field'], '#FFFFFF');
    assert.equal(vars['--menu-bg'], '#17191A');
    assert.equal(vars['--menu-text'], '#DADCDD');
    assert.match(vars['--font'], /Golos Text/);
    assert.match(vars['--font-head'], /Golos Text/);
    assert.equal(vars['--on-accent'], '#FFFFFF');
    // алиасы для переопределения форс-правил кабинетов
    assert.equal(vars['--th-accent'], '#E5242A');
    assert.equal(vars['--th-menu-bg'], '#17191A');
    assert.equal(vars['--th-menu-top'], '#292B2D');
    assert.equal(vars['--th-bg'], '#F4F4F2');
    assert.equal(vars['--th-line'], '#E3E5E5');
    assert.match(vars['--th-font'], /Golos Text/);
  });

  it('прежние темы не изменились (графит/лес/ночь — как были)', () => {
    const { g } = loadThemes();
    for (const id of ['graphite', 'forest', 'night', 'light']) {
      const vars = g.armadaThemeVars(g.armadaThemePresetFromId(id));
      assert.ok(vars['--th-accent'], id + ': алиасы добавлены');
    }
    const gr = g.armadaThemeVars(g.armadaThemePresetFromId('graphite'));
    assert.equal(gr['--accent'], '#E01F26');
    assert.equal(gr['--rl-line'], '#E2E2DE');
    assert.equal(gr['--border'], '#7A808A');
    assert.equal(gr['--menu-text'], '#D8D9DE');
    assert.match(gr['--font'], /Onest/);
    const forest = g.armadaThemeVars(g.armadaThemePresetFromId('forest'));
    assert.equal(forest['--accent'], '#2E7D4F');
    assert.equal(forest['--menu-bg'], '#14261C');
    const night = g.armadaThemeVars(g.armadaThemePresetFromId('night'));
    assert.equal(night['--text'], '#ECECEE');
    assert.equal(night['--rl-line'], '#7A7D87');
  });

  it('?theme=brandbook на staging/localhost: пресет + data-armada-theme-source="preview"', () => {
    const { g, attrs } = loadThemes('staging.app.armada.sx', '?theme=brandbook');
    assert.equal(attrs['data-armada-preset'], 'brandbook');
    assert.equal(attrs['data-armada-theme-source'], 'preview');
    assert.equal(attrs['style:--accent'], '#E5242A');
    assert.equal(attrs['style:--rl-line'], '#E3E5E5');
    assert.equal(attrs['style:--menu-bg'], '#17191A');
    // Golos Text локальный — Google Fonts не подключаем
    const { g: g2 } = loadThemes('localhost', '?theme=brandbook');
    assert.ok(g2);
  });

  it('?theme=brandbook вне staging игнорируется (прод не меняется)', () => {
    const { attrs } = loadThemes('app.armada.sx', '?theme=brandbook');
    assert.equal(attrs['data-armada-theme-source'], undefined);
    assert.notEqual(attrs['data-armada-preset'], 'brandbook');
  });

  it('тема пространства: armadaApplySpaceThemeForSpace ставит source="space", дефолт снимает', () => {
    const { g, attrs } = loadThemes('staging.app.armada.sx', '');
    const space = {
      id: 'sp-brand',
      name: 'ООО «Армада»',
      theme: { preset: 'brandbook', applyTo: { cabinet: true, driver: true, portal: true }, density: 'normal', driverTheme: 'same' },
    };
    const res = g.armadaApplySpaceThemeForSpace(space, 'cabinet');
    assert.ok(res, 'тема применена');
    assert.equal(attrs['data-armada-preset'], 'brandbook');
    assert.equal(attrs['data-armada-theme-source'], 'space');
    assert.equal(attrs['data-armada-space-id'], 'sp-brand');
    assert.equal(attrs['style:--accent'], '#E5242A');
    // без темы (или «Кабинет логиста» выключен) — source снимается, возвращается дефолт
    const res2 = g.armadaApplySpaceThemeForSpace({ ...space, theme: { ...space.theme, applyTo: { cabinet: false } } }, 'cabinet');
    assert.equal(res2, undefined);
    assert.equal(attrs['data-armada-preset'], 'light');
    assert.equal(attrs['data-armada-theme-source'], undefined);
    assert.equal(attrs['style:--accent'], '#E01F26');
  });

  it('локальные шрифты Golos Text и официальные логотипы на месте', () => {
    for (const f of [
      'fonts/golos/GolosText-Regular.woff2',
      'fonts/golos/GolosText-Medium.woff2',
      'fonts/golos/GolosText-SemiBold.woff2',
      'fonts/golos/GolosText-Bold.woff2',
      'fonts/golos/GolosText-ExtraBold.woff2',
      'fonts/golos/GolosText-Black.woff2',
      'fonts/golos/golos.css',
      'brand/armada-logo-horizontal-white.svg',
      'brand/armada-logo-horizontal-color.svg',
      'brand/armada-symbol-color.svg',
    ]) {
      assert.ok(existsSync(path.join(ROOT, f)), 'файл на месте: ' + f);
    }
    const golos = read('fonts/golos/golos.css');
    for (const w of ['400', '500', '600', '700', '800', '900']) {
      assert.match(golos, new RegExp(`font-weight: ${w};`), 'Golos Text ' + w);
    }
    assert.match(golos, /font-family: 'Golos Text'/);
    const INDEX = read('index.html');
    assert.match(INDEX, /<link rel="stylesheet" href="\/fonts\/golos\/golos\.css\?v=/);
    assert.match(INDEX, /<link rel="stylesheet" href="\/redesign-theme-cabinets\.css\?v=/);
  });

  it('официальный логотип: только для brandbook, другие темы — прежний знак', () => {
    const norm = movedFullSource('themes.js');
    assert.match(read('core/themes/thm-normalize-space-theme-config.js'), /armadaPresetOfficialLogo/);
    assert.match(read('core/themes/thm-normalize-space-theme-config.js'), /armada-logo-horizontal-white\.svg/);
    assert.match(read('core/themes/thm-normalize-space-theme-config.js'), /armada-symbol-color\.svg/);
    assert.match(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part02-views.js'), /data-armada-preset'\)==='brandbook'/);
    assert.match(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part02-views.js'), /sideLogoSrc/);
    assert.match(read('cabinets/driver-employee/blocks/driver-unified-ui.js'), /armada-logo-horizontal-white\.svg/);
    assert.ok(norm.length > 0);
    // дефолтные логотипы других тем не заменены
    assert.match(read('cabinets/owner-driver/blocks/owner-driver-cabinet-part02-views.js'), /\/brand\/armada-mark\.svg/);
    assert.match(read('index.html'), /staff-side-logo[\s\S]*?\/brand\/armada-mark\.svg/);
  });

  it('CSS: форс-зелёный остаётся по умолчанию, но перебивается при data-armada-theme-source', () => {
    const CSS = read('redesign-cabinet-unified.css');
    const THEME = read('redesign-theme-cabinets.css');
    // Дефолт (без темы) не тронут: старые форс-правила на месте.
    assert.match(CSS, /html\[data-armada-entry="admin-pin"\]\{[\s\S]*?--accent:#E01F26!important;/);
    assert.match(CSS, /html\[data-armada-entry="admin-pin"\] #admin \.admin-sidebar\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 42%,#0D1F18 100%\)!important/);
    assert.match(CSS, /#staff-medical \.staff-side,#staff-mechanic \.staff-side\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 42%,#0D1F18 100%\)/);
    assert.match(CSS, /#driver\.owner-driver-active \.owner-driver-sidebar\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 42%,#0D1F18 100%\)/);
    assert.match(read('redesign-driver-unified.css'), /html\.drv-ui #driver \.driver-topbar\{[\s\S]*?linear-gradient\(160deg,#172E23 0%,#13271D 52%,#0D1F18 100%\)/);
    // Тема: /a, staff, /o, /v следуют токенам темы.
    assert.match(THEME, /html\[data-armada-theme-source\]\[data-armada-entry="admin-pin"\]\s*\{[\s\S]*?--accent: var\(--th-accent, #E5242A\) !important/);
    assert.match(THEME, /html\[data-armada-theme-source\]\[data-armada-entry="admin-pin"\] #admin \.admin-sidebar\s*\{[\s\S]*?var\(--th-menu-top/);
    assert.match(THEME, /html\[data-armada-theme-source\] #staff-medical \.staff-side,/);
    assert.match(THEME, /html\[data-armada-theme-source\]\[data-armada-entry="owner-login"\] #driver\.owner-driver-active \.owner-driver-sidebar\s*\{/);
    assert.match(THEME, /html\.drv-ui\[data-armada-theme-source\] #driver \.driver-topbar\s*\{/);
    assert.match(THEME, /html\[data-armada-theme-source\] #admin \*[\s\S]*?var\(--th-font/);
    // /z (внедрён другим агентом в develop): по умолчанию форс-красный, при теме — токены темы
    const CUST = read('redesign-customer-unified.css');
    assert.match(CUST, /#customer-portal\{[\s\S]*?--cu-accent:#E01F26;[\s\S]*?--accent:#E01F26;/);
    assert.match(CUST, /#customer-portal \.cust-side\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 42%,#0D1F18 100%\)/);
    assert.match(THEME, /html\[data-armada-theme-source\] #customer-portal\s*\{[\s\S]*?--cu-accent: var\(--th-accent, #E5242A\)/);
    assert.match(THEME, /html\[data-armada-theme-source\] #customer-portal \.cust-side\s*\{[\s\S]*?var\(--th-menu-top/);
    assert.match(THEME, /data-armada-preset="brandbook"\] #customer-portal \.cust-side-logo/);
    // супер-режим /a: тёмный бар суперадмина следует теме (графит у «Брендбука»)
    assert.match(CSS, /html\[data-armada-entry="admin-pin"\] #admin \.admin-super-cabinet-bar\{[\s\S]*?linear-gradient\(90deg,#14261C/);
    assert.match(THEME, /html\[data-armada-theme-source\]\[data-armada-entry="admin-pin"\] #admin \.admin-super-cabinet-bar\s*\{[\s\S]*?var\(--th-menu-top/);
    // «Брендбук»: графитовый сайдбар и официальный логотип
    assert.match(THEME, /data-armada-preset="brandbook"\]\[data-armada-entry="admin-pin"\] #admin \.admin-sidebar-logo:not\(\.has-space-logo\)/);
    assert.match(THEME, /armada-logo-horizontal-white\.svg/);
  });
});
