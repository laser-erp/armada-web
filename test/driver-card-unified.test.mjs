/**
 * task-48: карточка водителя/сотрудника в едином стиле Варианта 1 + активный пункт меню «Сотрудники».
 * Проверяем: разметку/index (ID и обработчики сохранены), единый каркас/сетку/стили, синхронизацию меню
 * (из кабинета — «Сотрудники», с «Рабочего стола» — «Рабочий стол»), возврат «Назад» в «Сотрудники».
 */
import assert from 'node:assert/strict';
import { readWebFile } from './html-dom-lite.mjs';

const html = readWebFile('index.html');
const cardJs = readWebFile('cabinets/tk/roles/logist/blocks/driver-card/logist-driver-card.js');
const helpersJs = readWebFile('cabinets/tk/roles/logist/blocks/driver-card/logist-driver-card-helpers.js');
const syncJs = readWebFile('cabinets/tk/admin/admin-maybe-notify-admin-inbox-updates.js');
const frameJs = readWebFile('core/cabinet-frame/cabinet-frame.js');
const vehicleJs = readWebFile('cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-card.js');
const vehicleWireJs = readWebFile('cabinets/tk/roles/logist/blocks/fleet-assign/vehicle-card/lvc-wire-1.js');
const css = readWebFile('redesign-cabinet-unified.css');

// --- index: разметка карточки (все ID на месте) ---
assert.match(html, /<div id="admin-driver-card" class="screen adm-entity-card-v2 cab-entity-screen cab-ui">/, 'index: #admin-driver-card в едином каркасе cab-ui');
assert.match(html, /<header class="drv-page-head">[\s\S]*?id="drv-card-back"[\s\S]*?drv-eyebrow[\s\S]*?id="drv-card-company"[\s\S]*?id="drv-card-title"[\s\S]*?id="drv-card-sub"/, 'index: шапка-страница (назад, eyebrow, компания, H1, подзаголовок)');
assert.match(html, /<div class="admin-form-scroll" id="driver-card-form"><\/div>/, 'index: форма карточки');
assert.match(html, /<div class="admin-form-actions" id="driver-card-actions">[\s\S]*?id="drv-card-ok"[\s\S]*?id="dc-save"[\s\S]*?id="dc-invite"[\s\S]*?id="dc-delete"/, 'index: футер с Сохранить/Ссылка/Удалить сохранён');
assert.ok(html.includes('class="primary cab-btn cab-btn-primary" id="dc-save"'), 'index: «Сохранить» — primary в стиле кабинета');
assert.ok(html.includes('class="secondary danger-text cab-btn cab-btn-outline drv-danger" id="dc-delete"'), 'index: «Удалить из фирмы» — danger-secondary');

