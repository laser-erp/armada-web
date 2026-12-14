/* Начало store.js: константы и справочники без вызовов при загрузке (пачка 36) — перенесено без изменений, порядок сохранён. Грузится ДО store.js (после частей-функций). */
/** Типы кузова ATI (61) — поиск в форме заказчика. mapTo — id для тарифа. */
const ATI_BODY_TYPES=[
  {id:"tent",ati:"тентованный",label:"тентованный",mapTo:"tent",keywords:["тент.","tent truck","тентованный"]},
  {id:"container",ati:"контейнер",label:"контейнер",mapTo:"tent",keywords:["конт.","container","контейнер"]},
  {id:"van",ati:"фургон",label:"фургон",mapTo:"tent",keywords:["фург.","van","фургон"]},
  {id:"metal",ati:"цельнометалл.",label:"цельнометалл.",mapTo:"tent",keywords:["цмет.","all-metal","цельнометалл."]},
  {id:"isotherm",ati:"изотермический",label:"изотермический",mapTo:"reefer",keywords:["изотерм","isothermal","изотермический"]},
  {id:"reefer",ati:"рефрижератор",label:"рефрижератор",mapTo:"reefer",keywords:["реф.","refrigerator","рефрижератор"]},
  {id:"reefer_multimode",ati:"реф. мультирежимный",label:"реф. мультирежимный",mapTo:"reefer",keywords:["реф.мульт.","refrigerator mult.","реф. мультирежимный"]},
  {id:"reefer_partition",ati:"реф. с перегородкой",label:"реф. с перегородкой",mapTo:"reefer",keywords:["реф.с перег.","bulkhead refr.","реф. с перегородкой"]},
  {id:"reefer_meat",ati:"реф.-тушевоз",label:"реф.-тушевоз",mapTo:"reefer",keywords:["р-туш.","meat rails ref.","реф.-тушевоз"]},
  {id:"board",ati:"бортовой",label:"бортовой",mapTo:"board",keywords:["борт.","flatbed","бортовой"]},
  {id:"open",ati:"открытый конт.",label:"открытый конт.",mapTo:"board",keywords:["откр.конт.","opentop","открытый конт."]},
  {id:"platform",ati:"площадка без бортов",label:"площадка без бортов",mapTo:"board",keywords:["безборт.","opentrailer","площадка без бортов"]},
  {id:"dump",ati:"самосвал",label:"самосвал",mapTo:"dump",keywords:["ссвл.","dump truck","самосвал"]},
  {id:"shalanda",ati:"шаланда",label:"шаланда",mapTo:"board",keywords:["шал.","barge","шаланда"]},
  {id:"oversize",ati:"негабарит",label:"негабарит",mapTo:"board",keywords:["негаб.","outsize","негабарит"]},
  {id:"lowbed",ati:"низкорамный",label:"низкорамный",mapTo:"board",keywords:["рамн.","dolly","низкорамный"]},
  {id:"lowbed_platform",ati:"низкорам.платф.",label:"низкорам.платф.",mapTo:"board",keywords:["нпл.","dolly plat.","низкорам.платф."]},
  {id:"telescopic",ati:"телескопический",label:"телескопический",mapTo:"board",keywords:["телскп.","adjustable","телескопический"]},
  {id:"tral",ati:"трал",label:"трал",mapTo:"board",keywords:["трал","tral"]},
  {id:"beam_truck",ati:"балковоз(негабарит)",label:"балковоз(негабарит)",mapTo:"board",keywords:["балк.","beam truck(ngb)","балковоз(негабарит)"]},
  {id:"bus",ati:"автобус",label:"автобус",mapTo:"board",keywords:["авт.","bus","автобус"]},
  {id:"car_carrier",ati:"автовоз",label:"автовоз",mapTo:"board",keywords:["автв.","autocart","автовоз"]},
  {id:"aerial_lift",ati:"автовышка",label:"автовышка",mapTo:"board",keywords:["вышк.","autotower","автовышка"]},
  {id:"car_transporter",ati:"автотранспортер",label:"автотранспортер",mapTo:"board",keywords:["автт.","auto carrier","автотранспортер"]},
  {id:"concrete_mixer",ati:"бетоновоз",label:"бетоновоз",mapTo:"board",keywords:["бет.","сoncrete truck","бетоновоз"]},
  {id:"bitumen_truck",ati:"битумовоз",label:"битумовоз",mapTo:"board",keywords:["битум","bitumen truck","битумовоз"]},
  {id:"fuel_tank",ati:"бензовоз",label:"бензовоз",mapTo:"board",keywords:["бенз.","fuel tank","бензовоз"]},
  {id:"offroader",ati:"вездеход",label:"вездеход",mapTo:"board",keywords:["вздхд.","off-roader","вездеход"]},
  {id:"gas_tank",ati:"газовоз",label:"газовоз",mapTo:"board",keywords:["газ.","gas","газовоз"]},
  {id:"grain",ati:"зерновоз",label:"зерновоз",mapTo:"dump",keywords:["зерн.","grain truck","зерновоз"]},
  {id:"horse_carrier",ati:"коневоз",label:"коневоз",mapTo:"board",keywords:["кони.","horse truck","коневоз"]},
  {id:"container_carrier",ati:"контейнеровоз",label:"контейнеровоз",mapTo:"board",keywords:["конт-воз","container trail.","контейнеровоз"]},
  {id:"feed_truck",ati:"кормовоз",label:"кормовоз",mapTo:"board",keywords:["корм.","furage tuck","кормовоз"]},
  {id:"crane_truck",ati:"кран",label:"кран",mapTo:"board",keywords:["кран","crane"]},
  {id:"timber",ati:"лесовоз",label:"лесовоз",mapTo:"board",keywords:["лесв.","timber truck","лесовоз"]},
  {id:"scrap_truck",ati:"ломовоз",label:"ломовоз",mapTo:"board",keywords:["лом.","scrap truck","ломовоз"]},
  {id:"manipulator",ati:"манипулятор",label:"манипулятор",mapTo:"board",keywords:["манип","manipulator","манипулятор"]},
  {id:"minibus",ati:"микроавтобус",label:"микроавтобус",mapTo:"board",keywords:["микр.","microbus","микроавтобус"]},
  {id:"flour_truck",ati:"муковоз",label:"муковоз",mapTo:"board",keywords:["мук.","flour truck","муковоз"]},
  {id:"panel_truck",ati:"панелевоз",label:"панелевоз",mapTo:"board",keywords:["панв.","panels truck","панелевоз"]},
  {id:"pickup",ati:"пикап",label:"пикап",mapTo:"board",keywords:["пикап","pickup"]},
  {id:"coil_truck",ati:"пухтовоз",label:"пухтовоз",mapTo:"board",keywords:["пухта","ripetruck","пухтовоз"]},
  {id:"pyramid",ati:"пирамида",label:"пирамида",mapTo:"board",keywords:["пирам.","pyramid","пирамида"]},
  {id:"roll_truck",ati:"рулоновоз",label:"рулоновоз",mapTo:"board",keywords:["рул.","roll truck","рулоновоз"]},
  {id:"tractor",ati:"седельный тягач",label:"седельный тягач",mapTo:"board",keywords:["тягач","tractor","седельный тягач"]},
  {id:"cattle_truck",ati:"скотовоз",label:"скотовоз",mapTo:"board",keywords:["скот.","cattle","скотовоз"]},
  {id:"glass_truck",ati:"стекловоз",label:"стекловоз",mapTo:"board",keywords:["сткл.","innloader","стекловоз"]},
  {id:"pipe_carrier",ati:"трубовоз",label:"трубовоз",mapTo:"board",keywords:["труб.","pipe truck","трубовоз"]},
  {id:"cement_truck",ati:"цементовоз",label:"цементовоз",mapTo:"board",keywords:["цем.","cement truck","цементовоз"]},
  {id:"tank",ati:"автоцистерна",label:"автоцистерна",mapTo:"tent",keywords:["автоцист.","tanker truck","автоцистерна"]},
  {id:"chip_truck",ati:"щеповоз",label:"щеповоз",mapTo:"board",keywords:["щеп.","chip truck","щеповоз"]},
  {id:"tow_truck",ati:"эвакуатор",label:"эвакуатор",mapTo:"board",keywords:["эвак.","wrecker","эвакуатор"]},
  {id:"cargo_passenger",ati:"грузопассажирский",label:"грузопассажирский",mapTo:"board",keywords:["грузпас.","dual-purpose","грузопассажирский"]},
  {id:"pole_truck",ati:"клюшковоз",label:"клюшковоз",mapTo:"board",keywords:["клюшк.","klyushkovoz","клюшковоз"]},
  {id:"garbage_truck",ati:"мусоровоз",label:"мусоровоз",mapTo:"board",keywords:["мусор.","garbage truck","мусоровоз"]},
  {id:"jumbo",ati:"jumbo",label:"Джамбо",mapTo:"board",keywords:["jumbo"]},
  {id:"tank_cont_20",ati:"20' танк-контейнер",label:"20' танк-контейнер",mapTo:"board",keywords:["20' танк-конт.","20' tank-container","20' танк-контейнер"]},
  {id:"tank_cont_40",ati:"40' танк-контейнер",label:"40' танк-контейнер",mapTo:"board",keywords:["40' танк-конт.","40' tank-container","40' танк-контейнер"]},
  {id:"mega_truck",ati:"мега фура",label:"мега фура",mapTo:"board",keywords:["мега","mega","мега фура"]},
  {id:"doppelstock",ati:"допельшток",label:"допельшток",mapTo:"board",keywords:["допельшток","doppelstock"]},
  {id:"extendable_semi",ati:"Раздвижной полуприцеп 20'/40'",label:"Раздвижной полуприцеп 20'/40'",mapTo:"board",keywords:["раздв. полу. 20'/40'","sliding semi-trailer 20'/40'","раздвижной полуприцеп 20'/40'"]},
];
const CUST_FORM_VTYPE_IDS=new Set(["tent","container","van","metal","isotherm","reefer","reefer_partition","reefer_multimode","board","open","dump","platform","shalanda"]);
/** Типы ТС в форме заказчика (группа «все закрытые»). */
const CUST_CLOSED_VEHICLE_TYPES=[
  {id:'tent', label:'Тентованный'},
  {id:'container', label:'Контейнер'},
  {id:'van', label:'Фургон'},
  {id:'metal', label:'Цельнометаллический'}
];
const CUST_ISOTHERM_VEHICLE_TYPE={id:'isotherm', label:'Изотермический'};
const CUST_REFR_VEHICLE_TYPES=[
  {id:'reefer', label:'Рефрижератор'},
  {id:'reefer_partition', label:'Реф. с перегородкой'},
  {id:'reefer_multimode', label:'Реф. мультирежимный'}
];
const CUST_OPEN_VEHICLE_TYPES=[
  {id:'board', label:'Бортовой'},
  {id:'open', label:'Открытый конт.'},
  {id:'dump', label:'Самосвал'},
  {id:'platform', label:'Площадка'},
  {id:'shalanda', label:'Шаланда'}
];
const CUST_REAR_ONLY_VEHICLE_TYPES=new Set(['container','van','metal','reefer','reefer_partition','reefer_multimode']);
const CUST_LOAD_METHODS=[
  {id:'top', label:'верхняя'},
  {id:'side', label:'боковая'},
  {id:'rear', label:'задняя'},
  {id:'full_tent', label:'с полной растентовкой'},
  {id:'remove_crossbars', label:'со снятием поперечных перекладин'},
  {id:'remove_posts', label:'со снятием стоек'},
  {id:'no_gates', label:'без ворот'},
  {id:'tail_lift', label:'гидроборт'},
  {id:'ramps', label:'аппарели'},
  {id:'crate', label:'с обрешеткой'},
  {id:'boards', label:'с бортами'},
  {id:'side_both', label:'боковая с двух сторон'},
  {id:'pour', label:'налив'},
  {id:'pneumatic', label:'пневматический'},
  {id:'hydraulic', label:'гидравлический'},
  {id:'electric', label:'электрический'},
  {id:'diesel_compressor', label:'дизельный компрессор'}
];
const CUST_UNLOAD_METHODS=CUST_LOAD_METHODS.slice();
const CUST_TENT_LOAD_IDS=['top','side','rear','full_tent','remove_crossbars','remove_posts','no_gates','tail_lift','ramps','side_both'];
const CUST_OPEN_LOAD_IDS=['top','side','rear','full_tent','remove_crossbars','tail_lift','ramps','boards','crate','side_both'];
const CUST_DUMP_LOAD_IDS=['top','rear','side']; // справочник Аси: самосвал — задняя, боковая (двусторонняя), верхняя
const CUST_SPECIALIZED_LOAD_IDS={
  tank:['pour'],
  grain:['top','pour','pneumatic'],
  timber:['top','side','rear','ramps','crate','boards'],
  lowbed:['rear','ramps','tail_lift'],
  car_carrier:['rear','ramps'],
  manipulator:['rear','top','side','tail_lift'],
  // справочник кузовов Аси (docs/СПРАВОЧНИК_КУЗОВОВ_2026-10-05.csv, колонка loadingMethods) — типы, которые раньше шли на общий набор
  jumbo:['rear','side','top'],
  mega_truck:['rear','side','top'],
  doppelstock:['rear','side'],
  telescopic:['side','top'],
  container_carrier:['top'],
  tral:['top'],
  panel_truck:['side','top'],
  scrap_truck:['top'],
  cattle_truck:['rear']
};
const CUST_PACKAGING_TYPES=[
  {id:'pallets', label:'Паллеты'},
  {id:'boxes', label:'Короба / места'},
  {id:'bulk', label:'Россыпь / навал'},
  {id:'oversize', label:'Негабарит'},
  {id:'other', label:'Другое'}
];
const CARGO_KINDS=[
  {id:'general', label:'Обычный груз'},
  {id:'food', label:'Продукты'},
  {id:'bulk', label:'Навалочный / сыпучий'},
  {id:'other', label:'Другое'}
];
const VEHICLE_ASSIGN_BLOCK_PARAM_KEYS=['госномер','тип кузова','грузоподъёмность'];
const VEHICLE_DIMENSION_PARAM_KEYS=['длина кузова','ширина кузова','высота кузова'];
const VEHICLE_REQUIRED_PARAM_PHRASE={
  'госномер':'нет госномера',
  'тип кузова':'нет типа кузова',
  'грузоподъёмность':'нет грузоподъёмности',
  'длина кузова':'нет длины кузова',
  'ширина кузова':'нет ширины кузова',
  'высота кузова':'нет высоты кузова',
  'внутренняя высота кузова':'нет внутренней высоты кузова',
  'высота бортов':'нет высоты бортов',
  'высота пола от земли':'нет погрузочной высоты',
  'погрузочная высота':'нет погрузочной высоты'
};
const _geoCache=new Map();
const _suggestCache=new Map();
/* suggestAddresses, geocodeAddress, wireAddressAutocomplete … → core/store/store-suggest-addresses.js (фаза 7.4) */
const DEFAULT_OWN_COMPANIES=[
  {name:"ООО «Армада»", roles:["own"], note:"Оператор платформы — свой кабинет"}
];
const DEFAULT_ADMINS=[
  {id:"admin-super", name:"Наволоцкий Е.Н.", pin:"", isSuper:true}
];
/** Старые тестовые учётки — вычищаем при каждой миграции, даже если старый браузер вернул их с кэша */
const RETIRED_ADMIN_IDS=new Set(["admin-dispatcher"]);
const RETIRED_ADMIN_NAMES=new Set(["диспетчер"]);
/** Дубликат заказа Наволоцкого на ИП Нечаев — не воскрешать из кэша вкладок */
const RETIRED_ORDER_IDS=new Set(["2b08ea51-8d08-4377-8f0d-80aa3b417dda"]);
const DRIVER_INVITE_TTL_MS=7*24*60*60*1000;
const KEY="armada_app_v5";
const OLD_KEY="armada_app_v4";
/** Этап 6: узкий кэш вместо полного state (без PIN и чужих кабинетов). */
const LOCAL_CACHE_KEY="armada_local_cache_v1";
const DEVICE_KEY="armada_admin_device";
const ADMIN_SESSION_KEY="armada_admin_session_v1";
/** PIN подтверждён в этой вкладке (для /a — не пускать без PIN). */
const ADMIN_PIN_OK_KEY="armada_admin_pin_ok_v1";
/** @deprecated legacy — миграция в role/sync ключи при первом чтении */
const ARMADA_API_TOKEN_KEY="armada_api_token_v1";
const ARMADA_API_ROLE_TOKEN_KEY="armada_api_role_token_v1";
const ARMADA_API_SYNC_TOKEN_KEY="armada_api_sync_token_v1";
const LAST_ROLE_KEY="armada_last_role_v1";
const PRESENCE_ONLINE_MS=90*1000;
const PRESENCE_TICK_MS=25*1000;
/** Живые роли (20.10): частый опрос при видимой вкладке — одна константа (10–15 с). */
const AUTO_SYNC_VISIBLE_MS=20*1000;
const AUTO_SYNC_MS=55*1000;
const AUTO_SYNC_SLOW_MS=70*1000;
const FETCH_TIMEOUT_MS=8000;
const PATCH_TIMEOUT_MS=25000;
const FETCH_PREFLIGHT_MS=4000;
const INIT_FETCH_MS=3500;
const PERSIST_DEBOUNCE_MS=2200;
const SYNC_BACKOFF_MAX_MS=90000;
const DEFAULT_FINANCE={markupPercent:15,cityKmThreshold:100,suburbKmThreshold:30,minWorkHours:4,podachaHours:1,podachaEmptyKmLimit:20,defaultRatePerHourWork:0,defaultRatePerKmCash:80,ratePerKmOutsideKad:0,payloadFromTons:0,bodyMultReefer:1.25,bodyMultDump:1.15,heavyTonsFrom:20,heavyMult:1.15,logistFeePercent:10};
