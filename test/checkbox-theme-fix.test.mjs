/**
 * task-51: чекбоксы «Автопродление»/«ЭДО» (карточка договора) и «Биржа» (карточка водителя)
 * визуально не отмечены при checked=true. Причина — тематическое правило
 * `html[data-armada-theme] .row input` / `.admin-form-scroll input` в styles.css с шорткатом
 * `background` перекрывало `.check input:checked` (0,2,2 > 0,2,1) и сбрасывало галочку.
 * Проверяем, что checkbox/radio исключены из тематического правила, а галочка .check/.role-tog цела.
 */
import assert from 'node:assert/strict';
import { readWebFile } from './html-dom-lite.mjs';

const css = readWebFile('styles.css');
const bind = readWebFile('redesign-theme-bind.css');

// 1) В тематическом правиле inputs (styles.css) checkbox/radio исключены во всех контейнерах,
//    где встречаются чекбоксы (row, admin-form-scroll, form-grid, pin, auth-panel).
const rule = (css.match(/html\[data-armada-theme\] \.row input[^{]*\{[^}]*background:var\(--field\)[^}]*\}/) || [''])[0];
assert.ok(rule, 'styles.css: тематическое правило фона полей .row input существует');
for (const sel of ['html[data-armada-theme] .row input:not([type="checkbox"]):not([type="radio"])', 'html[data-armada-theme] .admin-form-scroll input:not([type="checkbox"]):not([type="radio"])', 'html[data-armada-theme] .form-grid input:not([type="checkbox"]):not([type="radio"])']) {
  assert.ok(rule.includes(sel), `styles.css: ${sel} исключает checkbox/radio`);
}
assert.ok(!/html\[data-armada-theme\] \.row input,/.test(css), 'styles.css: нет голого .row input в тематическом правиле (checkbox/radio не перекрашиваются)');
assert.ok(!/html\[data-armada-theme\] \.admin-form-scroll input,/.test(css), 'styles.css: нет голого .admin-form-scroll input в тематическом правиле');
assert.ok(!/html\[data-armada-theme\] \.admin-form-scroll input\{/.test(css), 'styles.css: нет отдельного правила .admin-form-scroll input без исключения');
assert.match(css, /html\[data-armada-theme\] \.auth-panel input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\)/, 'styles.css: auth-panel input тоже исключает checkbox/radio');

// 2) Галочка .check и .role-tog не потерялась: фон-акцент + белая SVG-галочка.
assert.match(css, /\.check input:checked\{[\s\S]*?background:var\(--accent\);[\s\S]*?background-image:url\("data:image\/svg\+xml/, 'styles.css: .check input:checked рисует акцент и галочку');
assert.match(css, /\.role-tog input:checked\{[\s\S]*?background:var\(--accent\);[\s\S]*?background-image:url\("data:image\/svg\+xml/, 'styles.css: .role-tog input:checked рисует акцент и галочку');
assert.match(css, /\.check input\{[\s\S]*?-webkit-appearance:none;appearance:none;[\s\S]*?background:#fff/, 'styles.css: базовый .check input — кастомный чекбокс на белом');
// Неотмеченный .check не должен получать фон поля/текста от тематического правила
assert.match(css, /\.check input:checked\{[\s\S]*?background-size:11px 11px;background-position:center;background-repeat:no-repeat/, 'styles.css: у галочки .check заданы размер/позиция');

// 3) Общий theme-bind уже исключает checkbox/radio — регрессия не вернётся оттуда.
assert.match(bind, /#admin input:not\(\[type=checkbox\]\):not\(\[type=radio\]\)/, 'redesign-theme-bind.css: #admin input исключает checkbox/radio');
assert.match(bind, /#driver input:not\(\[type=checkbox\]\):not\(\[type=radio\]\)/, 'redesign-theme-bind.css: #driver input исключает checkbox/radio');

// 4) Контрактная карточка и карточка водителя используют .check (а не голые input) для Автопродления/ЭДО/Биржи.
const contractJs = readWebFile('core/contracts-ui/contracts-ui-open-contract-editor.js');
const driverJs = readWebFile('cabinets/tk/roles/logist/blocks/driver-card/logist-driver-card.js');
assert.match(contractJs, /class="check"[^>]*><input type="checkbox" id="ctr-autorenew"/, 'contract-form: «Автопродление» — .check');
assert.match(contractJs, /class="check"[^>]*><input type="checkbox" id="ctr-edo"/, 'contract-form: «ЭДО» — .check');
assert.match(driverJs, /class="check drv-check"><input type="checkbox" id="dc-ex"/, 'driver-card: «Биржа» — .check');
console.log('checkbox-theme-fix: ok');
