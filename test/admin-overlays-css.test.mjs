/**
 * CSS-якоря фикса оверлеев админки (16.12, 08_регрессия_show.md):
 *  - оверлеи admin-* выше шапки #admin (.admin-topbar z-index:120), но ниже модалок (1200+);
 *  - #admin и #admin-pin не попадают под правила оверлеев;
 *  - непрозрачный фон admin-экранов (16.12, фиксы по ревью 3д): плоский фон только у 10 экранов без своего
 *    root-фона (8 плоских + fallback для .adm-profile-ui-v2/.adm-docs-ui-v2 без темы); градиенты
 *    #admin-create/detail/claim/catalogs/activity/connect-leads/social/vehicle-card и sheet-фоны profile/docs
 *    в теме не перебиваются; фоновых правил с [id^="admin-"] больше нет.
 */
import assert from 'node:assert/strict';
import { readWebFile, scanHtml } from './html-dom-lite.mjs';

const entry = readWebFile('entry.css');
const theme = readWebFile('redesign-light.css');
const styles = readWebFile('styles.css');
const { screens } = scanHtml(readWebFile('index.html'));

const norm = (s) => s.replace(/\s+/g, ' ');

/** Все CSS-правила из текста: { selector, body }. Простой разбор без вложенных @media (селекторы @media не нам). */
function rules(css) {
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const sel = norm(m[1]).trim();
    if (!sel || sel.startsWith('@')) continue;
    out.push({ selector: sel, body: norm(m[2]) });
  }
  return out;
}

