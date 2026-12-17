/**
 * 16.12 (фиксы по ревью, 3д): непрозрачный фон admin-экранов в entry-режиме.
 * Правило сужено до `html[data-armada-entry]` / `body.entry-page` и только для экранов без своего root-фона:
 *  - 8 экранов без фона (Сотрудники/настройки кабинета, Долги, Ссылки, Ход работы, Планы, Тарифы, Модули, карточка водителя)
 *    получают var(--bg0);
 *  - #admin-profile-screen / #admin-docs-screen получают fallback только БЕЗ темы (в теме — --prof-sheet/--docs-sheet);
 *  - градиенты #admin-create/#admin-detail/#admin-claim/#admin-catalogs/#admin-activity/#admin-connect-leads/
 *    #admin-social/#admin-vehicle-card и фон #admin не перебиваются;
 *  - не-scoped `body > .screen[id^="admin-"]` больше нет; экраны — прямые дети #shell (фикс лишнего </div>),
 *    поэтому селекторы фона/сдвига — `#shell > .screen…` (после 16.12 DOM-фикса).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, 'web-preview', f), 'utf8');
const entryCss = read('entry.css');
const stylesCss = read('styles.css');
const profileCss = read('redesign-profile.css');
const docsCss = read('redesign-docs.css');

// Плоский фон: 8 экранов без собственного root-фона
const FLAT_IDS = [
  'admin-cabinet-settings-screen', 'admin-billing-screen', 'admin-entitlements-screen', 'admin-links-screen',
  'admin-debts-screen', 'admin-runs-screen', 'admin-plans-screen', 'admin-driver-card',
];
// Тематические фоны: fallback только без темы
const THEME_IDS = ['admin-profile-screen', 'admin-docs-screen'];
// Градиентные/непрозрачные сами по себе — их плоским фоном не перебиваем
const GRADIENT_IDS = ['admin-create', 'admin-detail', 'admin-claim', 'admin-catalogs-screen', 'admin-activity-screen',
  'admin-connect-leads-screen', 'admin-social-screen', 'admin-vehicle-card', 'admin'];

// Грубый разбор правил entry.css (без комментариев, иначе в selector попадает текст комментария): selector{body}
const entryNoComments = entryCss.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...entryNoComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].replace(/\s+/g, ' ').trim(), body: m[2] }));
const bgRules = rules.filter((r) => /background\s*:\s*var\(--bg0/.test(r.body));
assert.ok(bgRules.length >= 2, 'в entry.css есть правила непрозрачного фона');

// Фон admin-экранов — только в entry-режиме (не-scoped body > .screen[id^=admin-] с background быть не должно;
// не-scoped left:220px в @media — это отдельное правило сдвига, его не трогаем)
assert.ok(!/html\[data-armada-entry\]\s+body\s*>\s*\.screen\[id\^="admin-"\]/.test(entryNoComments), 'широкого правила id^=admin- больше нет');
assert.ok(!/body\s*>\s*\.screen/.test(entryNoComments), 'entry.css: body > .screen больше не используется (экраны в #shell)');
for (const r of bgRules) {
  assert.match(r.selector, /(html\[data-armada-entry\]|body\.entry-page)/, 'фон admin-экранов только в entry-режиме: ' + r.selector);
  assert.ok(!/^body\s*>\s*\.screen\[id\^="admin-"\]/.test(r.selector), 'нет не-scoped фона body > .screen[id^=admin-]');
}
for (const r of bgRules) {
  for (const g of GRADIENT_IDS) {
    assert.ok(!new RegExp('#' + g + '(?![a-z0-9-])').test(r.selector), `градиентный/непрозрачный #${g} не перебивается плоским фоном`);
  }
}
const flatSelectors = bgRules.filter((r) => /:is\(/.test(r.selector) && !/not\(\[data-armada-theme\]\)/.test(r.selector)).map((r) => r.selector).join('\n');
const fallbackSelectors = bgRules.filter((r) => /:is\(/.test(r.selector) && /not\(\[data-armada-theme\]\)/.test(r.selector)).map((r) => r.selector).join('\n');
assert.ok(flatSelectors, 'есть правило для 8 плоских экранов');
assert.ok(fallbackSelectors, 'есть fallback для profile/docs без темы');

// Все 8 плоских экранов покрыты в обоих entry-контекстах
for (const id of FLAT_IDS) {
  assert.ok(flatSelectors.includes('#' + id), `плоский фон: #${id}`);
}
assert.match(flatSelectors, /html\[data-armada-entry\] #shell > \.screen:is\(/, 'плоский фон в html[data-armada-entry]');
assert.match(flatSelectors, /body\.entry-page #shell > \.screen:is\(/, 'плоский фон при body.entry-page');
// 2 тематических экрана — только fallback без темы
for (const id of THEME_IDS) {
  assert.ok(fallbackSelectors.includes('#' + id), `fallback без темы: #${id}`);
  assert.ok(!flatSelectors.includes('#' + id), `#${id} не перебивается плоским фоном в теме`);
}
assert.match(fallbackSelectors, /html\[data-armada-entry\]:not\(\[data-armada-theme\]\) #shell > \.screen:is\(/, 'fallback: entry без темы');
assert.match(fallbackSelectors, /html:not\(\[data-armada-theme\]\) body\.entry-page #shell > \.screen:is\(/, 'fallback: body.entry-page без темы');

// Все 10 ранее прозрачных экранов покрыты
assert.equal(new Set([...FLAT_IDS, ...THEME_IDS]).size, 10, '10 прозрачных экранов');
for (const id of [...FLAT_IDS, ...THEME_IDS]) {
  assert.ok(flatSelectors.includes('#' + id) || fallbackSelectors.includes('#' + id), `непрозрачность сохранена: #${id}`);
}

// Градиенты и тематические фоны на месте (их не перебиваем)
assert.match(stylesCss, /#admin-create,#admin-detail,#admin-claim\{background:linear-gradient\(180deg,#F3F4F6 0%,var\(--bg0\) 42%\)\}/, 'градиент create/detail/claim сохранён');
assert.match(stylesCss, /#admin-catalogs-screen,#admin-activity-screen,#admin-connect-leads-screen,#admin-social-screen,#admin-vehicle-card\{\s*background:linear-gradient\(180deg,#F3F4F6 0%,var\(--bg0\) 42%\)/, 'градиент catalogs/activity/connect/social/vehicle сохранён');
assert.match(profileCss, /html\[data-armada-theme\] #admin-profile-screen\.adm-profile-ui-v2\{[\s\S]*?background:var\(--prof-sheet\)/, 'тематический фон profile сохранён');
assert.match(docsCss, /html\[data-armada-theme\] #admin-docs-screen\.adm-docs-ui-v2\{[\s\S]*?background:var\(--docs-sheet\)/, 'тематический фон docs сохранён');
assert.match(stylesCss, /#admin\{background:var\(--bg0\)\}/, '#admin остаётся непрозрачным');
// В entry.css больше нет переопределения фона каталогов
assert.ok(!/#admin-catalogs-screen[^{]*\{[^}]*background/.test(entryNoComments), 'фон каталогов не переопределяется в entry.css');
// Сдвиг вправо от сайдбара на десктопе сохранён
assert.match(entryNoComments, /@media \(min-width:800px\)\{[\s\S]*#shell > \.screen\[id\^="admin-"\]:not\(#admin\):not\(#admin-pin\)\{left:220px\}/, 'left:220px сохранён (только оверлеи, не #admin/#admin-pin)');

console.log('admin-screens-opaque-bg.test.mjs ok');
