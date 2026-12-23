/**
 * Единый стиль Варианта 1 для /o (частный перевозчик) и кабинетов медика/механика (task-33).
 * Проверяем статические якоря: каркас (тёмно-зелёный сайдбар, белый топбар, красный акцент,
 * карточки 14/#E2E2DE, Onest), сохранность id/обработчиков и модалки медосмотра/техконтроля.
 * Без staging/prod — только исходники.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const INDEX = read('index.html');
const CSS = read('redesign-cabinet-unified.css');
const MEDIC = read('cabinets/tk/roles/medic/blocks/compliance/medic-compliance.js')
  + read('cabinets/tk/roles/medic/blocks/compliance/medic-compliance-dialog.js');
const MECHANIC = read('cabinets/tk/roles/mechanic/blocks/compliance/mechanic-compliance.js');
const CORE = read('cabinets/tk/shared/staff/staff-cabinet-core.js');
const PROFILE = read('cabinets/tk/shared/staff/staff-cabinet-profile.js');
const BOARD = read('cabinets/tk/shared/admission/shift-admission-board.js');
const DEFECTS = read('core/shift-eto-review/shift-eto-re-shift-eto-defect-keys.js')
  + read('core/shift-eto-review/shift-eto-re-tech-review.js');
const WIRE = read('core/shift-eto-review/shift-eto-re-wire-shift-tech-review-overlay.js');
const P03 = read('cabinets/owner-driver/blocks/owner-driver-cabinet-part03.js');
const P02 = read('cabinets/owner-driver/blocks/owner-driver-cabinet-part02-views.js');
const P04 = read('cabinets/owner-driver/blocks/owner-driver-cabinet-part04-views.js');

/* ---------- 1. index.html: id и обработчики кабинетов staff сохранены ---------- */
{
  for (const id of ['staff-mechanic', 'staff-mechanic-user', 'staff-mechanic-profile', 'staff-mechanic-logout', 'staff-mechanic-body', 'staff-medical', 'staff-medical-user', 'staff-medical-profile', 'staff-medical-logout', 'staff-medical-body']) {
    assert.match(INDEX, new RegExp(`id="${id}"`), `index.html: сохранён #${id}`);
  }
  assert.match(INDEX, /data-staff-mech-tab="eto"/, 'index.html: вкладка «ЕТО и выпуск»');
  assert.match(INDEX, /data-staff-mech-tab="tech-journal"/, 'index.html: вкладка «Журнал техконтроля»');
  assert.match(INDEX, /data-staff-med-tab="shifts"/, 'index.html: вкладка «Водители на смене»');
  assert.match(INDEX, /data-staff-med-tab="med-journal"/, 'index.html: вкладка «Журнал медосмотров»');
  assert.match(INDEX, /id="staff-mechanic-kpi"/, 'index.html: KPI механика');
  assert.match(INDEX, /id="staff-medical-kpi"/, 'index.html: KPI медика');
  assert.match(INDEX, /class="staff-side" aria-label="Меню кабинета механика"/, 'index.html: сайдбар механика');
  assert.match(INDEX, /class="staff-side" aria-label="Меню кабинета медработника"/, 'index.html: сайдбар медика');
  assert.match(INDEX, /id="staff-mechanic-crumb"/, 'index.html: крошка механика');
  assert.match(INDEX, /id="staff-medical-crumb"/, 'index.html: крошка медика');
}