// Комментарии вырезаем: в них упоминаются id (градиентные/тематические), иначе они попадут в selector.
const entryRules = rules(entry.replace(/\/\*[\s\S]*?\*\//g, ''));
const adminOverlayRules = entryRules.filter((r) => /\[id\^="admin-"\]/.test(r.selector));

// 1) z-index оверлеев: 130 (> шапки 120, < модалок 1200+)
const zRules = adminOverlayRules.filter((r) => /z-index\s*:/.test(r.body));
assert.ok(zRules.length >= 1, 'entry.css: должно быть правило z-index для оверлеев admin-*');
const overlayZ = Math.max(...zRules.map((r) => Number((r.body.match(/z-index\s*:\s*(\d+)/) || [])[1])));
const topbarZ = Number((theme.match(/#admin \.admin-topbar\s*\{[^}]*z-index\s*:\s*(\d+)/) || [])[1]);
assert.equal(topbarZ, 120, 'redesign-light.css: .admin-topbar z-index:120 (якорь)');
assert.ok(overlayZ > topbarZ, `z-index оверлеев (${overlayZ}) должен быть выше шапки #admin (${topbarZ})`);
const assignModalZ = Number((theme.match(/\.kanban-assign-overlay\s*\{[^}]*z-index\s*:\s*(\d+)/) || [])[1]);
const confirmZ = Number((styles.match(/\.armada-confirm-overlay\s*\{[^}]*z-index\s*:\s*(\d+)/) || [])[1]);
assert.ok(assignModalZ > overlayZ, `модалка назначения (z=${assignModalZ}) должна остаться выше оверлеев (z=${overlayZ})`);
assert.ok(confirmZ > overlayZ, `armada-confirm (z=${confirmZ}) должна остаться выше оверлеев (z=${overlayZ})`);

// 2) Селекторы оверлеев не должны затрагивать #admin и #admin-pin.
const adminPin = screens.find((s) => s.id === 'admin-pin');
assert.ok(adminPin, 'index.html: #admin-pin найден');
for (const r of adminOverlayRules) {
  assert.match(r.selector, /:not\(#admin\)/, `правило для admin-* должно исключать #admin: ${r.selector}`);
  // #admin-pin — экран входа: он не должен матчиться правилом оверлея.
  const excludesByClass = /:not\(#admin-pin\)/.test(r.selector);
  const excludesByParent = /\bbody\s*>\s*\.screen/.test(r.selector) && adminPin.parent !== 'body';
  assert.ok(
    excludesByClass || excludesByParent,
    `правило "${r.selector}" не должно матчить #admin-pin (сейчас parent=${adminPin.parent}); добавьте :not(#admin-pin)`
  );
}

// 3) Непрозрачный фон admin-экранов: суженное правило (только entry-режим, только 10 экранов без своего фона).
//    Градиенты create/detail/claim/catalogs/activity/connect-leads/social/vehicle-card и sheet-фоны profile/docs
//    не перебиваются; фоновых правил с [id^="admin-"] (широкого перекрытия) больше нет.
const FLAT_IDS = ['admin-cabinet-settings-screen', 'admin-billing-screen', 'admin-entitlements-screen', 'admin-links-screen',
  'admin-debts-screen', 'admin-runs-screen', 'admin-plans-screen', 'admin-driver-card'];
const THEME_IDS = ['admin-profile-screen', 'admin-docs-screen'];
const GRADIENT_IDS = ['admin-create', 'admin-detail', 'admin-claim', 'admin-catalogs-screen', 'admin-activity-screen',
  'admin-connect-leads-screen', 'admin-social-screen', 'admin-vehicle-card', 'admin'];
assert.ok(!adminOverlayRules.some((r) => /background\s*:/.test(r.body)), 'entry.css: широкого фона для [id^="admin-"] нет');
const bgRules = entryRules.filter((r) => /background\s*:\s*var\(--bg0/.test(r.body));
assert.ok(bgRules.length >= 2, 'entry.css: правила непрозрачного фона admin-экранов есть');
for (const r of bgRules) assert.match(r.selector, /(html\[data-armada-entry\]|body\.entry-page)/, 'фон admin-экранов только в entry-режиме: ' + r.selector);
const flatSel = bgRules.filter((r) => /:is\(/.test(r.selector) && !/not\(\[data-armada-theme\]\)/.test(r.selector)).map((r) => r.selector).join(' ');
const fallbackSel = bgRules.filter((r) => /:is\(/.test(r.selector) && /not\(\[data-armada-theme\]\)/.test(r.selector)).map((r) => r.selector).join(' ');
assert.ok(flatSel && fallbackSel, 'entry.css: плоский фон + fallback profile/docs без темы');
const hasId = (sel, id) => new RegExp('#' + id + '(?![a-z0-9-])').test(sel);
for (const id of FLAT_IDS) assert.ok(hasId(flatSel, id), `непрозрачность сохранена: #${id}`);
for (const id of THEME_IDS) {
  assert.ok(hasId(fallbackSel, id), `fallback без темы: #${id}`);
  assert.ok(!hasId(flatSel, id), `#${id} не перебивается плоским фоном в теме`);
}
for (const id of GRADIENT_IDS) assert.ok(!hasId(flatSel, id) && !hasId(fallbackSel, id), `#${id} не перебивается плоским фоном`);
// Градиенты/тематические фоны на месте (styles.css / redesign-*.css), entry.css их не перебивает.
assert.match(styles, /#admin-create,#admin-detail,#admin-claim\{background:linear-gradient\(180deg,#F3F4F6 0%,var\(--bg0\) 42%\)\}/, 'градиент create/detail/claim сохранён');
assert.match(styles, /#admin-catalogs-screen,#admin-activity-screen,#admin-connect-leads-screen,#admin-social-screen,#admin-vehicle-card\{\s*background:linear-gradient\(180deg,#F3F4F6 0%,var\(--bg0\) 42%\)/, 'градиент catalogs/activity/connect/social/vehicle сохранён');
assert.match(readWebFile('redesign-profile.css'), /html\[data-armada-theme\] #admin-profile-screen\.adm-profile-ui-v2\{[\s\S]*?background:var\(--prof-sheet\)/, 'sheet-фон profile в теме сохранён');
assert.match(readWebFile('redesign-docs.css'), /html\[data-armada-theme\] #admin-docs-screen\.adm-docs-ui-v2\{[\s\S]*?background:var\(--docs-sheet\)/, 'sheet-фон docs в теме сохранён');

console.log(
  `admin-overlays-css.test.mjs: ok (overlay z=${overlayZ}, topbar z=${topbarZ}, modal z=${assignModalZ}/${confirmZ}, правил admin-*: ${adminOverlayRules.length})`
);