// --- openDriverCard: меню, происхождение, шапка, карточки, возврат ---
assert.match(cardJs, /state\._driverCardFrom=prevWasCab\?'cabinet':'main'/, 'openDriverCard: запоминает, откуда открыта карточка');
assert.match(cardJs, /cabinetFrameNoteEntityCard\('cab:staff'\)/, 'openDriverCard: из кабинета помечает раздел «Сотрудники»');
assert.match(cardJs, /cabinetFrameMarkNav\('staff'/, 'openDriverCard: активный пункт/шестерёнка — «Сотрудники»');
assert.match(cardJs, /if\(inCabinet&&typeof openCabinetSettings==='function'\)\{ openCabinetSettings\('staff'\); return; \}/, 'openDriverCard: «Назад» из кабинета возвращает в «Сотрудники»');
assert.match(cardJs, /class="cab-card drv-section"/, 'openDriverCard: секции — белые карточки cab-card');
assert.match(cardJs, /class="drv-grid"/, 'openDriverCard: 2-колоночная сетка');
for (const t of ['Основное', 'Водительское удостоверение', 'Паспорт', 'Для заявок']) {
  assert.ok(cardJs.includes(`>${t}</h2>`), `openDriverCard: секция «${t}»`);
}
assert.match(cardJs, /id="drv-card-warn-slot"/, 'openDriverCard: компактный слот «Для заявок»');
assert.match(cardJs, /class="drv-photo-pair"/, 'openDriverCard: сканы парами в 2 колонки');
assert.match(cardJs, /drv-card-sub/, 'openDriverCard: подзаголовок «Компания: … · ID/телефон»');
// все поля/ID сохранены
for (const id of ['dc-phone','dc-pin','dc-pct','dc-ex','dc-lic-num','dc-lic-at','dc-pass-ser','dc-pass-num','dc-pass-by','dc-pass-at','dc-birth']) {
  assert.ok(cardJs.includes(`id="${id}"`), `openDriverCard: поле #${id} сохранено`);
}
assert.match(cardJs, /driverCardPayrollHtml\(d\)/, 'openDriverCard: блок «Оплата водителя» сохранён');
for (const id of ['dc-lic-front','dc-lic-back','dc-pass-photo','dc-pass-reg']) {
  assert.ok(cardJs.includes(`'${id}'`), `openDriverCard: поле #${id} (скан) сохранено`);
}
assert.match(cardJs, /bindPhoto\('dc-lic-front'/, 'openDriverCard: загрузка сканов ВУ сохранена');
assert.match(cardJs, /bindPhoto\('dc-pass-reg'/, 'openDriverCard: загрузка скана прописки сохранена');
assert.match(cardJs, /createDriverInvite\(cardKey\)/, 'openDriverCard: ссылка водителю сохранена');
assert.match(cardJs, /armadaDeleteFleetItemOrAlert\('drivers'/, 'openDriverCard: удаление водителя сохранено');

// --- helpers: «Для заявок» обновляется в слоте; фото-поля ---
assert.match(helpersJs, /const slot=\$\('drv-card-warn-slot'\)/, 'helpers: предупреждение рисуется в слоте');
assert.match(helpersJs, /drv-ready/, 'helpers: «всё заполнено» вместо пустоты');
assert.match(helpersJs, /class="drv-field drv-photo-field"/, 'helpers: фото-поля в единой сетке');

// --- syncAdminNav: карточка из кабинета не сбрасывает меню на «Рабочий стол» ---
assert.match(syncJs, /#admin-driver-card\.show, #admin-vehicle-card\.show/, 'syncAdminNav: учитывает карточки водителя/ТС');
assert.match(syncJs, /const cabOverlay=cabBaseOverlay\|\|\(onEntityCard&&!!cabNavRaw\)/, 'syncAdminNav: из кабинета — активен раздел, с «Рабочего стола» — «Рабочий стол»');
assert.match(frameJs, /function cabinetFrameNoteEntityCard\(nav\)/, 'cabinet-frame: helper запоминает раздел для карточки-сущности');
assert.match(vehicleJs, /cabinetFrameNoteEntityCard\('cab:fleet'\)/, 'openVehicleCard: из «Своего автопарка» активен «Свой автопарк»');
assert.match(vehicleWireJs, /cabinetFrameMarkNav\('fleet'/, 'openVehicleCard: активный пункт/шестерёнка — «Свой автопарк»');

// --- CSS: единый стиль + адаптив ---
assert.match(css, /#admin-driver-card\.cab-entity-screen\{[\s\S]*?font-family:'Onest'/, 'CSS: Onest в карточке');
assert.match(css, /#admin-driver-card \.drv-grid\{[^}]*grid-template-columns:minmax\(0,1\.55fr\) minmax\(0,1fr\)/, 'CSS: 2 колонки на ПК');
assert.match(css, /#admin-driver-card \.drv-fields\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, 'CSS: поля в 2 колонки');
assert.match(css, /#admin-driver-card \.drv-card-warn\{[\s\S]*?border-radius:10px/, 'CSS: компактный блок «Заполните для заявок»');
assert.match(css, /#admin-driver-card \.drv-card-warn ul\{[^}]*columns:2/, 'CSS: чек-лист в 2 колонки (не простыня)');
assert.match(css, /#admin-driver-card #driver-card-actions\{[\s\S]*?position:sticky;bottom:0/, 'CSS: sticky-футер');
assert.match(css, /#admin-driver-card #driver-card-actions \.drv-danger\{[^}]*color:#B92126/, 'CSS: danger-secondary для удаления');
assert.match(css, /body:has\(#admin-driver-card\.show\) #admin \.admin-topbar-cab-crumb/, 'CSS: крошка «Рабочий стол / Кабинет» на карточке');
assert.match(css, /@media \(min-width:800px\)\{[\s\S]*?#admin-driver-card\.cab-entity-screen\{[\s\S]*?top:var\(--cab-topbar-h,56px\)/, 'CSS: на ПК карточка — оверлей под топбаром');
assert.match(css, /@media \(max-width:799px\)\{[\s\S]*?#admin-driver-card \.drv-grid\{grid-template-columns:1fr[;}]/, 'CSS: мобила — одна колонка');
assert.match(css, /@media \(max-width:799px\)\{[\s\S]*?#admin-driver-card #driver-card-actions\{[\s\S]*?flex-direction:column/, 'CSS: мобила — кнопки в столбик');
assert.match(css, /#admin-driver-card #dc-pay-section\{[\s\S]*?border-radius:14px/, 'CSS: блок оплаты — карточка 14px');
console.log('driver-card-unified: ok');
