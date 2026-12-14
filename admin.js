/* АРМАДА admin UI: login/chrome, vehicle card, boards/catalogs (phase2 chunk D) */
const COLS=["Дата","Госномер","Водитель","Заказчик","Маршрут","За день","Нулевой","С грузом","До стоянки","Общий день","₽/л","₽/км нал","С НДС","Без НДС","Нал","Доплата ЗП","ГСМ л","₽/км без НДС","ГСМ ₽","Аренда","Подушка","Прибыль","№ базы"];
var fleetVehAddFormOpen=false;
/* fleetVehiclesParamsMissingPhrase, armadaDocHtmlAttr, armadaDocHtmlHasClass … → cabinets/tk/admin/admin-fleet-vehicles-params-missing-phrase.js (фаза 7.4) */
const ADMIN_INBOX_SEEN_KEY='armada_admin_inbox_seen_v1';
const ADMIN_NOTIFY_KEY='armada_admin_notify_v1';
let adminInboxNotifySnapshot=null;
/* adminInboxOrders, adminInboxOrderTag, loadAdminInboxSeen … → cabinets/tk/admin/admin-admin-inbox-orders.js (фаза 7.4) */
/* maybeNotifyAdminInboxUpdates, openAdminSidebar, syncAdminNav … → cabinets/tk/admin/admin-maybe-notify-admin-inbox-updates.js (фаза 7.4) */
if(typeof window!=='undefined') window.__armadaSyncAdminNav=syncAdminNav;
/* paintAdminSuperCabinetBanner, exitSuperCabinetViewMode, onSuperCabinetFilterPicked … → cabinets/tk/admin/admin-paint-admin-super-cabinet-banner.js (фаза 7.4) */
/* accountant-billing-ui: openAdminBilling, renderAdminBilling → cabinets/tk/roles/accountant/blocks/invoices-debts/accountant-billing-ui.js */
/* openAdminLinks, adminLinkCard, renderAdminLinks … → cabinets/tk/admin/admin-open-admin-links.js (фаза 7.4) */
/** Шаблоны ленты MAX — тексты из MAX_ARMADA_PLAN.md §4 */
const MAX_POST_TEMPLATES=[
  {id:'docs', title:'1. Документы', text:
`Договор, договор-заявка и документы по рейсу
больше не нужно собирать вручную в Word.

В Армаде они оформляются автоматически
из карточки заказа — быстрее и без ошибок копирования.

Меньше бумаги. Больше закрытых рейсов.

Попробовать: https://app.armada.sx/`},
  {id:'logist', title:'2. Для логиста', text:
`Логисту в Армаде:

• все заявки в одном кабинете
• сначала свой парк, остаток — партнёрам
• статусы рейса без лишних звонков
• документы формируются сами

Меньше переписок — больше контроля.

Кабинет логиста: https://app.armada.sx/`},
  {id:'customer', title:'3. Для заказчика', text:
`Заказчику не нужны бесконечные звонки
«сколько будет» и «где машина».

В портале Армады:
• заявка с телефона
• цена и статус сразу
• прозрачный ход рейса

Оставить заявку: https://armada.sx/
Войти: https://app.armada.sx/`},
  {id:'carrier', title:'4. Для перевозчика', text:
`Перевозчику в Армаде:

• заказы от логистов в одном месте
• ставка сразу в цифрах
• назначение водителя и ТС
• водитель ведёт рейс с телефона

Меньше хаоса в переписке — больше понятных рейсов.

Войти: https://app.armada.sx/`},
  {id:'start', title:'5. Как начать', text:
`Как начать работу в Армаде:

1. Откройте https://app.armada.sx/
2. Войдите по роли: логист / перевозчик / заказчик
3. Создайте заявку или примите в работу
4. Документы и статусы ведутся в системе

Один контур — от заявки до закрытия рейса.

Войти: https://app.armada.sx/`}
];
/* maxPostStatusLabel, maxPostDatetimeLocalValue, maxPostQueueListHtml … → cabinets/tk/admin/admin-max-post-status-label.js (фаза 7.4) */
/* readMaxPostEditorForm, ensureMaxPostQueue, upsertMaxPostInQueue … → cabinets/tk/admin/admin-read-max-post-editor-form.js (фаза 7.4) */
/* wireMarketingMaxControls, wireMarketingSocialRefs → cabinets/tk/admin/admin-wire-marketing-max-controls.js (фаза 7.4) */
let adminSocialTab='max';
let adminSocialNotice=null;
/* setSocialNotice, ensureMaxAutoTick, openAdminSocial … → cabinets/tk/admin/admin-set-social-notice.js (фаза 7.4) */