/* ---------- 2. CSS: каркас staff и /o, скоупы, акцент, мобила ---------- */
{
  assert.match(CSS, /#staff-medical\.show,#staff-mechanic\.show\{display:flex!important;flex-direction:row!important/, 'CSS: staff — каркас в строку');
  assert.match(CSS, /#staff-medical \.staff-side,#staff-mechanic \.staff-side\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 42%,#0D1F18 100%\)/, 'CSS: staff — тёмно-зелёный сайдбар 224');
  assert.match(CSS, /#staff-medical \.staff-side,#staff-mechanic \.staff-side\{[\s\S]*?flex:0 0 224px;width:224px/, 'CSS: staff — ширина сайдбара 224');
  assert.match(CSS, /#staff-medical \.staff-nav button\.on,#staff-mechanic \.staff-nav button\.on\{background:#E01F26!important;color:#fff!important/, 'CSS: staff — активный пункт красной плашкой');
  assert.match(CSS, /#staff-medical \.staff-kpi-card,#staff-mechanic \.staff-kpi-card\{background:#fff;border:1px solid var\(--st-line\);border-radius:14px/, 'CSS: staff — белые KPI-карточки radius 14');
  assert.match(CSS, /#staff-medical \.staff-top,#staff-mechanic \.staff-top\{[\s\S]*?height:64px/, 'CSS: staff — белый топбар 64');
  assert.match(CSS, /@media \(max-width:1023px\)\{[\s\S]*?#staff-medical \.staff-side-brand,#staff-mechanic \.staff-side-brand\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 100%\)/, 'CSS: staff — тёмная шапка на телефоне');
  assert.match(CSS, /@media \(max-width:1023px\)\{[\s\S]*?#staff-medical \.staff-nav,#staff-mechanic \.staff-nav\{[\s\S]*?flex-direction:row/, 'CSS: staff — нижнее меню на телефоне');
  assert.match(CSS, /#driver\.owner-driver-active \.owner-driver-sidebar\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 42%,#0D1F18 100%\)/, 'CSS: /o — тёмно-зелёный сайдбар');
  assert.match(CSS, /#driver\.owner-driver-active \.owner-driver-sidebar\{[\s\S]*?flex:0 0 224px;width:224px/, 'CSS: /o — сайдбар 224');
  assert.match(CSS, /#driver\.owner-driver-active \.owner-driver-sidebar \.owner-driver-nav button\.on\{[\s\S]*?background:#E01F26!important/, 'CSS: /o — активный пункт красный');
  assert.match(CSS, /\.od-topbar\{[\s\S]*?height:64px;flex:0 0 64px;background:#fff/, 'CSS: /o — белый топбар 64');
  assert.match(CSS, /#driver\.owner-driver-active \.owner-driver-view > \*\{max-width:1180px/, 'CSS: /o — контейнер 1180');
  assert.match(CSS, /#driver\.owner-driver-active \.owner-driver-view \.owner-driver-summary\{[\s\S]*?background:#fff;border:1px solid #E2E2DE;border-radius:14px/, 'CSS: /o — белые карточки 14/#E2E2DE');
  assert.match(CSS, /@media \(max-width:1023px\)\{[\s\S]*?\.od-mhead\{[\s\S]*?linear-gradient\(180deg,#172E23 0%,#13271D 100%\)/, 'CSS: /o — тёмная шапка на телефоне');
  assert.match(CSS, /@media \(max-width:1023px\)\{[\s\S]*?#driver\.owner-driver-active \.owner-driver-nav\{[\s\S]*?position:absolute!important;left:0!important;right:0!important;bottom:0!important/, 'CSS: /o — нижнее меню на телефоне');
  assert.match(CSS, /#driver\.owner-driver-active \.owner-driver-nav-more-menu\{[\s\S]*?position:fixed!important;[\s\S]*?bottom:calc\(76px/, 'CSS: /o — шит «Ещё» над нижним меню');
  assert.match(CSS, /html\[data-armada-entry="owner-login"\] \.phone:has\(#driver\.owner-driver-active\.show\)\{max-width:100%!important/, 'CSS: /o — каркас на всю ширину');
  assert.ok(!/html\[data-armada-entry="owner-login"\][^{]*admin-sidebar/.test(CSS), 'CSS: стили /o не трогают .admin-sidebar');
  assert.ok(!/html\[data-armada-entry="admin-pin"\][^{]*#staff-/.test(CSS), 'CSS: стили staff не привязаны к /a-скоупу');
}

/* ---------- 3. Staff: KPI/хром, модалка медосмотра, делегирование из доски ---------- */
{
  assert.match(CORE, /function staffCabinetSetChrome\(kind, view\)/, 'core: обновление крошки/заголовка');
  assert.match(CORE, /function staffCabinetRenderKpi\(kind, view\)/, 'core: KPI кабинетов');
  assert.match(CORE, /STAFF_CABINET_VIEWS = \{[\s\S]*?medical: \{[\s\S]*?mechanic: \{/, 'core: метаданные разделов медика и механика');
  assert.match(MEDIC, /staffCabinetSetChrome\('medical', view\)/, 'медик: хром раздела');
  assert.match(MEDIC, /staffCabinetRenderKpi\('medical', view\)/, 'медик: KPI раздела');
  assert.match(MECHANIC, /staffCabinetSetChrome\('mechanic', view\)/, 'механик: хром раздела');
  assert.match(MECHANIC, /staffCabinetRenderKpi\('mechanic', view\)/, 'механик: KPI раздела');
  assert.match(PROFILE, /staffCabinetSetChrome\(kind, 'profile'\)/, 'профиль: активный пункт и заголовок');
  // модалка медосмотра
  assert.match(MEDIC, /function openPreTripMedicalDialog\(shiftId, opts\)/, 'медик: модалка медосмотра');
  assert.match(MEDIC, /function openStaffMedicalMarkDialog\(shiftId\)[\s\S]*?openPreTripMedicalDialog\(shiftId,\s*\{ onDone: \(\) => renderStaffMedical\(\) \}\)/, 'медик: кнопка «Медосмотр» открывает модалку');
  assert.match(MEDIC, /id="staff-med-examiner"/, 'модалка: ФИО медработника');
  assert.match(MEDIC, /id="staff-med-org"/, 'модалка: организация / медпункт');
  assert.match(MEDIC, /name="staff-med-result" value="admitted"/, 'модалка: «Допущен»');
  assert.match(MEDIC, /name="staff-med-result" value="not_admitted"/, 'модалка: «Не допущен»');
  assert.match(MEDIC, /id="staff-med-remote"/, 'модалка: дистанционно');
  assert.match(MEDIC, /applyPreTripMedicalMark\(s, \{[\s\S]*?examinerName: examiner,[\s\S]*?organization: org,[\s\S]*?remote,[\s\S]*?admitted,/, 'модалка: сохраняет отметку прежней функцией');
  assert.match(MEDIC, /persistShiftComplianceMark\(s\)/, 'модалка: сохраняет на сервер');
  assert.match(MEDIC, /function openStaffMedicalMarkDialogLegacy\(shiftId\)/, 'модалка: оставлен legacy prompt/confirm fallback');
  // делегирование из доски (механик/логист)
  assert.match(BOARD, /function openShiftMedicalMarkDialog\(shiftId\)\{[\s\S]*?typeof openPreTripMedicalDialog==='function'[\s\S]*?openPreTripMedicalDialog\(shiftId,\s*\{ onDone:/, 'доска: медосмотр через ту же модалку');
  assert.match(BOARD, /const examiner=prompt\('ФИО медработника \(кто провёл осмотр\):'/, 'доска: fallback prompt сохранён');
}

/* ---------- 4. Техконтроль: модалка по макету, поле замечаний, fallback ---------- */
{
  assert.match(DEFECTS, /el\.className = 'shift-tech-review-overlay staff-modal-overlay'/, 'техконтроль: оверлей в едином стиле');
  assert.match(DEFECTS, /id="shift-tech-review-close"/, 'техконтроль: кнопка закрытия');
  assert.match(DEFECTS, /id="shift-tech-resp"/, 'техконтроль: ответственный');
  assert.match(DEFECTS, /id="shift-tech-odo"/, 'техконтроль: одометр при выпуске');
  assert.match(DEFECTS, /id="shift-tech-deny-reason"/, 'техконтроль: замечания / причина запрета');
  assert.match(DEFECTS, /id="shift-tech-allow"[\s\S]*?Выпуск разрешён/, 'техконтроль: «Выпуск разрешён»');
  assert.match(DEFECTS, /id="shift-tech-deny"[\s\S]*?Не выпускать/, 'техконтроль: «Не выпускать»');
  assert.match(DEFECTS, /shiftEtoSummaryRowsHtml\(shift\)/, 'техконтроль: результаты ЕТО сохранены');
  assert.match(WIRE, /const reasonField = overlay\.querySelector\('#shift-tech-deny-reason'\)/, 'техконтроль: причина берётся из поля');
  assert.match(WIRE, /const reason = typedReason \|\| prompt\('Причина запрета выпуска:'/, 'техконтроль: prompt-fallback сохранён');
  assert.match(WIRE, /applyPreTripTechMark\(shift, \{ responsibleName: resp, releaseAllowed: false, denyReason: reason \}, user\)/, 'техконтроль: запрет сохраняется прежней функцией');
  assert.match(WIRE, /applyPreTripTechMark\(shift, \{ responsibleName: resp, odometer: odo, releaseAllowed: true \}, user\)/, 'техконтроль: выпуск сохраняется прежней функцией');
}

/* ---------- 5. /o: каркас, меню, топбар, шапка страницы, крошка, помощь/выход ---------- */
{
  assert.match(P03, /function ownerDriverNavHtml\(\)/, 'owner: единое меню с иконками');
  for (const id of ['od-nav-home', 'od-nav-trips', 'od-nav-create', 'od-nav-exchange', 'od-nav-vehicle', 'od-nav-counterparties', 'od-nav-tariff', 'od-nav-profile', 'od-nav-more']) {
    assert.match(P03, new RegExp(`id="${id}"`), `/o: сохранён пункт #${id}`);
  }
  assert.match(P03, /owner-driver-nav-cap" aria-hidden="true">Работа/, 'owner: группа «Работа»');
  assert.match(P03, /owner-driver-nav-cap" aria-hidden="true">Кабинет/, 'owner: группа «Кабинет»');
  assert.match(P03, /id="od-nav-logout"/, 'owner: «Выход» в подвале сайдбара');
  assert.match(P03, /id="od-nav-help" href="\/help\.html"/, 'owner: «Помощь» в подвале сайдбара');
  assert.match(P03, /function ownerDriverTopbarHtml\(\)/, 'owner: белый топбар');
  assert.match(P03, /id="owner-driver-crumb"/, 'owner: крошка «Кабинет / Раздел»');
  assert.match(P03, /id="od-top-create"[\s\S]*?Создать заказ/, 'owner: кнопка «Создать заказ» в топбаре');
  assert.match(P03, /class="od-mhead"/, 'owner: мобильная тёмная шапка');
  assert.match(P03, /function ownerDriverDecorateView\(view\)/, 'owner: шапка страницы (eyebrow + H1 + подзаголовок)');
  assert.match(P03, /OWNER_DRIVER_VIEW_META = \{[\s\S]*?home: \{ title: 'Главная'/, 'owner: метаданные разделов');
  assert.match(P03, /function ownerDriverSyncMobileNav\(view\)/, 'owner: активный пункт «Ещё» на телефоне');
  assert.match(P03, /ownerDriverSyncMoreMenuActive/, 'owner: возврат активного пункта после шита');
  assert.match(P02, /\$\('od-m-firm'\)/, 'owner: фирма в мобильной шапке');
  assert.match(P02, /\$\('od-m-sub'\)/, 'owner: подпись «Частный перевозчик · авто»');
  assert.match(P04, /ownerDriverUpdateChrome\(v\)/, 'owner: крошка/шапка обновляются при смене раздела');
  assert.match(P04, /moreMenu\.hidden=true/, 'owner: шит «Ещё» закрывается при переходе');
}

console.log('cabinets-o-staff-unified.test.mjs: ok');
