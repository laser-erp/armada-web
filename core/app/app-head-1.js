/* Начало app.js, часть 1 из 2 (строки 2–160) — перенесено без изменений, фаза 7.4. Грузится сразу перед следующей частью и app.js, порядок тот же. */
state.orders.forEach(o=>{
  if(o.customer==null) o.customer="";
  if(o.driverPercent==null) o.driverPercent=driverPercent(o.driverName||DRIVER);
  ensureRoutePoints(o);
});
const DOC_PHOTO_MAX_KB=200;
const ADMIN_DOC_IMAGE_MAX_KB=500;
const DOC_PHOTO_MAX_SIDE=1600;
/* compressDocPhotoFile, docPhotoOrNull, adminDocImageOrNull … → core/app/app-compress-doc-photo-file.js (фаза 7.4) */
/** Привести все телефоны в базе к +7XXXXXXXXXX. */
/* normalizeAllPhones, normalizeCompanyBank, normalizeCompany … → core/app/app-normalize-all-phones.js (фаза 7.4) */
const VAT_MARKUP=0.22;   // с НДС = без НДС + 22%
const CASH_DISCOUNT=0.08; // нал = без НДС − 8%
/* fillRatesFrom, customerCarrierBaseCash, customerCarrierPriceAmount … → core/app/app-fill-rates-from.js (фаза 7.4) */
/** Минимальная и рекомендуемая цена заявки заказчика (по тарифу перевозчика) */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/** Смена по тарифу (7+1 и т.п.), не дефолт «без режима» для legacy-почасовки. */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
/* order-model: suggest/buildCreate/syncOrderPricing → core/order/order-model.js */
let createRouteKm=null;
let createRouteBusy=false;
let createRouteTimer=null;
const DRIVER_DOCS_CHECK_COUNT=9;
/* driverDocsBadgeHtml, driverCompanyLabel, fleetDriverEligibleForAssign … → core/app/app-driver-docs-badge-html.js (фаза 7.4) */
/* migrateCompanies, customerNames, contactPhone … → core/app/app-migrate-companies.js и -b.js (фаза 7.4) */
/** «9», «930», «09:30» → ЧЧ:ММ для подачи ТС. Пусто → ''. */
/* normalizeTimeHmInput, maskTimeHmInput, isTimeHmInputInProgress … → core/app/app-normalize-time-hm-input.js (фаза 7.4) */
migrateCompanies();
if(typeof migrateAdmins==='function') migrateAdmins();
migrateDriverOwners();
/* fillCarrierDriverVehicle → cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js (фаза 7.3) */

