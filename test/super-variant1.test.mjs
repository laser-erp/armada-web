/**
 * task-34: единый стиль супер-админа (Вариант 1) + фиксы:
 *  - «Модули кабинетов»: вкладки не схлопываются на «Создать»/«Тарифы» (flex:0 0 auto / min-height);
 *  - частный перевозчик помечается «частный», а не «ТК»;
 *  - «биржа» в карточке тарифа — фактическое состояние (b.exchangeEnabled), а не только флаг плана;
 *  - «Водитель/ТС перевозчика» в правой колонке +Заказ не обрезаются (одна колонка);
 *  - тёмный бар «Режим суперадмина» (переключатель, «Войти в кабинет», «Настроить») и делегирование
 *    из role-preview; супер-экраны — оверлеи под топбаром/баром в /a.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8');

const css = read('redesign-cabinet-unified.css');
const html = read('index.html');
const compact = read('core/admin-entitlements/aent-compact.js');
const openEnt = read('core/admin-entitlements/aent-open-admin-entitlements.js')
  + read('core/admin-entitlements/aent-entitlements-tables.js');
const banner = read('cabinets/tk/admin/admin-paint-admin-super-cabinet-banner.js');
const leads = read('cabinets/tk/admin/admin-paint-admin-super-cabinet-banner-b.js');
const billing = read('cabinets/tk/roles/accountant/blocks/invoices-debts/accountant-billing-ui.js');
const tenantBilling = read('core/admin-cabinet-settings/cab-billing-tenant.js');
const rolePreview = read('platform/role-preview.js');
const activity = read('cabinets/tk/shared/super-activity/super-activity-html.js');

// ---------- 1. index.html: 5 супер-экранов в едином каркасе ----------
for (const id of ['admin-entitlements-screen', 'admin-connect-leads-screen', 'admin-billing-screen', 'admin-activity-screen', 'admin-social-screen']) {
  assert.match(html, new RegExp(`id="${id}" class="screen sup-screen"`), `${id}: класс sup-screen`);
  assert.match(html, new RegExp(`id="${id}"[\\s\\S]{0,900}?admin-form-shell cab-ui sup-shell`), `${id}: каркас cab-ui/sup-shell`);
  assert.match(html, new RegExp(`id="${id}"[\\s\\S]{0,1400}?class="sup-head"`), `${id}: шапка sup-head`);
}
assert.match(html, /id="admin-topbar-sup-crumb"/, 'крошка супер-раздела в топбаре');
assert.match(html, /id="admin-nav-group-super"[^>]*>Супер-админ</, 'раздел «Супер-админ» в сайдбаре');
assert.match(html, /data-sup-refresh="entitlements"/, 'кнопка «Обновить» в шапке');
assert.match(html, /data-sup-ent-tab="create"[^>]*>\+ Создать кабинет</, 'кнопка «+ Создать кабинет»');
// старые id «Назад» сохранены (мобильный fallback/логика)
for (const id of ['entitlements-back', 'connect-leads-back', 'billing-back', 'act-back', 'social-back']) {
  assert.match(html, new RegExp(`id="${id}"`), `${id} сохранён`);
}

// ---------- 2. CSS: бар, оверлеи, фиксы ----------
assert.match(css, /\.sup-modebar\{/, 'тёмный бар .sup-modebar');
assert.match(css, /html\[data-armada-entry="admin-pin"\] #admin \.admin-topbar\{order:-1\}/, 'топбар над баром');
assert.match(css, /screen\.sup-screen\{[\s\S]*?top:var\(--sup-content-top/, 'супер-экраны — под топбаром/баром');
assert.match(css, /#admin \.admin-sidebar \.admin-nav-group/, 'заголовки групп сайдбара');
assert.match(css, /#admin-create \.admin-order-wide-aside #create-carrier-people \.form-pair[\s\S]{0,160}?grid-template-columns:1fr!important/, '+Заказ: поля перевозчика не обрезаются');
assert.match(css, /\.ent-tabs\{[^}]*flex:0 0 auto!important;height:50px;min-height:50px!important/, 'вкладки «Модулей кабинетов» не схлопываются');
assert.match(css, /sup-shell \.sup-plans\{display:grid;grid-template-columns:repeat\(5/, 'SaaS-планы 5 колонок');
assert.match(css, /sup-leads-grid\{display:grid;grid-template-columns:repeat\(2/, 'заявки: 2 колонки секций');
assert.match(css, /sup-kpi/, 'KPI-плитки');

// ---------- 3. JS: «частный» вместо «ТК», KPI, вкладки ----------
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sb = {
  esc,
  document: { getElementById: () => null, createElement: () => ({ textContent: '' }), head: { appendChild() {} } },
  spaceProductTariffIdFromSpace: (sp) => (sp && sp.productTariffId) || '',
  supKpiHtml: (items) => `<div class="sup-kpis" data-n="${items.length}"></div>`,
  superNewOrgFormHtml: () => '<section id="super-new-org">org</section>',
  entSpaceRowsHtml: () => '<section class="card ent-card">rows</section>',
  SPACE_MODULE_IDS: ['orders', 'fuel'],
  SPACE_MODULE_LABELS: { orders: 'Заказы', fuel: 'Топливо' },
};
vm.createContext(sb);
vm.runInContext(compact, sb);

assert.equal(sb.entSpaceKindLabel({ cabinetKind: 'owner_driver' }), 'частный');
assert.equal(sb.entSpaceKindLabel({ cabinetKind: 'tk' }), 'ТК');
assert.equal(sb.entSpaceKindLabel({}), 'ТК');
const ownerMeta = sb.entSpaceRowMeta({ cabinetKind: 'owner_driver', productTariffId: 'owner_basic' }, [{ id: 'owner_basic', labelRu: 'Базовый' }]);
assert.match(ownerMeta, /^частный · тариф Базовый/, 'частный перевозчик — «частный», не «ТК»');
assert.ok(!/^ТК/.test(ownerMeta));

const ownerRow = sb.entSpaceListHtml([{ id: 'sp-o', name: 'ИП Смирнов', cabinetKind: 'owner_driver' }], []);
assert.match(ownerRow, /chip sup-kind is-owner">частный</, 'строка частника: чип «частный»');
assert.match(ownerRow, /data-sup-enter="sp-o"/, 'кнопка «Войти в /o/»');
const tkRow = sb.entSpaceListHtml([{ id: 'sp-t', name: 'ООО «Армада»', cabinetKind: 'tk' }], []);
assert.match(tkRow, /chip sup-kind is-tk">ТК</, 'строка ТК: чип «ТК»');
assert.match(tkRow, /data-ent-open="sp-t"/, 'раскрытие кабинета сохранено');

const allSpaces = [
  { id: 'a', name: 'ООО «Армада»', cabinetKind: 'tk' },
  { id: 'n', name: 'ИП Нечаев', cabinetKind: 'tk' },
  { id: 'qa', name: 'QA · Алиса', cabinetKind: 'tk' },
];
const compactHtml = sb.entCompactHtml('<div class="tar">t</div>', '<table>pay</table>', allSpaces, []);
assert.match(compactHtml, /class="ent-tabs"/, 'вкладки на месте');
assert.match(compactHtml, /data-ent-tab="create"/, 'вкладка «Создать»');
assert.match(compactHtml, /data-ent-tab="tariffs"/, 'вкладка «Тарифы»');
assert.match(compactHtml, /data-ent-tab="pay"/, 'вкладка «Оплата частников»');
assert.match(compactHtml, /class="sup-kpis"/, 'KPI на вкладке «Кабинеты»');
assert.match(compactHtml, /Кабинеты <span class="ent-tab-cnt">2<\/span>/, 'счётчик вкладки — только реальные кабинеты');
assert.match(compactHtml, /Тестовые кабинеты прогонов/, 'тестовые кабинеты — отдельной группой');
// «Создать»: две колонки (новая организация + частный перевозчик)
vm.runInContext("entTab='create';", sb);
const createHtml = sb.entCompactHtml('', '', allSpaces, []);
assert.match(createHtml, /class="ent-create-grid"/, '«Создать»: сетка из двух колонок');
assert.match(createHtml, /id="ent-new-owner-name"/, 'поля частного перевозчика сохранены');
// «Тарифы»: шаблоны частника
vm.runInContext("entTab='tariffs';", sb);
assert.match(sb.entCompactHtml('<div class="tar">t</div>', '', allSpaces, []), /class="ent-tariff"/);

// ---------- 4. Раскрытая карточка: кнопки «Войти в кабинет»/«Настроить», данные-атрибуты сохранены ----------
assert.match(openEnt, /data-sup-enter="\$\{esc\(sp\.id\)\}"/, 'карточка: «Войти в кабинет»');
assert.match(openEnt, /data-super-setup="\$\{esc\(sp\.id\)\}"/, 'карточка: «Настроить»');
for (const attr of ['data-ent-save-space-tariff', 'data-ent-save-space-ov', 'data-ent-save-space-docs-fn', 'data-ent-paid-add', 'data-ent-paid-set', 'data-ent-paid-block', 'data-ent-space-ov', 'data-ent-space-docs-fn']) {
  assert.ok(openEnt.includes(attr), `карточка: ${attr} сохранён`);
}
assert.match(openEnt, /ownerPaidUntilLabelForSpace/, 'оплата частника сохранена');

// ---------- 5. Бар «Режим суперадмина» + делегирование ----------
assert.match(banner, /function paintSuperModeBar/, 'paintSuperModeBar');
assert.match(banner, /function supEnterCabinet/, 'supEnterCabinet');
assert.match(banner, /data-sup-pick/, 'переключатель кабинетов в баре');
assert.match(banner, /data-sup-enter/, 'кнопки «Войти в кабинет» в баре');
assert.match(banner, /data-sup-setup-bar/, 'кнопка «Настроить» в баре');
assert.match(banner, /applySuperAdminOwnerFilter\(/, 'вход в кабинет — существующий механизм (applySuperAdminOwnerFilter)');
assert.match(banner, /openSuperCabinetSetup\(/, '«Настроить» — существующий openSuperCabinetSetup');
assert.match(banner, /owner_driver/, 'частник — вход /o/');
assert.match(rolePreview, /paintSuperModeBar\(\)/, 'role-preview делегирует полосу тёмному бару');
assert.match(rolePreview, /super-bar-on/, 'role-preview: класс super-bar-on для отступа оверлеев');
assert.match(banner, /syncSuperBarMetrics/, 'высота бара → --sup-content-top');

// ---------- 6. Заявки: секции, кнопки, data-атрибуты ----------
assert.match(leads, /function supLeadSec/, 'секции заявок');
for (const s of ['Пилотный проект · с главной', 'Новый заказчик · портал', 'Новый перевозчик', 'Саморегистрация · логист / ТК', 'Новый логист · заявка (ручная)']) {
  assert.ok(leads.includes(s), `секция «${s}» сохранена`);
}
for (const k of ['lead-done-btn', 'self-signup-block-btn', 'self-signup-done-btn', 'data-lead-id', 'wireCustomerPortalLeadButtons', 'updateAdminConnectLeadsBadge']) {
  assert.ok(leads.includes(k), `заявки: ${k} сохранён`);
}
assert.match(leads, /class="secondary sup-lead-link" href="\/a\/"/, 'ссылка «Кабинет /a» сохранена');

// ---------- 7. Тарифы: «биржа» = фактическое состояние ----------
assert.match(billing, /sup-plans/, 'SaaS-планы на экране «Тарифы»');
assert.match(billing, /<span class="lbl">Биржа<\/span><b class="\$\{exActual\?'sup-ok':'sup-off'\}">\$\{exActual\?'включена':'выключена'\}/, 'Биржа в карточке кабинета — фактическое b.exchangeEnabled');
assert.match(billing, /const exActual=!!b\.exchangeEnabled/, 'exActual из billing кабинета');
assert.match(billing, /В тарифе биржа есть, но для этого кабинета отключена/, 'пояснение при расхождении плана и факта');
for (const k of ['data-bill-save', 'data-bill-trial', 'data-bill-pay', 'data-bill-slug', 'data-bill-logo', 'wireEntryShareButtons']) {
  assert.ok(billing.includes(k), `биллинг: ${k} сохранён`);
}
assert.match(billing, /BILLING_TRIAL_DAYS/, 'константы биллинга реальные');
// «Мой тариф» в кабинете: для текущего плана — фактические флаги кабинета
assert.match(tenantBilling, /const planFeats=\(p,cur\)=>\{[\s\S]{0,220}?b\.exchangeEnabled/, 'cab-billing-tenant: фактические биржа/ЭТрН у текущего тарифа');
assert.match(tenantBilling, /planFeats\(p,cur\)/, 'planFeats вызывается с признаком текущего тарифа');

// ---------- 8. Активность: KPI ----------
assert.match(activity, /supKpiHtml\(\[/, 'активность: KPI из реальных данных');
assert.match(activity, /v:online\.length/, 'KPI онлайн');
assert.match(activity, /v:log\.length/, 'KPI журнал входов');

console.log('super-variant1.test.mjs: OK');