/* logist-fleet-vehicle-card: openVehicleCard → cabinets/.../logist-fleet-vehicle-card.js */
/* карточка водителя (flashDriverCardOk … openDriverCard) → cabinets/tk/roles/logist/blocks/driver-card/ (фаза 7.4) */
/* группы смена×день → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-shift-day-groups.js (фаза 7.4) */
/* выбор и удаление заявок → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-selection.js (фаза 7.4) */
/* Список заявок: статус, номер, подписи → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-list-labels.js (фаза 7.4) */
const ADMIN_PARK_LIST_OPEN_GROUPS=3;
const ADMIN_PARK_LIST_ORDERS_CHUNK=30;
/* Список заявок: группы, строки и карточки → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-list-cards.js (фаза 7.4) */
/** Календарь фильтра дат в админке → Заявки (UX как у водителя в Истории). */
/* Календарь и фильтры списка заявок → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-orders-cal-filters.js (фаза 7.4) */
/* Календарь списка заявок → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-orders-cal.js (фаза 7.4) */
/* logist-order-filters: adminVisibleOrdersBase, filteredOrders → cabinets/.../logist-order-filters.js */
/* logist-eto-board: renderAdminEtoBoard … openShiftTechMarkDialog → cabinets/tk/shared/admission/shift-admission-board.js */
/* Просроченные заявки, подтверждение брони, чек-лист пилота → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-overdue-booking.js (фаза 7.4) */
const ADMIN_ORDERS_VIEW_KEY='armada_admin_orders_view_v1';
/* logist-kanban-board: канбан + adminKanbanCardTitle → cabinets/.../logist-kanban-board.js */
/* logist-order-list-wire: wireAdminOrderListActions → cabinets/.../logist-order-list-wire.js */
let renderAdminDebounceTimer;
/* Форма заявки: списки выбора (парк, фирмы) → cabinets/tk/roles/logist/blocks/order-create/logist-create-selects.js (фаза 7.4) */
let createDay=1;
/* Форма заявки: копия и шаблоны маршрутов → cabinets/tk/roles/logist/blocks/order-create/logist-create-templates.js (фаза 7.4) */
/* Форма заявки: сброс и заполнение из заявки → cabinets/tk/roles/logist/blocks/order-create/logist-create-form-fill.js (фаза 7.4) */
/* Форма заявки: экран, привязки, проверка полей → cabinets/tk/roles/logist/blocks/order-create/logist-create-screen.js (фаза 7.4) */
/* Форма заявки: сохранение (saveDispatcherOrder) → cabinets/tk/roles/logist/blocks/order-create/logist-create-save.js (фаза 7.4) */

/* Документооборот — order-documents.js */

/* logist-order-detail: adminDetail* … openDetail → cabinets/.../logist-order-detail.js */

/* Парк: тип кузова, фильтры, прицеп, госномер → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-form-helpers.js (фаза 7.4) */
const FLEET_REQUIRED_LABEL_TO_KEY={
  'госномер':'plate',
  'тип кузова':'bodyTypeId',
  'грузоподъёмность':'payloadTons',
  'длина кузова':'bodyLengthM',
  'ширина кузова':'bodyWidthM',
  'высота кузова':'bodyHeightM',
  'внутренняя высота кузова':'bodyHeightM',
  'высота бортов':'bodyHeightM',
  'высота пола от земли':'loadingFloorHeightM',
  'погрузочная высота':'loadingFloorHeightM'
};
let finTariffFilterState=null;
/* finFilterNum, finTariffRuleFromDomBox, finTariffRuleMatchesFilter … → cabinets/tk/admin/admin-fin-filter-num.js (фаза 7.4) */
/* wireFinRuleButtons, readCabinetTariffRulesFromDom, readCabinetTypeTariffs … → cabinets/tk/admin/admin-wire-fin-rule-buttons.js (фаза 7.4) */
/* openCatalogs → cabinets/tk/admin/admin-open-catalogs.js (фаза 7.4) */

if(typeof window!=='undefined'){
  window.openOrderCard=typeof openDetail==='function'?openDetail:null;
  window.showOrder=window.openOrderCard;
  window.openAdminEto=function(){ if(typeof setAdminNav==='function') setAdminNav('eto'); };
}