/* timeNow → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
/* dateTime, orderDayLabel, orderDayLabelSuffix … → core/app/app-date-time.js (фаза 7.4) */
/* formatOrderCancelAdminLine → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js (фаза 7.3) */
/* armadaApplyMobileEnterKeyHints, armadaUserFacingError → core/app/app-armada-apply-mobile-enter-key-hints.js (фаза 7.4) */
/** Коды статусов/ролей/типов из API — не показывать сырьём в чате (фолбэк без кода). */
const ARMADA_CHAT_CODE_RU=Object.freeze({
  inbox:'Входящие', assigned:'Назначен', in_progress:'В работе', en_route:'В пути', en_route_to_load:'В пути на погрузку',
  en_route_to_unload:'В работе', at_load:'На погрузке', at_unload:'На выгрузке',
  closed:'Закрыт', cancelled:'Отменён', canceled:'Отменён', done:'Завершён', progress:'В работе',
  active:'Активен', inactive:'Не активен', open:'Открыт',
  exchange:'Биржа', direct:'Свой парк', own:'Парк', partner:'Партнёр', logist:'Логист',
  requested:'Запрошена', confirmed:'Подтверждена', rejected:'Отклонена',
  draft:'Черновик', scheduled:'Запланировано', published:'Опубликовано', failed:'Ошибка',
  driver:'Водитель', customer:'Заказчик', admin:'Логист', system:'Система', bot:'Ассистент',
  load:'Загрузка', unload:'Выгрузка', parking:'Стоянка', departure:'Выезд', arrival:'Прибытие',
  invoice:'Счёт', framework:'Договор', application:'Заявка', transportapp:'Транспортная накладная',
  transport_app:'Транспортная накладная', etrn:'ЭТрН', papertn:'Бумажная ТН', paper_tn:'Бумажная ТН',
  act:'Акт', paper:'Бумажная ТН', sending:'Отправка', sent:'Отправлено', delivered:'Доставлено',
  read:'Прочитано', typing:'Печатает…', retry:'Повторить', fulfillment_direct:'Свой парк',
  online:'На связи', offline:'Нет связи', loading:'Загрузка…', cancel:'Отмена', error:'Ошибка',
  upload:'Загрузка файла', ok:'Готово', pdf:'PDF', message:'Сообщение', event:'Событие', notification:'Уведомление',
  push:'Уведомление', webhook:'Событие сервера', kind:'Тип', role:'Роль', signed:'Подписано',
  pending:'Ожидание', processing:'Обработка…', complete:'Готово', completed:'Завершено'
});
const ARMADA_CHAT_CODE_TOKEN_RX=/\b(inbox|assigned|in_progress|en_route_to_load|en_route_to_unload|en_route|at_load|at_unload|cancelled|canceled|closed|done|progress|exchange|direct|partner|own|logist|requested|confirmed|rejected|unauthorized|forbidden|not_found|failed|draft|scheduled|published|sending|sent|delivered|typing|retry|driver|customer|admin|system|paper_tn|paperTn|transport_app|transportApp|fulfillment_direct|online|offline|loading|cancel|error|upload|ok|pending|processing|completed|complete|signed|webhook|push|notification|message|event|kind|role|active|inactive|open)\b/gi;
const ARMADA_CHAT_UI_WORD_RX=/\b(online|offline|loading|cancel|error|upload|retry|sent|read|ok|pdf)\b/gi;
/** Известные серверные фразы в тексте сообщений чата (armada-api — править и на сервере). */
const ARMADA_CHAT_SERVER_PHRASES=[
  [/\bOrder assigned\b/gi, 'Заказ назначен'],
  [/\bDriver assigned\b/gi, 'Назначен водитель'],
  [/\bVehicle assigned\b/gi, 'Назначено ТС'],
  [/\bStatus changed to\b/gi, 'Статус изменён на'],
  [/\bMessage sent\b/gi, 'Сообщение отправлено'],
  [/\bNo messages yet\b/gi, 'Сообщений пока нет'],
  [/\bTyping\.{0,3}\b/gi, 'Печатает…'],
  [/\bFailed to send\b/gi, 'Не удалось отправить'],
  [/\bFailed to fetch\b/gi, 'Нет связи с сервером'],
  [/\bInternal Server Error\b/gi, 'Ошибка сервера'],
  [/\bBad Request\b/gi, 'Неверный запрос'],
  [/\bNot Found\b/gi, 'Не найдено'],
  [/\bPermission denied\b/gi, 'Нет доступа'],
  [/\bToday\b/g, 'Сегодня'],
  [/\bYesterday\b/g, 'Вчера'],
  [/\bSomething went wrong\b/gi, 'Что-то пошло не так'],
  [/\bPlease try again\b/gi, 'Попробуйте ещё раз'],
  [/\bOrder not found\b/gi, 'Заказ не найден'],
  [/\bInvalid credentials\b/gi, 'Неверный логин или пароль'],
  [/\bSession expired\b/gi, 'Сессия истекла — войдите снова'],
  [/\bGateway Timeout\b/gi, 'Сервер не ответил вовремя'],
  [/\bService Unavailable\b/gi, 'Сервис временно недоступен'],
];
/* armadaLocalizeChatVisibleText, add, plates … → core/app/app-armada-localize-chat-visible-text.js (фаза 7.4) */
/* applyIntervalProgressFromLog → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-crew-works.js (фаза 7.3) */
/* normalizeFleetVehicle, fleetVehicleById, lastKnownOdometerForPlate … → core/app/app-normalize-fleet-vehicle.js (фаза 7.4) */
/* driverEtoOdometerMin → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
/** Км за смену: одометр ЕТО → последняя отметка; >2000 км — не доверяем (ошибка ЕТО). */
const DRIVER_DAY_KM_MAX=2000;
/* driverShiftDayKm, driverShiftKmImplausible, driverOrderTripKm … → core/app/app-driver-shift-day-km.js (фаза 7.4) */
/**
 * Старые записи без driverId: однозначно по ФИО+парк+телефон/машина; иначе пометка логисту.
 * Имя для доступа не используется.
 */
