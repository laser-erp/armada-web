/**
 * Структура index.html после фикса лишнего </div> (1c34e8e7, 16.12):
 *  - баланс <div>/</div> и отсутствие незакрытых тегов;
 *  - все 30 .screen — прямые дети #shell (.phone), включая #admin, 19 admin-*-оверлеев и #driver
 *    (иначе старый show()/CSS-сдвиг/фон снова развалятся — см. 08_регрессия_show.md R1);
 *  - /z «Новая заявка»: чек-лист снова в .cust-form-layout, блоки-шаги — в .cust-form-blocks,
 *    поля «Адреса выгрузки» — в том же .cust-form-block-body, что и загрузка; вкладки — в #cust-portal-scroll.
 */
import assert from 'node:assert/strict';
import { readWebFile, scanHtml } from './html-dom-lite.mjs';

const html = readWebFile('index.html');
const { screens, nodes, elements, divOpen, divClose, unclosed } = scanHtml(html);
const hasCls = (n, c) => !!n && String(n.cls || '').split(/\s+/).includes(c);
const closest = (n, pred) => {
  let p = n;
  while (p) {
    if (pred(p)) return p;
    p = p.parent;
  }
  return null;
};

// 1) Баланс тегов: 390 <div> / 390 </div> (было 390/391 — лишний </div> на месте #cust-shipper-fields).
assert.equal(
  divOpen,
  divClose,
  `index.html: <div> (${divOpen}) != </div> (${divClose}) — лишний/недостающий </div> (см. 08_регрессия_show.md R1)`
);
assert.equal(unclosed.length, 0, `index.html: незакрытые теги: ${unclosed.map((n) => n.tag).join(', ')}`);

// 2) Все .screen — прямые дети #shell (.phone); в body .screen-экранов нет.
assert.equal(screens.length, 30, 'index.html: 30 .screen (+ #admin-pay-calendar-screen, task-42)');
const stray = screens.filter((s) => s.parentId !== 'shell');
assert.deepEqual(
  stray.map((s) => `${s.id}→${s.parent}`),
  [],
  'все .screen должны быть прямыми детьми #shell (иначе старый show(), left:220 и непрозрачный фон ломаются)'
);
assert.equal(elements.get('shell')?.parentTag, 'body', '#shell — прямой ребёнок body');
assert.equal(elements.get('admin')?.parentId, 'shell', '#admin внутри #shell');
assert.equal(elements.get('driver')?.parentId, 'shell', '#driver внутри #shell');
assert.equal(elements.get('admin-pin')?.parentId, 'shell', '#admin-pin внутри #shell');
// Модалка супер-админа остаётся в body (не .screen, не должна уезжать в #shell).
assert.equal(elements.get('admin-super-elevate-modal')?.parentTag, 'body', '#admin-super-elevate-modal — в body');

// 3) /z «Новая заявка»: чек-лист — снова правая колонка .cust-form-layout (а не блок под формой).
const checklist = elements.get('cust-form-checklist');
assert.ok(checklist, 'index.html: #cust-form-checklist');
assert.ok(hasCls(checklist.parent, 'cust-form-layout'), 'чек-лист должен быть внутри .cust-form-layout (правая колонка 232px)');
assert.ok(closest(checklist, (p) => p.id === 'cust-form-panel'), 'чек-лист в #cust-form-panel');
assert.ok(
  closest(elements.get('cust-checklist-submit'), (p) => p.id === 'cust-form-checklist'),
  'кнопка #cust-checklist-submit — внутри #cust-form-checklist (без дубля «Отправить заявку» внизу)'
);

// 4) Блоки-шаги формы — внутри .cust-form-blocks (зазор 12px, карточки не слипаются).
const stepBlocks = nodes.filter((n) => hasCls(n, 'cust-form-block') && n.attrs['data-cust-step']);
const stepIds = stepBlocks.map((n) => n.attrs['data-cust-step']).sort();
assert.deepEqual(stepIds, ['cargo', 'consignee', 'route', 'terms', 'transport', 'vehicle'], '/z: 6 блоков-шагов');
for (const blk of stepBlocks) {
  assert.ok(
    closest(blk, (p) => hasCls(p, 'cust-form-blocks')),
    `блок «${blk.attrs['data-cust-step']}» вне .cust-form-blocks (должен быть внутри, иначе зазоры 0–2px)`
  );
}
// .cust-form-main и .cust-form-blocks — внутри .cust-form-layout (двухколоночная раскладка).
const main = nodes.find((n) => hasCls(n, 'cust-form-main'));
const blocks = nodes.find((n) => hasCls(n, 'cust-form-blocks'));
assert.ok(main && closest(main, (p) => hasCls(p, 'cust-form-layout')), '.cust-form-main внутри .cust-form-layout');
assert.ok(blocks && closest(blocks, (p) => hasCls(p, 'cust-form-main')), '.cust-form-blocks внутри .cust-form-main');

// 5) Поля «Маршрута»: выгрузка, контакты, карта и тип перевозки — в том же .cust-form-block-body, что и загрузка.
const bodyOf = (id) => {
  const n = elements.get(id);
  assert.ok(n, `index.html: #${id}`);
  const b = closest(n, (p) => hasCls(p, 'cust-form-block-body'));
  assert.ok(b, `#${id} вне .cust-form-block-body (потеряет padding/ширину, как в баге /z 16.12)`);
  return b;
};
const routeBody = bodyOf('cust-load');
for (const id of [
  'cust-load-note',
  'cust-shipper-fields',
  'cust-unload',
  'cust-unload-note',
  'cust-unloading-contact-name',
  'cust-unloading-contact-phone',
  'cust-unload-phone-same',
  'cust-route-map-wrap',
  'cust-trip-mode',
]) {
  assert.equal(bodyOf(id), routeBody, `#${id} должен быть в том же .cust-form-block-body, что и #cust-load`);
}
// «Грузополучатель» — в своём .cust-form-block-body.
assert.ok(
  closest(elements.get('cust-consignee-fields'), (p) => hasCls(p, 'cust-form-block-body')),
  '#cust-consignee-fields внутри .cust-form-block-body'
);

// 6) Вкладки /z — внутри #cust-portal-scroll (а не в admin-form-shell).
for (const id of ['cust-tab-new', 'cust-tab-docs', 'cust-tab-orders', 'cust-tab-profile', 'cust-tab-counterparties']) {
  assert.ok(
    closest(elements.get(id), (p) => p.id === 'cust-portal-scroll'),
    `#${id} должен быть внутри #cust-portal-scroll`
  );
}

console.log(
  `index-dom-structure.test.mjs: ok (div ${divOpen}/${divClose}, 29 .screen в #shell, /z: 6 блоков, чек-лист в layout)`
);
