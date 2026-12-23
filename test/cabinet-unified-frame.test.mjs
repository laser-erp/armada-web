/**
 * Единый кабинет (Вариант 1, task-19): один каркас + вкладки 6 разделов.
 * Проверяем:
 *  - статику: каркас .cab-ui/.cab-frame/.cab-tabbar/.cab-card в отдельном переиспользуемом CSS (Onest, токены,
 *    карточки 14/#E2E2DE, топбар с крошкой «Рабочий стол / Кабинет», мобильный fallback);
 *  - хелпер cabinet-frame.js: 7 вкладок, счётчики, активная вкладка/пункт меню, CTA, вызовы существующих функций
 *    (openCabinetSettings/openCatalogsFromCabinet/openAdminProfile), авто-открытие карточки при 1 компании,
 *    режимы каталогов (Компания/Водители/Авто/Тариф/Договоры/Контрагенты) и возврат к прежнему виду вне кабинета;
 *  - интеграцию: openCabinetSettings/openCatalogs/openAdminProfile/меню/редактор компании/профиль рисуют каркас,
 *    но бизнес-логика остаётся в прежних функциях.
 */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const HELPER_REL = 'core/cabinet-frame/cabinet-frame.js';
const HELPER = read(HELPER_REL);
const INDEX = read('index.html');
const CSS = read('redesign-cabinet-unified.css');

/* ---------- мини-DOM для исполнения хелпера в vm ---------- */
function makeClassList(initial = '') {
  const set = new Set(String(initial).split(/\s+/).filter(Boolean));
  return {
    add(...c) { c.forEach((x) => set.add(x)); },
    remove(...c) { c.forEach((x) => set.delete(x)); },
    contains(c) { return set.has(c); },
    toggle(c, force) {
      const on = force === undefined ? !set.has(c) : !!force;
      if (on) set.add(c); else set.delete(c);
      return on;
    },
    toString() { return [...set].join(' '); },
  };
}
function makeEl(id, opts = {}) {
  const attrs = { ...(opts.attrs || {}) };
  const el = {
    id,
    dataset: { ...(opts.dataset || {}) },
    style: {},
    hidden: false,
    innerHTML: opts.innerHTML || '',
    textContent: opts.textContent || '',
    className: opts.cls || '',
    classList: makeClassList(opts.cls || ''),
    value: '',
    parentElement: opts.parent || null,
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    setAttribute(k, v) { attrs[k] = String(v); },
    removeAttribute(k) { delete attrs[k]; },
    addEventListener() {},
    removeEventListener() {},
    focus() {},
    scrollIntoView() {},
    click() { if (typeof el.onclick === 'function') el.onclick(); },
    getBoundingClientRect() { return opts.rect || { x: 0, y: 0, width: 0, height: 0, bottom: 0, right: 0 }; },
    querySelector(sel) { return (opts.q && opts.q[sel]) || null; },
    querySelectorAll(sel) { return (opts.qa && opts.qa[sel]) || []; },
  };
  return el;
}

function loadHelper(overrides = {}) {
  const docs = overrides.docs || {};
  const doc = {
    documentElement: makeEl('html'),
    body: makeEl('body'),
    getElementById(id) { return docs[id] || null; },
    querySelector(sel) { return (overrides.q && overrides.q[sel]) || null; },
    querySelectorAll(sel) { return (overrides.qa && overrides.qa[sel]) || []; },
    createElement() { return makeEl(''); },
    addEventListener() {},
  };
  const sb = {
    console, Math, JSON, Object, Array, String, Number, Date, Set, Map, RegExp, Error, Promise,
    parseInt, parseFloat, isNaN, Infinity, URLSearchParams,
    document: doc,
    setTimeout(fn) { try { fn(); } catch (_) {} return 0; },
    clearTimeout() {},
    matchMedia() { return { matches: true }; },
    addEventListener() {},
    ...overrides.globals,
  };
  sb.window = sb;
  sb.globalThis = sb;
  sb.self = sb;
  vm.createContext(sb);
  vm.runInContext(HELPER, sb, { filename: 'cabinet-frame.js' });
  return sb;
}
const run = (sb, code) => vm.runInContext(code, sb);

