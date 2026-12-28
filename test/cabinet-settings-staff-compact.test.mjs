/** Телефон: «Настройки кабинета» — строки-пункты, «Сотрудники» — одна кнопка и форма с выбором роли.
 *  Десктоп (>=800) остаётся прежним. Проверяем разметку/классы и подключение модулей. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const HUB = read('core/admin-cabinet-settings/admin-cabine-open-cabinet-settings.js');
const STAFF = read('core/admin-cabinet-settings/admin-cabine-cabinet-submit-staff-member-form.js');
const MOBILE_FORM = read('core/admin-cabinet-settings/cab-staff-mobile-form.js');
const MOBILE = read('core/admin-cabinet-settings/cab-staff-mobile.js');
const CSS = read('styles.part-23-cabinet-settings-mobile.css');
const BOOT = read('boot-loader.js');

/* ---------- 1. статика: мобильная разметка/классы/загрузка ---------- */
assert.match(HUB, /cab-hub-tap-hint/, 'хаб: одна строка-подсказка под списком');
assert.match(HUB, /docSummaryClass/, 'хаб: класс чипа «всё в порядке»');
assert.match(HUB, /function cabinetOverloadSpace\(/, 'cabinetOverloadSpace перенесена в хаб');
assert.match(STAFF, /cabinetStaffIsMobile\(\)\)\{ renderCabinetSettingsStaffMobile\(form\)/, 'мобильная ветка сотрудников');
assert.match(MOBILE, /id="cab-add-staff"[^>]*>\+ Сотрудник/, 'одна кнопка «+ Сотрудник»');
assert.ok(!/cab-add-driver/.test(MOBILE), 'отдельной кнопки «+ Водитель» на телефоне нет');
assert.match(MOBILE, /Роль выбирается в форме: Водитель · Логист · Механик · Медик · Бухгалтер/, 'подсказка ролей без «Руководитель»');
assert.ok(!/Руководитель/.test(MOBILE + MOBILE_FORM), 'роль «Руководитель» не создаётся');
assert.match(MOBILE, /id="cab-my-profile-card"[^>]*>Мой профиль логиста/, '«Мой профиль логиста» — ссылка');
assert.match(MOBILE, /cabinetStaffTableHtml\(/, 'список с фильтрами и поиском остаётся');
assert.match(MOBILE, /cab-staff-mobile-label">В кабинете · вход по логину и PIN/, 'длинное описание сжато в строку');
assert.match(MOBILE_FORM, /<option value="driver">Водитель<\/option>/, 'роль «Водитель» в форме');
assert.match(MOBILE_FORM, /<option value="logist" selected>Логист<\/option>/, 'по умолчанию — Логист');
assert.match(MOBILE_FORM, /Номер ВУ[\s\S]{0,80}id="cab-staff-drv-lic"/, 'необязательный номер ВУ');
assert.match(MOBILE_FORM, /id="cab-staff-drv-lic-at"/, 'необязательная дата выдачи ВУ');
assert.match(MOBILE_FORM, /guardDriverDuplicateBeforeSave\(/, 'guard дублей водителя');
assert.match(MOBILE_FORM, /persistAdminFleetEntityImmediate\('driver'/, 'entity persist водителя');
assert.match(MOBILE_FORM, /openDriverCard\(newId\)/, 'после создания открывается карточка водителя');
assert.match(MOBILE_FORM, /billingGuardCurrentAdminWithServer\('add_driver'\)/, 'тарифная проверка как раньше');
assert.match(BOOT, /cab-staff-mobile-form\.js/, 'новый модуль формы подключён');
assert.match(BOOT, /cab-staff-mobile\.js/, 'новый модуль мобильных сотрудников подключён');
assert.match(CSS, /@media \(max-width:799px\)/, 'новые стили только для телефона');
assert.ok(!/@media \(min-width:800px\)/.test(CSS), 'десктопные стили не переопределяются');
assert.match(CSS, /#admin-cabinet-settings-screen \.cab-hub-list \.cabinet-block-open\{display:flex/, 'хаб: строки-пункты');
assert.match(CSS, /\.cab-hub-tap-hint\{display:none\}/, 'подсказка скрыта на десктопе');
assert.match(CSS, /\.cab-staff-tools\{display:grid/, 'поиск + «Все · N» в одну строку');
assert.match(CSS, /\.cabinet-block-title\{[^}]*width:auto/, 'хаб: заголовок по ширине текста — итог виден');
assert.match(CSS, /\.cab-hub-tap-hint\{display:block;[^}]*white-space:nowrap/, 'подсказка под списком — одна строка');
assert.match(CSS, /\.cab-staff-mobile-label\{[^}]*white-space:nowrap/, 'подпись «В кабинете» в одну строку');
assert.match(CSS, /\.cab-staff-form-wrap \.cab-staff-login-modes input\[type="radio"\]\{width:18px!important/, 'форма: радиокнопки 18px, не растянуты');
assert.match(CSS, /\.cab-staff-form-wrap \.cab-staff-check input\[type="checkbox"\]\{width:16px!important/, 'форма: чекбокс 16px');

function makeCtx(extra) {
  const els = {};
  const ctx = {
    console, Math, JSON, String, Number, Array, Object, Date, Set, Promise, RegExp, Error,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout() {},
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    window: { matchMedia: () => ({ matches: true }) },
    $: (id) => els[id] || null,
    _els: els,
    ...extra,
  };
  return vm.createContext(ctx);
}
function el(value, extra) { return { value: value === undefined ? '' : String(value), checked: false, disabled: false, textContent: '', focus() {}, click() {}, ...extra }; }

/* ---------- 2. мобильный рендер: одна кнопка, форма, ссылка профиля ---------- */
{
  const ctx = makeCtx({
    cabinetStaffEnsureStyles() {}, cabinetStaffEffectiveSpaceId: () => 'space-1',
    cabinetStaffAdminsForSpace: () => [], findSpaceById: () => ({ adminId: 'adm-1' }), currentAdmin: { id: 'adm-1' },
    isSuperAdmin: () => false, canAccessCabinetSettingsHub: () => true,
    cabinetStaffPeople: () => [], cabinetStaffTableHtml: () => '<div class="cab-staff-tools"></div>',
    wireCabinetStaffTable() {}, cabinetStaffMobileFormHtml: () => '<form id="stub-form"></form>',
    cabinetStaffMobileWireForm() {}, cabinetStaffAddFormOpen: false, cabinetStaffShowError() {},
  });
  const form = { innerHTML: '', querySelectorAll: () => [] };
  vm.runInContext(MOBILE, ctx, { filename: 'cab-staff-mobile.js' });
  ctx.renderCabinetSettingsStaffMobile(form);
  const html = form.innerHTML;
  assert.match(html, /id="cab-add-staff"[^>]*>\+ Сотрудник/, 'кнопка «+ Сотрудник»');
  assert.match(html, /cab-staff-mobile-hint">Роль выбирается в форме/, 'подсказка под кнопкой');
  assert.match(html, /cab-staff-mobile-label">В кабинете · вход по логину и PIN/, 'короткая строка «В кабинете»');
  assert.match(html, /id="cab-my-profile-card"[^>]*>Мой профиль логиста/, 'ссылка профиля');
  assert.ok(!/cab-add-driver/.test(html), 'нет «+ Водитель»');
  assert.ok(!/cab-staff-mobile-form-wrap/.test(html), 'форма закрыта по умолчанию');
  ctx.cabinetStaffAddFormOpen = true;
  ctx.renderCabinetSettingsStaffMobile(form);
  assert.match(form.innerHTML, /id="stub-form"/, 'форма открывается по кнопке');
}

/* ---------- 3. десктопная ветка остаётся прежней (мобильная только на <=799) ---------- */
{
  let mobileCalled = 0;
  const ctx = makeCtx({
    cabinetStaffIsMobile: () => true,
    renderCabinetSettingsStaffMobile: () => { mobileCalled += 1; },
  });
  vm.runInContext(STAFF, ctx, { filename: 'admin-cabine-cabinet-submit-staff-member-form.js' });
  ctx.renderCabinetSettingsStaff({ innerHTML: '' });
  assert.equal(mobileCalled, 1, 'на телефоне вызывается мобильный рендер');
}

/* ---------- 4. хаб: строки, чип «всё в порядке», подсказка ---------- */
{
  const ctx = makeCtx({
    cabinetSettingsStats: () => ({ ownCo: { name: 'ООО «Армада»', inn: '7802655283' }, staff: 1, drv: 0, veh: 3, counterparties: 24, customers: 0, carriers: 0 }),
    esc: (s) => String(s), escDisplay: (s) => String(s), isSuperAdmin: () => false, state: { adminOwnerFilter: 'all' },
    docExpirySummaryCounts: () => ({ total: 0 }), docExpiryConfigForCurrentSpace: () => ({ warnDays: 30, urgentDays: 7 }),
    driverPayModuleOn: () => false, billingLimitsForSpace: () => null, pilotSetupChecklistHtml: () => '',
    cabinetSettingsEffectiveSpaceId: () => null, findSpaceById: () => null,
  });
  const form = { innerHTML: '', querySelectorAll: () => [] };
  vm.runInContext(HUB, ctx, { filename: 'admin-cabine-open-cabinet-settings.js' });
  ctx.renderCabinetSettingsHub(form);
  assert.match(form.innerHTML, /data-cab-go="doc-expiry"/, 'раздел сроков');
  assert.match(form.innerHTML, /cabinet-block-meta cab-hub-meta-ok">всё в порядке/, 'чип «всё в порядке»');
  assert.match(form.innerHTML, /cab-hub-tap-hint">ИНН, реквизиты, банк, контакты/, 'одна подсказка под списком');
}

console.log('cabinet-settings-staff-compact.test.mjs: ok');
