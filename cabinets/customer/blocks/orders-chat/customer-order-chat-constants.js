/* АРМАДА customer / orders-chat — константы и состояние чата (фаза 4.1c) */
/* АРМАДА customer / orders-chat — чат-помощник, черновик, режим форма/чат (фаза 4.1) */
/* --- Чат-помощник (гибрид форма + чат, MVP без ИИ) --- */
const CUST_CHAT_MODE_KEY='armada_customer_order_mode_v1';
const CUST_CHAT_STEPS=[
  {id:'cargo', title:'Груз'},
  {id:'when', title:'Когда'},
  {id:'load', title:'Загрузка'},
  {id:'unload', title:'Выгрузка'},
  {id:'loadContact', title:'Контакт загрузки'},
  {id:'shipper', title:'Грузоотправитель'},
  {id:'unloadContact', title:'Контакт выгрузки'},
  {id:'body', title:'Кузов'},
  {id:'loadMethod', title:'Погрузка'},
  {id:'unloadMethod', title:'Выгрузка'},
  {id:'summary', title:'Подтверждение'}
];
const CUST_CHAT_BODY_CHIPS=[
  {id:'tent', label:'Тент', vtype:'tent'},
  {id:'van', label:'Фургон', vtype:'van'},
  {id:'reefer', label:'Реф', vtype:'reefer'},
  {id:'platform', label:'Площадка', vtype:'platform'}
];
const CUST_CHAT_BODY_FORM_FALLBACK={id:'form', label:'Способ погрузки → форма', vtype:null};
const CUST_CHAT_VTYPE_POPULAR=['tent','van','reefer','platform','board','isotherm','container','lowbed','dump','timber','metal','reefer_partition'];
const CUST_CHAT_STATE_KEY='armada_customer_chat_state_v1';
const CUST_ORDER_DRAFT_PREFIX='armada_customer_order_draft_v1';
const CUST_LAST_SUBMIT_PREFIX='armada_customer_last_submit_v1';
const CUST_ORDER_DRAFT_TTL_MS=7*24*60*60*1000;
const CUST_ORDER_DRAFT_FIELD_IDS=[
  'cust-cargo-text','cust-cargo-places','cust-cargo-volume','cust-cargo-packaging',
  'cust-cargo-temp-from','cust-cargo-temp-to','cust-weight-value','cust-weight-unit',
  'cust-vehicle-date','cust-vehicle-time','cust-load','cust-unload',
  'cust-load-note','cust-unload-note','cust-loading-contact-name','cust-loading-contact-phone',
  'cust-unloading-contact-name','cust-unloading-contact-phone',
  'cust-shipper-name','cust-shipper-inn','cust-shipper-phone',
  'cust-shipper-kpp','cust-shipper-ogrn','cust-shipper-address',
  'cust-consignee-name','cust-consignee-inn','cust-consignee-kpp','cust-consignee-ogrn','cust-consignee-address',
  'cust-consignee-contact-name','cust-consignee-contact-phone',
  'cust-trip-price','cust-pricing-mode','cust-shift-code',
  'cust-trip-km-limit','cust-trip-load-min','cust-trip-unload-min',
  'cust-price',
  'cust-req-l','cust-req-w','cust-req-h','cust-book-plate','cust-fulfillment',
  'cust-body-type','cust-cargo-kind','cust-trip-mode'
];
const CUST_ORDER_DRAFT_CHECK_IDS=['cust-cargo-fragile','cust-cargo-temp','cust-vehicle-date-cal-toggle','cust-load-match-all','cust-unload-match-all','cust-shipper-same','cust-consignee-same','cust-unload-phone-same'];
let customerChat={messages:[], stepIndex:0, data:{}, summaryReady:false};
/** Инициал бота в чате /z — кириллическая «А» (Armada), не латинская A. */
const CUST_CHAT_BOT_AVATAR='\u0410';
const CUST_CHAT_GENERIC_NAME_RE=/^(контакт|contact|клиент|заказчик|гость|—|-)$/i;
let customerDraftSaveTimer=null;
let customerDraftApplying=false;
let customerDraftPromptLoaded=null;
let customerDraftSaveMutedUntil=0;