/* resolveUniqueDriverForLegacyAssignment, migrateLegacyDriverIds, findDriverRecord … → core/app/app-resolve-unique-driver-for-legacy-assignment.js (фаза 7.4) */
/** ID водителя на смене. */
/* shiftAssignedDriverId, orderBelongsToDriver, shiftBelongsToDriver … → core/app/app-shift-assigned-driver-id.js (фаза 7.4) */
/* upsertOrder, orderById, orderCustomerIsIndividual … → core/app/app-upsert-order.js (фаза 7.4) */
/* orderHasPhantomCloseMarkers, logistMargin, logistMarginLine … → core/app/app-order-has-phantom-close-markers.js (фаза 7.4) */
/* canArriveMessage → cabinets/driver-employee/blocks/driver-trip-guards.js (фаза 7.3) */
const DRIVER_NOTIFY_KEY='armada_driver_notify_v1';
const CUSTOMER_NOTIFY_KEY_SHARED='armada_customer_notify_v1';
const driverNotifyLastAt={};
const armadaNotifyLastAt={};
const DRIVER_SCHEDULE_SEEN_KEY='armada_driver_schedule_seen_v1';
/* loadDriverScheduleSeen, saveDriverScheduleSeen, driverOrderScheduleTag … → core/app/app-load-driver-schedule-seen.js (фаза 7.4) */
/* isSameMoscowDay → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
/** Все пункты осмотра заполнены (без проверки дня). */
/* etoFieldsComplete, isEtoDone, stampShiftOwner → core/app/app-eto-fields-complete.js (фаза 7.4) */
let _migrateShiftOwnersEpoch=null;
/* migrateShiftOwners, shiftSpaceId, matchesShiftOwnerFilter … → core/app/app-migrate-shift-owners.js (фаза 7.4) */
/* maybeNotifyDriverAutoClosedShift → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
/* shiftBelongsToAdminView → cabinets/tk/roles/logist/blocks/eto-board/logist-overdue-shifts.js (фаза 7.3) */
/** Подготовить смены перед вкладкой ЕТО: владелец, поля осмотра из чата. */
let _prepareAdminEtoSig='';
/* prepareAdminEtoShifts, adminParkOpenShiftGroupCount, adminOpenShifts … → core/app/app-prepare-admin-eto-shifts.js (фаза 7.4) */
/** Слить две копии одного заказа (state.orders ↔ shift.orders). */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** Слить заказы двух копий смены — ничего не выбрасываем. */
/* mergeShiftOrders, mergeShiftMessages, detachOrderFromOtherDriverShifts … → core/app/app-merge-shift-orders.js (фаза 7.4) */
/** С сервера: закрытая смена не должна снова «открываться» у логиста при push. */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** После sync remote_ahead — не потерять локальные смены, заказы и чат. */
/* mergeLocalShifts, etrnTitulSignedScore, mergeOrderEtrn … → core/app/app-merge-local-shifts.js (фаза 7.4) */
let _migrateEtoFromMessagesEpoch=null;
const ENTRY_ASIDE={
  driver:{
    badge:'Водитель',
    title:'В дороге — всё в одном месте',
    lead:'Смена, ЕТО и заказы на телефоне. Не нужно устанавливать приложение — откройте ссылку и добавьте на экран.',
    items:['Открыть и закрыть смену','Пройти ЕТО перед выездом','Заявки, одометры, статусы'],
    foot:'<a href="help.html?role=driver">Инструкция для водителя</a> · <a href="kp.html">О сервисе</a>'
  },
  admin:{
    badge:'Администратор',
    title:'Кабинет диспетчера',
    lead:'Заявки, внутренняя биржа между перевозчиками, справочники и ЭТрН — для микро-парка.',
    items:['Создание и контроль заявок','Биржа и назначение водителей','Водители, авто, тарифы','ЭТрН и биллинг в одном окне'],
    foot:'<a href="help.html?role=admin">Помощь</a> · <a href="kp-logist.html">Для логиста</a> · <a href="/downloads/">Материалы</a>'
  },
  customer:{
    badge:'Заказчик',
    title:'Портал заказчика',
    lead:'Отправьте заявку и смотрите расчёт минимальной цены. Статус заказа — в личном кабинете.',
    items:['Новая заявка с телефона','Минимальная цена до отправки','Статус: биржа, назначен, в работе'],
    foot:'<a href="help.html?role=customer">Как это работает</a> · <a href="/kp-zakaz.html">Для заказчика</a>'
  },
  owner:{
    badge:'Перевозчик',
    title:'Кабинет частного перевозчика',
    lead:'Свой парк, заявки и документы — без отдельного приложения.',
    items:['Регистрация и свой автопарк','Заявки и смены','Тарифы и документы'],
    foot:'<a href="help.html?role=owner">Помощь</a> · <a href="/kp-owner.html">Для перевозчика</a>'
  }
};
