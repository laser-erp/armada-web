/**
 * 25.12: самодельные экраны /a «Топливо», «Сверка дня», «Задачи» (dc-*):
 *  - в entry-режиме .screen прозрачный (entry.css), поэтому у экранов свой непрозрачный фон var(--bg0);
 *  - .dc-shell растягивается до max-width и центрируется, а не сжимается в узкую колонку (auto-margin во flex);
 *  - карточки/текст/чипсы/границы — цвета темы, а не светлые константы;
 *  - при открытии меню закрывается (closeAdminSidebar), у «Сверки дня» нет inline-цветов.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, 'web-preview', f), 'utf8');
const css = read('styles.part-20-day-check.css');
const fuel = read('fuel/fuel-screen.js');
const day = read('day-check/day-check.js');
const tasks = read('tasks/tasks-screen.js');

const IDS = ['admin-fuel-screen', 'admin-day-check-screen', 'admin-tasks-screen'];

// 1. Ширина: dc-shell не сжимается в колонку
assert.match(css, /\.dc-ui \.dc-shell\{[^}]*width:100%[^}]*max-width:760px/, '.dc-shell: width:100% + max-width:760px');

// 2. Непрозрачный фон каждого экрана (id выше специфичности html[data-armada-entry] .screen)
const bgRule = css.match(/^([^{}\n]*)\{background:var\(--bg0[^}]*\}/m);
assert.ok(bgRule, 'есть правило фона var(--bg0) для экранов');
for (const id of IDS) {
  assert.ok(bgRule[1].includes('#' + id), `фон экрана #${id}`);
  assert.ok(!/html\[[^\]]+\]\s/.test(bgRule[1]), `фон #${id} не завязан на entry-режим (иначе прозрачный .screen победит)`);
}

// 3. Карточки, текст, чипсы, границы — из темы
for (const v of ['--surface', '--text', '--border', '--muted', '--accent']) {
  assert.ok(css.includes('var(' + v), `цвета темы используют ${v}`);
}
for (const id of IDS) {
  assert.ok(css.includes('#' + id), `экран #${id} участвует в теме`);
}
assert.match(css, /\.dc-card\{background:var\(--surface/, '.dc-card: фон из темы');
assert.match(css, /\.dc-chip\.on\{background:var\(--accent/, '.dc-chip.on: акцент из темы');
assert.match(css, /\.dc-chip\{background:var\(--surface/, '.dc-chip: фон из темы');

// 4. Тёмная тема: статусные цвета из темы
assert.match(css, /html\[data-armada-theme-dark="1"\][^{]*\.dc-flag[^{]*\{color:var\(--success/, 'тёмная тема: dc-flag из темы');
assert.match(css, /html\[data-armada-theme-dark="1"\][^{]*\.dc-baditem[^{]*\{color:var\(--danger/, 'тёмная тема: dc-baditem из темы');

// 5. JS: меню закрывается при открытии, как в «Задачах»
assert.match(tasks, /function openAdminTasks\(\)[\s\S]*?closeAdminSidebar/, 'Задачи закрывают меню');
assert.match(fuel, /function openAdminFuelScreen\(\)[\s\S]*?closeAdminSidebar/, 'Топливо закрывает меню');
assert.match(day, /function openAdminDayCheck\(\)[\s\S]*?closeAdminSidebar/, 'Сверка дня закрывает меню');

// 6. «Сверка дня»: без inline-цветов, статус классами (читаемость в тёмной теме)
assert.ok(!/style="color:/.test(day), 'в «Сверке дня» нет inline-цветов');
assert.match(day, /dc-chk-ok|dc-chk-bad/, 'статусы «Сверки дня» — классами');
assert.match(css, /\.dc-chkrow b\.dc-chk-ok\{color:#1B6B3F\}/, 'светлая тема: зелёный как было');
assert.match(css, /\.dc-chkrow b\.dc-chk-bad\{color:#b3261e\}/, 'светлая тема: красный как было');

// 7. Шапка с «← Назад» у обоих экранов
for (const [name, src, id] of [['Топливо', fuel, 'fuel-back'], ['Сверка дня', day, 'daycheck-back']]) {
  assert.ok(src.includes('← Назад'), `${name}: кнопка «← Назад»`);
  assert.ok(src.includes(`id="${id}"`), `${name}: id кнопки ${id}`);
}

console.log('dc-screens-theme.test.mjs ok');