/* =========================================================================
   1. Статические якоря: HTML / CSS / boot / интеграция
   ========================================================================= */
{
  // CSS подключён отдельным переиспользуемым файлом (не завязан на #admin-*)
  assert.match(INDEX, /<link rel="stylesheet" href="\/redesign-cabinet-unified\.css\?v=[^"]+" \/>/, 'index.html: подключён redesign-cabinet-unified.css');
  assert.match(CSS, /\.cab-ui\{/, 'CSS: переиспользуемый слой .cab-ui');
  assert.match(CSS, /--cab-accent:var\(--accent,#E01F26\)/, 'CSS: акцент = тема или #E01F26 (макет)');
  assert.match(CSS, /--cab-line:var\(--rl-line,var\(--border,#E2E2DE\)\)/, 'CSS: рамка карточек #E2E2DE');
  assert.match(CSS, /--cab-radius:14px/, 'CSS: радиус карточек 14');
  assert.match(CSS, /\.cab-ui \.cab-card\{/, 'CSS: белые карточки .cab-card');
  assert.match(CSS, /\.cab-ui \.cab-tabbar\{/, 'CSS: ряд вкладок .cab-tabbar');
  assert.match(CSS, /\.cab-ui \.cab-tab\.on\{/, 'CSS: активная вкладка');
  assert.match(CSS, /\.cab-ui \.cab-tab\.on::after\{[\s\S]*?background:var\(--cab-accent\)/, 'CSS: подчёркивание активной вкладки акцентом');
  assert.match(CSS, /font-family:'Onest'/, 'CSS: локальный Onest');
  for (const f of ['gNMKW3F-SZuj7xmS-HY6EQ.woff2', 'gNMKW3F-SZuj7xmb-HY6EQ.woff2', 'gNMKW3F-SZuj7xmf-HY.woff2']) {
    assert.ok(existsSync(path.join(ROOT, 'fonts/onest', f)), 'шрифт Onest на месте: ' + f);
  }
  // Контейнер ~1180 в правой части, под топбаром; на мобиле каркас скрыт (старая шапка)
  assert.match(CSS, /@media \(min-width:800px\)\{[\s\S]*?#admin-cabinet-settings-screen\.cab-mode,[\s\S]*?top:var\(--cab-topbar-h,56px\)!important;left:220px;right:0;bottom:0;z-index:130;/, 'CSS: оверлеи кабинета ниже топбара, правее сайдбара 220');
  assert.match(CSS, /#admin-cabinet-settings-screen\.cab-mode > \.admin-form-shell,[\s\S]*?max-width:1236px!important;margin:0 auto!important;[\s\S]*?padding:22px 28px 28px!important/, 'CSS: контейнер ~1180 (1236 с отступами 28) по центру');
  assert.match(CSS, /\.admin-topbar-cab-crumb\{display:none;[\s\S]*?body:has\(#admin-cabinet-settings-screen\.show\) #admin \.admin-topbar-cab-crumb/, 'CSS: крошка «Рабочий стол / Кабинет» в топбаре на ПК');
  assert.match(CSS, /@media \(max-width:799px\)\{[\s\S]*?\.cab-frame\{display:none!important\}/, 'CSS: на мобиле каркас скрыт');
  // /a: тёмно-зелёный сайдбар + красный акцент #E01F26 независимо от темы (как в вариант-1.html)
  assert.match(CSS, /html\[data-armada-entry="admin-pin"\]\{[\s\S]*?--accent:#E01F26!important;[\s\S]*?--on-accent:#FFFFFF!important;/, 'CSS: /a — красный акцент #E01F26 поверх темы');
  assert.match(CSS, /html\[data-armada-entry="admin-pin"\] #admin \.admin-sidebar\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 42%,#0D1F18 100%\)!important/, 'CSS: /a — тёмно-зелёный сайдбар как в макете');
  assert.match(CSS, /html\[data-armada-entry="admin-pin"\] #admin \.admin-sidebar \.admin-nav-item\.on\{[\s\S]*?background:#E01F26!important;color:#fff!important/, 'CSS: /a — активный пункт меню красной плашкой');
  assert.match(CSS, /html\[data-armada-entry="admin-pin"\] #admin \.admin-sidebar \.admin-nav-item\{[\s\S]*?color:#D5E0DA!important/, 'CSS: /a — светлые пункты меню на тёмном сайдбаре');
  assert.ok(!/html\[data-armada-entry="admin-pin"\][^{]*\{[^}]*--menu-bg:/.test(CSS), 'CSS: --menu-bg не форсируем — мобильная шапка #admin остаётся прежней');
  assert.ok(!/html\[data-armada-entry="(customer|driver|owner)"\][^{]*admin-sidebar/.test(CSS), 'CSS: тёмный сайдбар не протекает на /z /v /o');
  // index.html: 3 экрана с общим слотом каркаса + крошка в топбаре
  const frames = [...INDEX.matchAll(/<div class="cab-frame" data-cab-frame="(settings|catalogs|profile)"><\/div>/g)].map((m) => m[1]);
  assert.deepEqual(frames.sort(), ['catalogs', 'profile', 'settings'], 'index.html: слот каркаса в 3 экранах (настройки/каталоги/профиль)');
  assert.match(INDEX, /<div class="admin-topbar-cab-crumb" id="admin-topbar-cab-crumb">[\s\S]*?id="admin-topbar-cab-home">Рабочий стол<\/button>[\s\S]*?<span class="admin-topbar-cab-cur">Кабинет<\/span>/, 'index.html: крошка «Рабочий стол / Кабинет»');
  assert.match(INDEX, /id="admin-cabinet-settings-screen" class="screen">\s*<div class="admin-form-shell">\s*<div class="cab-frame"/, 'index.html: каркас внутри #admin-cabinet-settings-screen');
  assert.match(INDEX, /id="admin-catalogs-screen" class="screen adm-catalog-ui-v2">\s*<div class="admin-form-shell">\s*<div class="cab-frame"/, 'index.html: каркас внутри #admin-catalogs-screen');
  assert.match(INDEX, /id="admin-profile-screen" class="screen adm-profile-ui-v2">\s*<div class="admin-form-shell adm-profile-shell">\s*<div class="cab-frame"/, 'index.html: каркас внутри #admin-profile-screen');

  // boot: хелпер грузится на /a и /; CSS в кэше SW
  assert.match(read('cabinets/boot/boot-tk.js'), /'core\/cabinet-frame\/cabinet-frame\.js',\s*'admin-profile\.js'/, 'boot-tk: хелпер каркаса перед admin-profile.js');
  assert.match(read('cabinets/boot/boot-hub.js'), /'core\/cabinet-frame\/cabinet-frame\.js',\s*'admin-profile\.js'/, 'boot-hub: хелпер каркаса');
  assert.match(read('sw.js'), /'\.\/redesign-cabinet-unified\.css'/, 'sw.js: CSS каркаса в SHELL');

  // Интеграция: существующие функции рисуют каркас; бизнес-логика не переписана
  const cab = read('core/admin-cabinet-settings/admin-cabine-open-cabinet-settings.js');
  assert.match(cab, /cabinetFramePaintCabinet\(cabinetSettingsView\)/, 'openCabinetSettings: рисует каркас');
  assert.match(cab, /if\(go==='fleet'\)\{ openCatalogsFromCabinet\('vehicles'\); return; \}/, 'хаб: «Свой автопарк» ведёт в каталог авто (существующая функция)');
  const catalogs = read('cabinets/tk/admin/admin-open-catalogs.js');
  assert.match(catalogs, /cabinetFrameOnCatalogs\(\)/, 'openCatalogs: рисует каркас в режиме кабинета');
  assert.match(catalogs, /wireCabinetOverloadSettings/, 'openCatalogs: перегруз из каталога авто подключён');
  assert.match(read('core/admin-profile/aprof-render-admin-profile.js'), /cabinetFramePaintProfile\(\)/, 'openAdminProfile: рисует каркас');
  const chrome = read('cabinets/tk/admin/admin-maybe-notify-admin-inbox-updates.js');
  assert.match(chrome, /cabinetFrameGoNav\(nav\)/, 'меню: cab:* идёт через тот же диспетчер, что и вкладки');
  assert.match(chrome, /window\.__cabFrameNav/, 'syncAdminNav: учитывает активную вкладку каркаса');
  assert.match(chrome, /cabinetSettingsFromHub=false; openCatalogs\(\)/, 'меню «Справочники»: сбрасывает режим кабинета');
  const fleetFile = read('core/admin-cabinet-settings/admin-cabine-render-cabinet-settings-fleet.js')
    + read('core/admin-cabinet-settings/admin-cabine-open-counterparty-editor.js');
  assert.match(fleetFile, /cabinetAutoOpenCompanyEditor\(\)/, 'openCatalogsFromCabinet: авто-открытие карточки компании');
  assert.match(fleetFile, /cabinetOverloadSettingsHtml/, 'перегруз вынесен в общий блок (карточка в «Своём автопарке»)');
  assert.match(read('cabinets/tk/shared/catalogs/company-editor/cce-save.js'), /кабинет: после сохранения в «Компании» карточка остаётся открытой/, 'cce-save: карточка остаётся после сохранения');
  assert.match(read('cabinets/tk/shared/catalogs/company-editor/cce-wire.js'), /cabinetSettingsCounterpartyEdit[\s\S]{0,900}openCabinetSettings\('counterparties'\)/, 'cce-wire: отмена карточки контрагента возвращает к журналу');
  assert.match(read('cabinets/tk/shared/catalogs/catalog-form-html.js'), /cabinetOverloadSettingsHtml/, 'каталог авто: карточка «Перегруз»');
  assert.match(read('cabinets/tk/shared/catalogs/catalog-form-html.js'), /cabHead\('Машины'/, 'каталог авто: карточка «Машины»');
}

/* =========================================================================
   2. cabinetFrameHtml: 7 вкладок, счётчики, активная, eyebrow, CTA
   ========================================================================= */
{
  const sb = loadHelper();
  const html = sb.cabinetFrameHtml({
    company: 'ООО «Армада»',
    title: 'Компания',
    sub: 'Реквизиты, банк и контакты — в счета и акты.',
    activeTab: 'company',
    counts: { staff: 2, fleet: 4, counterparties: 2 },
    actions: [
      { label: 'Сохранить изменения', variant: 'outline', icon: 'check' },
      { label: 'Заполнить по ИНН', variant: 'primary', icon: 'sparkles' },
    ],
  });
  assert.match(html, /class="cab-head"/, 'шапка каркаса');
  assert.match(html, /class="cab-eyebrow"><span class="cab-eyebrow-dot" aria-hidden="true"><\/span>Кабинет · ООО «Армада»/, 'eyebrow: Кабинет · фирма');
  assert.match(html, /<h1 class="cab-h1">Компания<\/h1>/, 'H1 по разделу');
  assert.match(html, /class="cab-sub">Реквизиты, банк и контакты — в счета и акты\./, 'подзаголовок');
  // ровно 7 вкладок в порядке ТЗ
  const tabs = [...html.matchAll(/class="cab-tab( on)?" role="tab" aria-selected="(true|false)" data-cab-tab="([a-z]+)">([^<]+)/g)].map((m) => m[3]);
  assert.deepEqual(tabs, ['company', 'staff', 'fleet', 'counterparties', 'billing', 'payroll', 'logist'], '7 вкладок: Компания/Сотрудники/Автопарк/Контрагенты/Тарифы/Бухгалтерия/Логист');
  assert.match(html, /class="cab-tab on" role="tab" aria-selected="true" data-cab-tab="company">Компания<\/button>/, 'активная вкладка — class on + aria-selected');
  assert.match(html, /data-cab-tab="staff">Сотрудники<span class="cab-cnt">2<\/span>/, 'счётчик сотрудников');
  assert.match(html, /data-cab-tab="fleet">Автопарк<span class="cab-cnt">4<\/span>/, 'счётчик автопарка');
  assert.match(html, /data-cab-tab="counterparties">Контрагенты<span class="cab-cnt">2<\/span>/, 'счётчик контрагентов');
  assert.equal((html.match(/class="cab-tab on"/g) || []).length, 1, 'активна ровно одна вкладка');
  assert.match(html, /class="cab-btn cab-btn-outline" data-cab-act="0"><svg class="cab-ic"[\s\S]*?<\/svg><span>Сохранить изменения<\/span><\/button>/, 'outline-кнопка «Сохранить изменения» с иконкой');
  assert.match(html, /class="cab-btn cab-btn-primary" data-cab-act="1"><svg class="cab-ic"[\s\S]*?<\/svg><span>Заполнить по ИНН<\/span><\/button>/, 'основная красная кнопка «Заполнить по ИНН»');

  // без активной вкладки (хаб «Настройки кабинета») — ни одна не активна
  const hub = sb.cabinetFrameHtml({ company: 'ООО «Армада»', title: 'Настройки кабинета', activeTab: null, counts: {}, actions: [] });
  assert.equal((hub.match(/class="cab-tab on"/g) || []).length, 0, 'хаб: активной вкладки нет');
  assert.ok(!/data-cab-act=/.test(hub), 'хаб: без CTA');
  // экран без вкладок
  const noTabs = sb.cabinetFrameHtml({ company: 'X', title: 'Y', showTabs: false });
  assert.ok(!/cab-tabbar/.test(noTabs), 'showTabs:false — без ряда вкладок');
  // экранирование
  const esc = sb.cabinetFrameHtml({ company: '<b>X</b>', title: '<i>T</i>', sub: 'a&b', activeTab: 'company', counts: {} });
  assert.ok(!/<b>X<\/b>/.test(esc) && /&lt;b&gt;X&lt;\/b&gt;/.test(esc), 'название фирмы экранируется');
  assert.ok(!/<i>T<\/i>/.test(esc) && /&lt;i&gt;T&lt;\/i&gt;/.test(esc), 'H1 экранируется');
}

/* =========================================================================
   3. Вкладки и меню вызывают те же существующие функции
   ========================================================================= */
{
  const calls = [];
  const sb = loadHelper({
    globals: {
      openCabinetSettings: (v) => calls.push('settings:' + v),
      openCatalogsFromCabinet: (t) => calls.push('catalogs:' + t),
      openAdminProfile: () => calls.push('profile'),
    },
  });
  for (const k of ['company', 'staff', 'fleet', 'counterparties', 'billing', 'payroll', 'logist']) sb.cabinetFrameGo(k);
  assert.deepEqual(calls, [
    'catalogs:companies', // Компания → существующий openCatalogsFromCabinet('companies')
    'settings:staff',
    'catalogs:vehicles', // Автопарк → существующий каталог «Авто» (тариф — внутренняя вкладка)
    'settings:counterparties',
    'settings:billing',
    'settings:payroll', // Бухгалтерия → существующий экран ЗП/выплат
    'profile', // Логист → существующий openAdminProfile()
  ], 'вкладки вызывают существующие функции');
  calls.length = 0;
  assert.equal(sb.cabinetFrameGoNav('cab:profile-company'), true, 'меню «Профиль компании»');
  assert.equal(sb.cabinetFrameGoNav('cab:staff'), true, 'меню «Сотрудники»');
  assert.equal(sb.cabinetFrameGoNav('cab:fleet'), true, 'меню «Свой автопарк»');
  assert.equal(sb.cabinetFrameGoNav('cab:counterparties'), true, 'меню «Контрагенты»');
  assert.equal(sb.cabinetFrameGoNav('cab:billing'), true, 'меню «Тарифы и оплата»');
  assert.equal(sb.cabinetFrameGoNav('cab:payroll'), true, 'меню «Бухгалтерия»');
  assert.equal(sb.cabinetFrameGoNav('profile'), true, 'меню «Профиль логиста»');
  assert.equal(sb.cabinetFrameGoNav('documents'), false, 'меню вне кабинета не перехватывается');
  assert.deepEqual(calls, ['catalogs:companies', 'settings:staff', 'catalogs:vehicles', 'settings:counterparties', 'settings:billing', 'settings:payroll', 'profile'], 'меню и вкладки → одни и те же функции');
}

/* =========================================================================
   4. Синхронизация активной вкладки и пункта меню
   ========================================================================= */
{
  const navs = [
    makeEl('n1', { dataset: { nav: 'orders' }, attrs: { 'data-nav': 'orders' } }),
    makeEl('n2', { dataset: { nav: 'profile' }, attrs: { 'data-nav': 'profile' } }),
    makeEl('n3', { dataset: { nav: 'cab:staff' }, attrs: { 'data-nav': 'cab:staff' } }),
    makeEl('n4', { dataset: { nav: 'cab:fleet' }, attrs: { 'data-nav': 'cab:fleet' } }),
  ];
  const gear = makeEl('admin-cabinet-settings-btn');
  const sb = loadHelper({
    docs: { 'admin-cabinet-settings-btn': gear },
    qa: { '.admin-nav-item[data-nav]': navs },
  });
  sb.cabinetFrameMarkNav('staff', {});
  assert.deepEqual(navs.filter((b) => b.classList.contains('on')).map((b) => b.dataset.nav), ['cab:staff'], 'активна вкладка «Сотрудники» → активен пункт меню «Сотрудники»');
  assert.equal(sb.window.__cabFrameNav, 'cab:staff', 'window.__cabFrameNav для syncAdminNav');
  assert.equal(gear.classList.contains('on'), true, 'шестерёнка «Настройки кабинета» активна');
  sb.cabinetFrameMarkNav('fleet', {});
  assert.deepEqual(navs.filter((b) => b.classList.contains('on')).map((b) => b.dataset.nav), ['cab:fleet'], 'переключение вкладки меняет активный пункт меню');
  sb.cabinetFrameMarkNav('logist', {});
  assert.deepEqual(navs.filter((b) => b.classList.contains('on')).map((b) => b.dataset.nav), ['profile'], 'вкладка «Логист» → пункт «Профиль логиста»');
  sb.cabinetFrameMarkNav(null, {});
  assert.deepEqual(navs.filter((b) => b.classList.contains('on')).map((b) => b.dataset.nav), [], 'хаб: ни один пункт не активен');
  assert.equal(sb.window.__cabFrameNav, null, 'хаб: __cabFrameNav = null');
  sb.cabinetFrameMarkNav('billing', { gear: false });
  assert.equal(gear.classList.contains('on'), false, 'gear:false выключает шестерёнку');
}

/* =========================================================================
   5. Счётчики, название фирмы, eyebrow
   ========================================================================= */
{
  const sb = loadHelper({
    globals: {
      currentOwnCompany: () => ({ name: 'ООО &quot;Армада&quot;' }),
      armadaDecodeHtmlEntities: (s) => String(s).replace(/&quot;/g, '"'),
      cabinetStaffEffectiveSpaceId: () => 'sp1',
      cabinetStaffAdminsForSpace: () => [{ id: 'a1' }],
      findSpaceById: () => ({ id: 'sp1', adminId: 'a1' }),
      state: { drivers: [] },
      cabinetStaffPeople: () => [{ key: 'head' }, { key: 'driver' }],
      cabinetSettingsStats: () => ({ veh: 4, counterparties: 3 }),
    },
  });
  assert.equal(sb.cabinetFrameCompanyName(), 'ООО &quot;Армада&quot;', 'название фирмы для eyebrow');
  const html = sb.cabinetFrameHtml({ company: sb.cabinetFrameCompanyName(), title: 'Компания', activeTab: 'company', counts: {}, actions: [] });
  assert.match(html, /Кабинет · ООО &quot;Армада&quot;/, 'eyebrow: HTML-сущности названия декодируются один раз (и экранируются)');
  assert.deepEqual({ ...sb.cabinetFrameCounts() }, { staff: 2, fleet: 4, counterparties: 3 }, 'счётчики: сотрудники (люди в кабинете), машины, контрагенты');
}

/* =========================================================================
   6. «Компания»: 1 компания — сразу карточка; 2+ — список/выбор; выбранная открывается снова
   ========================================================================= */
{
  const opened = [];
  const editor = makeEl('co-editor', { cls: '' });
  const sb = loadHelper({
    docs: { 'co-editor': editor },
    globals: {
      catalogCompanyEditorOpen: (co, all) => opened.push([co.id, all]),
      catalogAllCabinetsOpen: () => false,
    },
  });
  const companies = [{ id: 'c1', name: 'ООО «Армада»', roles: ['own'] }, { id: 'c2', name: 'ИП Партнёр', roles: ['carrier'] }];
  run(sb, `cabinetFrameCompaniesInScope = () => ${JSON.stringify(companies.slice(0, 1))};`);
  assert.equal(sb.cabinetAutoOpenCompanyEditor(), true, '1 компания — карточка открывается сразу');
  assert.deepEqual(opened, [['c1', false]], 'открыта единственная компания');
  opened.length = 0;
  // 2 компании: пока ничего не выбрано — только список
  run(sb, `cabinetFrameCompaniesInScope = () => ${JSON.stringify(companies)}; catalogActiveCompanyId = null;`);
  assert.equal(sb.cabinetAutoOpenCompanyEditor(), false, '2 компании — список, без авто-открытия');
  assert.equal(opened.length, 0, 'редактор не открывался');
  // выбранная ранее компания открывается снова (multi-company)
  run(sb, `catalogActiveCompanyId = 'c2';`);
  assert.equal(sb.cabinetAutoOpenCompanyEditor(), true, 'выбранная компания открывается снова');
  assert.deepEqual(opened, [['c2', false]], 'открыта выбранная компания (c2)');
  // карточка уже открыта — не переоткрываем
  opened.length = 0;
  editor.classList.add('show');
  editor.innerHTML = '<div>карточка</div>';
  run(sb, `catalogActiveCompanyId = 'c1';`);
  assert.equal(sb.cabinetAutoOpenCompanyEditor(), false, 'уже открытая карточка не переоткрывается');
  assert.equal(opened.length, 0, 'повторного вызова нет');
}

/* =========================================================================
   7. cabinetFrameOnCatalogs: разделы/подвкладки/действия/классы
   ========================================================================= */
function catalogsEnv(opts = {}) {
  const screen = makeEl('admin-catalogs-screen', { cls: 'screen adm-catalog-ui-v2' });
  const shell = makeEl('shell', { cls: 'admin-form-shell' });
  const tabs = makeEl('cat-tabs', { qa: { '[data-cat-tab]': new Array(opts.tabCount == null ? 1 : opts.tabCount).fill(0).map(() => ({})) } });
  const editor = makeEl('co-editor', { cls: opts.editorOpen ? 'co-editor-box show' : 'co-editor-box', innerHTML: opts.editorOpen ? '<div>card</div>' : '' });
  screen.querySelector = (sel) => (sel === '.admin-form-shell' ? shell : (sel === '[data-cab-frame]' ? null : null));
  const edCalls = [];
  const sb = loadHelper({
    docs: { 'admin-catalogs-screen': screen, 'cat-tabs': tabs, 'co-editor': editor },
    globals: {
      state: { companies: opts.companies || [] },
      companyInMySpace: () => true,
      isSpaceShadowCompany: () => false,
      catalogCompanyIsPartnerCustomer: (c) => (c.roles || []).includes('customer') && !(c.roles || []).includes('own') && !(c.roles || []).includes('carrier'),
      catalogTab: opts.tab || 'companies',
      cabinetSettingsFromHub: opts.inCab !== false,
      cabinetSettingsCounterpartyEdit: !!opts.cpEdit,
      catalogAllCabinetsOpen: () => false,
      openCabinetSettings: () => {},
      openCatalogsFromCabinet: () => {},
      openAdminProfile: () => {},
      setCatalogEditorOpen: (on) => { edCalls.push(!!on); },
    },
  });
  // подменяем отрисовку: собираем аргументы cabinetFramePaint
  run(sb, `var __painted = []; cabinetFramePaint = (o) => { __painted.push(o); };`);
  return { sb, screen, shell, tabs, editor, edCalls };
}
{
  // список компаний (2 компании, редактор закрыт)
  const companies = [{ id: 'c1', name: 'ООО «Армада»', roles: ['own'] }, { id: 'c2', name: 'ИП Партнёр', roles: ['carrier'] }];
  {
    const { sb, screen, shell, tabs } = catalogsEnv({ companies, tab: 'companies', tabCount: 1 });
    sb.cabinetFrameOnCatalogs();
    const o = run(sb, '__painted[__painted.length - 1]');
    assert.equal(o.screen, 'admin-catalogs-screen', 'каркас в экране каталогов');
    assert.equal(o.active, 'company', 'активная вкладка «Компания»');
    assert.deepEqual(Array.from(o.actions, (a) => a.label), ['Добавить компанию'], 'список 2+ компаний: CTA «Добавить компанию»');
    assert.equal(screen.classList.contains('cab-mode'), true, 'экран в режиме кабинета');
    assert.equal(shell.classList.contains('cab-ui'), true, 'оболочка получает .cab-ui');
    assert.equal(screen.classList.contains('cab-single-company'), false, '2 компании — не single');
    assert.equal(tabs.hidden, true, 'одна внутренняя вкладка — скрыта');
  }
  // редактор открыт (2 компании): «Сохранить изменения» + «Заполнить по ИНН»
  {
    const { sb } = catalogsEnv({ companies, tab: 'companies', editorOpen: true });
    sb.cabinetFrameOnCatalogs();
    const o = run(sb, '__painted[__painted.length - 1]');
    assert.deepEqual(Array.from(o.actions, (a) => a.label), ['Сохранить изменения', 'Заполнить по ИНН'], 'карточка компании: CTA как в макете');
    assert.match(o.sub, /Реквизиты, банк и контакты/, 'подзаголовок карточки компании');
  }
  // 1 компания (прод): сразу карточка, full-width
  {
    const { sb, screen } = catalogsEnv({ companies: [companies[0]], tab: 'companies', editorOpen: true });
    sb.cabinetFrameOnCatalogs();
    const o = run(sb, '__painted[__painted.length - 1]');
    assert.equal(o.active, 'company', '1 компания — вкладка «Компания»');
    assert.deepEqual(Array.from(o.actions, (a) => a.label), ['Сохранить изменения', 'Заполнить по ИНН'], '1 компания — карточка с CTA');
    assert.equal(screen.classList.contains('cab-single-company'), true, '1 компания — full-width карточка (класс cab-single-company)');
  }
  // водители → вкладка «Сотрудники»
  {
    const { sb } = catalogsEnv({ companies, tab: 'drivers' });
    sb.cabinetFrameOnCatalogs();
    const o = run(sb, '__painted[__painted.length - 1]');
    assert.equal(o.active, 'staff', 'каталог «Водители» — активна вкладка «Сотрудники»');
    assert.equal(o.meta, 'drivers', 'подзаголовок водителей');
    assert.deepEqual(Array.from(o.actions, (a) => a.label), ['К сотрудникам', 'Добавить водителя'], 'CTA водителей');
  }
  // авто → вкладка «Автопарк»
  {
    const { sb, tabs, edCalls } = catalogsEnv({ companies, tab: 'vehicles', tabCount: 2 });
    sb.cabinetFrameOnCatalogs();
    const o = run(sb, '__painted[__painted.length - 1]');
    assert.equal(o.active, 'fleet', 'каталог «Авто» — активна вкладка «Автопарк»');
    assert.equal(o.meta, 'vehicles', 'подзаголовок «Машины»');
    assert.deepEqual(Array.from(o.actions, (a) => a.label), ['Добавить машину'], 'CTA «Добавить машину»');
    assert.equal(tabs.hidden, false, 'две внутренние вкладки (Авто/Тариф) — видны');
    // после авто-открытой карточки «Компании» и перехода на «Автопарк» редактор закрыт: класс 2-колоночной сетки снимается
    assert.deepEqual(edCalls, [false], 'снимаем adm-catalog-editor-open, если карточка-редактор не открыта (иначе «Машины» сжимаются в колонку)');
  }
  // тариф → вкладка «Автопарк»
  {
    const { sb } = catalogsEnv({ companies, tab: 'finance', tabCount: 2 });
    sb.cabinetFrameOnCatalogs();
    const o = run(sb, '__painted[__painted.length - 1]');
    assert.equal(o.active, 'fleet', 'каталог «Тариф» — активна вкладка «Автопарк»');
    assert.equal(o.meta, 'finance', 'подзаголовок тарифа');
    assert.deepEqual(Array.from(o.actions, (a) => a.label), ['Сохранить тариф'], 'CTA «Сохранить тариф»');
  }
  // договоры → вкладка «Контрагенты»
  {
    const { sb } = catalogsEnv({ companies, tab: 'contracts' });
    sb.cabinetFrameOnCatalogs();
    const o = run(sb, '__painted[__painted.length - 1]');
    assert.equal(o.active, 'counterparties', 'журнал договоров — активна вкладка «Контрагенты»');
    assert.equal(o.meta, 'contracts', 'подзаголовок договоров');
    assert.deepEqual(Array.from(o.actions, (a) => a.label), ['К контрагентам', 'Добавить контрагента'], 'CTA договоров');
  }
  // карточка контрагента → вкладка «Контрагенты», H1 «Контрагенты», full-width
  {
    const { sb, screen } = catalogsEnv({ companies, tab: 'companies', editorOpen: true, cpEdit: true });
    sb.cabinetFrameOnCatalogs();
    const o = run(sb, '__painted[__painted.length - 1]');
    assert.equal(o.active, 'counterparties', 'карточка контрагента — активна вкладка «Контрагенты»');
    assert.equal(o.meta, 'counterparties', 'H1 «Контрагенты» (meta counterparties)');
    assert.deepEqual(Array.from(o.actions, (a) => a.label), ['Сохранить изменения', 'Заполнить по ИНН'], 'CTA карточки контрагента');
    assert.equal(screen.classList.contains('cab-counterparty-edit'), true, 'карточка контрагента — full-width (cab-counterparty-edit)');
  }
  // вне кабинета («Справочники»): каркас убирается, прежний вид
  {
    const { sb, screen, shell, tabs } = catalogsEnv({ companies, tab: 'companies', inCab: false, tabCount: 6 });
    sb.cabinetFrameOnCatalogs();
    assert.equal(screen.classList.contains('cab-mode'), false, 'вне кабинета .cab-mode снят');
    assert.equal(shell.classList.contains('cab-ui'), false, 'вне кабинета .cab-ui снят');
    assert.equal(run(sb, '__painted.length'), 0, 'вне кабинета каркас не рисуется');
    assert.equal(tabs.hidden, false, 'вне кабинета внутренние вкладки видны');
  }
}

/* =========================================================================
   8. cabinetFramePaint: рендер, клики вкладок/CTA, переключение .cab-ui только на ПК
   ========================================================================= */
{
  const navs = [
    makeEl('n1', { dataset: { nav: 'cab:staff' }, attrs: { 'data-nav': 'cab:staff' } }),
    makeEl('n2', { dataset: { nav: 'profile' }, attrs: { 'data-nav': 'profile' } }),
  ];
  const gear = makeEl('admin-cabinet-settings-btn');
  const tabButtons = ['company', 'staff', 'fleet', 'counterparties', 'billing', 'payroll', 'logist'].map((k) => makeEl('tab-' + k, { attrs: { 'data-cab-tab': k } }));
  const actButtons = [makeEl('act-0', { attrs: { 'data-cab-act': '0' } })];
  const frame = makeEl('frame', {
    qa: { '[data-cab-tab]': tabButtons, '[data-cab-act]': actButtons },
  });
  const shell = makeEl('shell', { cls: 'admin-form-shell' });
  frame.parentElement = shell;
  const screen = makeEl('admin-profile-screen', { cls: 'screen', q: { '[data-cab-frame]': frame } });
  const calls = [];
  const sb = loadHelper({
    docs: {
      'admin-profile-screen': screen,
      'admin-cabinet-settings-btn': gear,
      'adm-profile-save': makeEl('adm-profile-save', { dataset: {}, style: {} }),
    },
    qa: { '.admin-nav-item[data-nav]': navs },
    globals: {
      openCabinetSettings: (v) => calls.push('settings:' + v),
      openCatalogsFromCabinet: (t) => calls.push('catalogs:' + t),
      openAdminProfile: () => calls.push('profile'),
      currentOwnCompany: () => ({ name: 'ООО «Армада»' }),
      cabinetStaffEffectiveSpaceId: () => 'sp1',
      cabinetStaffAdminsForSpace: () => [],
      findSpaceById: () => ({ adminId: null }),
      state: { drivers: [] },
      cabinetStaffPeople: () => [],
      cabinetSettingsStats: () => ({ veh: 0, counterparties: 0 }),
      catalogCompanyEditorOpen: () => {},
    },
  });
  // stub #adm-profile-save click (регистрируем после загрузки — helper берёт элемент в момент клика)
  const saveEl = makeEl('adm-profile-save');
  run(sb, `document.getElementById('adm-profile-save').click = () => { window.__saved = (window.__saved||0)+1; };`);
  sb.cabinetFramePaintProfile();
  assert.match(frame.innerHTML, /<h1 class="cab-h1">Логист<\/h1>/, 'профиль: H1 «Логист»');
  assert.match(frame.innerHTML, /Кабинет · ООО «Армада»/, 'профиль: eyebrow с фирмой');
  assert.match(frame.innerHTML, /data-cab-tab="logist">Логист<\/button>/, 'профиль: вкладка «Логист»');
  assert.match(frame.innerHTML, /class="cab-tab on" role="tab" aria-selected="true" data-cab-tab="logist"/, 'профиль: активна вкладка «Логист»');
  assert.equal(shell.classList.contains('cab-ui'), true, 'ПК: оболочка получает .cab-ui');
  assert.equal(screen.classList.contains('cab-mode'), true, 'экран получает .cab-mode');
  assert.deepEqual(navs.filter((b) => b.classList.contains('on')).map((b) => b.dataset.nav), ['profile'], 'профиль: активен пункт «Профиль логиста»');
  assert.equal(sb.window.__cabFrameNav, 'profile', 'window.__cabFrameNav = profile');
  // клик по вкладке «Автопарк» → существующий каталог авто
  tabButtons[2].onclick();
  assert.deepEqual(calls, ['catalogs:vehicles'], 'клик по вкладке «Автопарк» вызывает openCatalogsFromCabinet(vehicles)');
  // клик по CTA «Сохранить изменения» → существующая кнопка #adm-profile-save
  actButtons[0].onclick();
  assert.equal(run(sb, 'window.__saved || 0'), 1, 'CTA профиля нажимает существующую #adm-profile-save');
  // на мобиле .cab-ui не добавляется (остаются прежние мобильные стили)
  const mTab = makeEl('tab-m', { attrs: { 'data-cab-tab': 'staff' } });
  const mFrame = makeEl('mframe', { q: { '[data-cab-tab]': [mTab], '[data-cab-act]': [] } });
  const mShell = makeEl('mshell', { cls: 'admin-form-shell' });
  mFrame.parentElement = mShell;
  const mScreen = makeEl('admin-cabinet-settings-screen', { cls: 'screen', q: { '[data-cab-frame]': mFrame } });
  const sbM = loadHelper({
    docs: { 'admin-cabinet-settings-screen': mScreen, 'admin-cabinet-settings-btn': gear },
    qa: { '.admin-nav-item[data-nav]': [] },
    globals: { matchMedia: () => ({ matches: false }), currentOwnCompany: () => ({ name: 'X' }) },
  });
  sbM.cabinetFramePaint({ screen: 'admin-cabinet-settings-screen', active: 'staff', meta: 'staff' });
  assert.equal(mShell.classList.contains('cab-ui'), false, 'мобила: .cab-ui не добавляется — прежние мобильные стили');
  assert.equal(mScreen.classList.contains('cab-mode'), true, 'мобила: .cab-mode (скрывает каркас)');
}

/* =========================================================================
   9. «Свой автопарк»: добавить машину/водителя/тариф — через существующие кнопки
   ========================================================================= */
{
  const calls = [];
  const vehBtn = makeEl('own-veh-add-open');
  vehBtn.onclick = () => calls.push('veh-add');
  const finBtn = makeEl('fin-save');
  finBtn.onclick = () => calls.push('fin-save');
  const drvName = makeEl('own-drv-name');
  const coNew = makeEl('co-new');
  coNew.onclick = () => calls.push('co-new');
  const cpNew = makeEl('cab-cp-new');
  cpNew.onclick = () => calls.push('cp-new');
  const finTile = makeEl('fin-tile');
  finTile.onclick = () => calls.push('fin-tile');
  const sb = loadHelper({
    docs: { 'own-veh-add-open': vehBtn, 'fin-save': finBtn, 'own-drv-name': drvName, 'co-new': coNew, 'cab-cp-new': cpNew },
    q: { '#cabinet-settings-form [data-cat-from-cab="finance"]': finTile },
    globals: { armadaAlert: (o) => calls.push('alert:' + o.title), catalogTab: 'finance', fleetVehAddFormOpen: false },
  });
  sb.cabinetFrameFleetAdd();
  assert.deepEqual(calls, ['veh-add'], 'CTA «Добавить машину» нажимает существующую кнопку добавления');
  calls.length = 0;
  // на вкладке «Тариф» — существующая кнопка «Сохранить тариф»
  Array.from(sb.cabinetFrameActionsForCabinet('fleet')).find((a) => a.label === 'Тариф').onClick();
  assert.deepEqual(calls, ['fin-tile'], 'плитка «Тариф» в старом экране парка ведёт в каталог тарифа');
  calls.length = 0;
  sb.cabinetFrameActionsForCabinet('counterparties').find((a) => a.label === 'Добавить контрагента').onClick();
  assert.deepEqual(calls, ['cp-new'], 'CTA «Добавить контрагента» нажимает существующую кнопку');
  calls.length = 0;
  sb.cabinetFrameActionsForCabinet('billing').find((a) => a.label === 'Продлить тариф').onClick();
  assert.deepEqual(calls, ['alert:Продлить тариф'], 'CTA «Продлить тариф» — подсказка про менеджера (без выдуманной оплаты)');
}

console.log('cabinet-unified-frame.test.mjs: ok');
