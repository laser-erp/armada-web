/**
 * Регрессия show() (ccba570a + фикс admin-pin): при показе экрана остаётся только целевой .screen,
 * для admin-*-оверлеев дополнительно остаётся подложка #admin; показ #admin-pin обязан скрывать #admin
 * (форма входа не должна рисоваться под админкой). См. отчёт 08_регрессия_show.md (R3, §8).
 *
 * Исполняется реальный код show() из core/store/store3-vehicle-in-catalog-scope.js на мини-DOM
 * (без браузера): список .screen берётся из index.html, поэтому тест переживает перенос экранов
 * из body внутрь #shell (этап 2, фикс лишнего </div>).
 */
import assert from 'node:assert/strict';
import { readWebFile, scanHtml, extractFunction, makeShowEnv } from './html-dom-lite.mjs';

const html = readWebFile('index.html');
const { screens } = scanHtml(html);
assert.equal(screens.length, 30, 'index.html: должно быть 30 .screen (+ #admin-pay-calendar-screen, task-42)');
const showSrc = extractFunction(readWebFile('core/store/store3-vehicle-in-catalog-scope.js'), 'show');

/** steps — последовательность show(id); expect — какие .screen остаются с классом .show. */
const scenarios = [
  // --- админка: оверлей поверх #admin, подложка остаётся ---
  { name: 'вход админа', steps: ['admin'], expect: ['admin'] },
  { name: 'admin → карточка заказа (admin-detail)', steps: ['admin', 'admin-detail'], expect: ['admin', 'admin-detail'] },
  { name: 'admin → новый заказ (admin-create)', steps: ['admin', 'admin-create'], expect: ['admin', 'admin-create'] },
  { name: 'admin → биржа: забрать заказ (admin-claim)', steps: ['admin', 'admin-claim'], expect: ['admin', 'admin-claim'] },
  { name: 'admin → настройки кабинета', steps: ['admin', 'admin-cabinet-settings-screen'], expect: ['admin', 'admin-cabinet-settings-screen'] },
  { name: 'admin → справочники (Профиль компании)', steps: ['admin', 'admin-catalogs-screen'], expect: ['admin', 'admin-catalogs-screen'] },
  { name: 'admin → профиль логиста', steps: ['admin', 'admin-profile-screen'], expect: ['admin', 'admin-profile-screen'] },
  { name: 'admin → модули кабинетов', steps: ['admin', 'admin-entitlements-screen'], expect: ['admin', 'admin-entitlements-screen'] },
  { name: 'admin → документы', steps: ['admin', 'admin-docs-screen'], expect: ['admin', 'admin-docs-screen'] },
  { name: 'admin → долги', steps: ['admin', 'admin-debts-screen'], expect: ['admin', 'admin-debts-screen'] },
  { name: 'admin → платёжный календарь', steps: ['admin', 'admin-pay-calendar-screen'], expect: ['admin', 'admin-pay-calendar-screen'] },
  { name: 'admin → ход работы', steps: ['admin', 'admin-runs-screen'], expect: ['admin', 'admin-runs-screen'] },
  { name: 'admin → планы', steps: ['admin', 'admin-plans-screen'], expect: ['admin', 'admin-plans-screen'] },
  { name: 'admin → ссылки', steps: ['admin', 'admin-links-screen'], expect: ['admin', 'admin-links-screen'] },
  { name: 'admin → соцсети', steps: ['admin', 'admin-social-screen'], expect: ['admin', 'admin-social-screen'] },
  { name: 'admin → активность', steps: ['admin', 'admin-activity-screen'], expect: ['admin', 'admin-activity-screen'] },
  { name: 'admin → заявки на подключение', steps: ['admin', 'admin-connect-leads-screen'], expect: ['admin', 'admin-connect-leads-screen'] },
  { name: 'admin → тарифы', steps: ['admin', 'admin-billing-screen'], expect: ['admin', 'admin-billing-screen'] },
  { name: 'admin → карточка ТС', steps: ['admin', 'admin-vehicle-card'], expect: ['admin', 'admin-vehicle-card'] },
  { name: 'admin → карточка водителя', steps: ['admin', 'admin-driver-card'], expect: ['admin', 'admin-driver-card'] },
  // --- смена оверлея: старый скрывается (главный баг «Профиль компании»/наложения) ---
  { name: 'хаб → справочники', steps: ['admin', 'admin-cabinet-settings-screen', 'admin-catalogs-screen'], expect: ['admin', 'admin-catalogs-screen'] },
  { name: 'справочники → назад в хаб', steps: ['admin', 'admin-cabinet-settings-screen', 'admin-catalogs-screen', 'admin-cabinet-settings-screen'], expect: ['admin', 'admin-cabinet-settings-screen'] },
  { name: 'хаб → долги → документы', steps: ['admin', 'admin-cabinet-settings-screen', 'admin-debts-screen', 'admin-docs-screen'], expect: ['admin', 'admin-docs-screen'] },
  { name: 'документы → долги (обратный порядок)', steps: ['admin', 'admin-docs-screen', 'admin-debts-screen'], expect: ['admin', 'admin-debts-screen'] },
  { name: 'заказ → «Повторить заказ» (create)', steps: ['admin', 'admin-detail', 'admin-create'], expect: ['admin', 'admin-create'] },
  { name: 'заявки на подключение → открыть заказ', steps: ['admin', 'admin-connect-leads-screen', 'admin-detail'], expect: ['admin', 'admin-detail'] },
  { name: 'модули кабинетов → настроить кабинет', steps: ['admin', 'admin-entitlements-screen', 'admin-cabinet-settings-screen'], expect: ['admin', 'admin-cabinet-settings-screen'] },
  { name: 'карточка ТС → назад в справочники', steps: ['admin', 'admin-catalogs-screen', 'admin-vehicle-card', 'admin-catalogs-screen'], expect: ['admin', 'admin-catalogs-screen'] },
  // --- «Назад» в #admin: оверлеи скрываются ---
  { name: 'назад из карточки заказа', steps: ['admin', 'admin-detail', 'admin'], expect: ['admin'] },
  { name: 'назад из нового заказа', steps: ['admin', 'admin-create', 'admin'], expect: ['admin'] },
  { name: 'назад из биржи (claim)', steps: ['admin', 'admin-claim', 'admin'], expect: ['admin'] },
  { name: 'назад из настроек кабинета', steps: ['admin', 'admin-cabinet-settings-screen', 'admin'], expect: ['admin'] },
  { name: 'назад из справочников', steps: ['admin', 'admin-catalogs-screen', 'admin'], expect: ['admin'] },
  { name: 'назад из документов', steps: ['admin', 'admin-docs-screen', 'admin'], expect: ['admin'] },
  { name: 'назад из долгов', steps: ['admin', 'admin-debts-screen', 'admin'], expect: ['admin'] },
  { name: 'назад из платёжного календаря', steps: ['admin', 'admin-pay-calendar-screen', 'admin'], expect: ['admin'] },
  { name: 'назад из профиля', steps: ['admin', 'admin-profile-screen', 'admin'], expect: ['admin'] },
  { name: 'назад из модулей кабинетов', steps: ['admin', 'admin-entitlements-screen', 'admin'], expect: ['admin'] },
  // --- admin-pin: экран входа, НЕ оверлей; #admin обязан скрыться (R3) ---
  { name: 'сбой сессии при видимом #admin → admin-pin', steps: ['admin', 'admin-pin'], expect: ['admin-pin'] },
  { name: 'сбой сессии в настройках → admin-pin', steps: ['admin', 'admin-cabinet-settings-screen', 'admin-pin'], expect: ['admin-pin'] },
  { name: 'сбой сессии в карточке заказа → admin-pin', steps: ['admin', 'admin-detail', 'admin-pin'], expect: ['admin-pin'] },
  // --- роли: входы/выходы, #driver и shell-экраны ---
  { name: 'admin → вход водителя', steps: ['admin', 'driver-login'], expect: ['driver-login'] },
  { name: 'вход водителя → кабинет', steps: ['driver-login', 'driver'], expect: ['driver'] },
  { name: 'выход водителя из админки → admin', steps: ['driver', 'admin'], expect: ['admin'] },
  { name: 'выход водителя /v → driver-login', steps: ['driver', 'driver-login'], expect: ['driver-login'] },
  { name: 'собственник /o: вход → кабинет → выход', steps: ['owner-login', 'driver', 'owner-login'], expect: ['owner-login'] },
  { name: 'заказчик /z: вход → портал → выход', steps: ['customer-login', 'customer-portal', 'customer-login'], expect: ['customer-login'] },
  { name: 'механик после входа', steps: ['staff-mechanic'], expect: ['staff-mechanic'] },
  { name: 'splash скрывается при показе экрана', steps: ['admin'], expect: ['admin'] },
];

for (const sc of scenarios) {
  const env = makeShowEnv(screens);
  const show = env.buildShow(showSrc);
  for (const id of sc.steps) show(id);
  assert.deepEqual(
    env.visible().sort(),
    sc.expect.slice().sort(),
    `${sc.name}: show(${sc.steps.join(' → ')}) → [${env.visible().join(', ')}], ожидалось [${sc.expect.join(', ')}]`
  );
}

// Явная проверка причины R3: admin-pin не должен попадать в «оверлеи админки».
assert.match(showSrc, /id !== 'admin-pin'/, "show(): admin-pin не должен считаться admin-оверлеем");
assert.match(showSrc, /id !== 'admin'/, "show(): admin не должен считаться admin-оверлеем");

console.log(`admin-overlays-show.test.mjs: ok (${scenarios.length} сценариев)`);
