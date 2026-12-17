/* АРМАДА — welcome wizard и пошаговые туры (онбординг) */
const KEYS={
  rolesWelcome:'armada_onboard_roles_welcome_v1',
  admin:'armada_onboard_admin_v1',
  driver:'armada_onboard_driver_v1',
  customer:'armada_onboard_customer_v1'
};

let overlayEl=null;
let tooltipEl=null;
let tourKey='';
let steps=[];
let stepIdx=0;
let welcomeEl=null;

const MOBILE_TOUR_EDGE=16;

const ROLES_WELCOME=[
  {
    title:'Добро пожаловать в АРМАДА',
    body:'<p>Сервис для учёта перевозок: заказы, смены водителей, <strong>ЕТО</strong> (ежедневный техосмотр), биржа заявок и финансы.</p><p>Работает в браузере на телефоне и на компьютере.</p>'
  },
  {
    title:'Три роли входа',
    body:'<p><strong>Водитель</strong> — открыть смену, пройти ЕТО, вести заказы в дороге.</p><p><strong>Администратор</strong> — создавать заявки, биржа, справочники (авто, водители, тарифы).</p><p><strong>Заказчик</strong> — отправить свою заявку и видеть расчёт минимальной цены.</p>'
  },
  {
    title:'Синхронизация и офлайн',
    body:'<p>Данные сохраняются в браузере и на сервере. Если сеть пропала, водитель может продолжить — при появлении связи всё отправится.</p><p>На экране входа при проблемах с сервером появится подсказка «Нет связи».</p>'
  },
  {
    title:'Как начать',
    body:'<p>1. Откройте свою страницу входа: <strong>водитель</strong>, <strong>администратор</strong> или <strong>заказчик</strong> (ссылки на экране выбора роли).</p><p>2. PIN выдаёт администратор перевозчика.</p><p>3. Инструкции по ролям: <a href="help.html?role=carrier" target="_blank" rel="noopener">перевозчик</a>, <a href="help.html?role=customer" target="_blank" rel="noopener">заказчик</a>.</p>'
  }
];

const TOURS={
  admin:[
    {
      title:'Меню админки',
      body:'<p>Откройте меню ☰ — там разделы, помощь и выход.</p>',
      target:'admin-menu-toggle',
      placement:'bottom',
      skipIf:()=>!isMobile(),
      onEnter(){
        if(isMobile() && typeof closeAdminSidebar==='function') closeAdminSidebar();
      }
    },
    {
      title:'Разделы',
      body:'<p><strong>Рабочий стол логиста</strong> — заказы и машины вашего перевозчика. <strong>ЕТО</strong> — техосмотры.</p><p><strong>Биржа</strong> в меню видна, если в тарифе кабинета включён модуль «Биржа» и ваша фирма работает как биржевой логист (без своего парка в справочнике). <strong>Настройки кабинета</strong> — профиль компании, сотрудники, свой автопарк, контрагенты.</p>',
      // 17.12: на телефоне весь список разделов выше экрана и тултип его перекрывал — ведём к активному пункту меню
      target:()=>{
        const nav=document.querySelector('.admin-sidebar-nav');
        if(isMobile() && nav){
          const item=nav.querySelector('.admin-nav-item.on') || nav.querySelector('.admin-nav-item');
          if(item && onbIsVisible(item)) return item;
        }
        return nav;
      },
      fallback:['.admin-sidebar-nav','#admin-sidebar'],
      placement:()=>isMobile()?'bottom':'right',
      onEnter(){
        if(isMobile() && typeof openAdminSidebar==='function'){
          const sb=document.getElementById('admin-sidebar');
          if(sb && !sb.classList.contains('open')) openAdminSidebar();
        }
      },
      onLeave(){
        if(isMobile() && typeof closeAdminSidebar==='function') closeAdminSidebar();
      }
    },
    {
      title:'Новый заказ',
      body:'<p><strong>+ Заказ</strong> — новая заявка: заказчик, маршрут, цена. Сначала назначаете свой парк; остаток можно отправить на <strong>Биржу</strong>, если модуль биржи включён в тарифе.</p>',
      target:'admin-new',
      placement:()=>isMobile()?'top':'bottom',
      onEnter(){
        if(isMobile() && typeof closeAdminSidebar==='function') closeAdminSidebar();
      }
    },
    {
      title:'Виды заказов',
      body:'<p>Сначала открывается <strong>канбан</strong> (колонки: входящие, назначен, на бирже, в работе, закрыт). Просроченная подача помечается «просрочена».</p><p>Переключатель: <strong>Список</strong> (фильтры по статусу), <strong>Лента дня</strong> — расписание машин по часам.</p>',
      target:'admin-orders-view-toggle',
      placement:()=>isMobile()?'top':'bottom',
      onEnter(){
        if(isMobile() && typeof closeAdminSidebar==='function') closeAdminSidebar();
      }
    },
    {
      title:'ЭТрН на карточке',
      body:'<p>T1 — грузоотправитель, T2 — перевозчик на погрузке, T3 — грузополучатель на выгрузке, T4 — подтверждение доставки перевозчиком. После T1 на карточке — <strong>«Подписать T2»</strong>.</p><p>Подробнее — <a href="help.html?role=admin#etrn" target="_blank" rel="noopener">раздел помощи про ЭТрН</a>.</p>',
      // 17.12: на телефоне фильтры скрыты — ведём к первой заявке в списке (там карточка и ЭТрН)
      target:()=>{
        const f=document.getElementById('admin-filters');
        if(onbIsVisible(f)) return f;
        if(isMobile()){
          const list=document.getElementById('admin-list');
          // сначала конкретная заявка (.park-list-row / карточка), затем группа заказов, затем весь список
          const row=list && (list.querySelector('.park-list-row[data-order-card], .park-list-row') || list.querySelector('.admin-cards .order-card, .admin-cards .card'));
          if(row && onbIsVisible(row)) return row;
          const group=list && list.querySelector('.admin-cards .day-card');
          if(group && onbIsVisible(group)) return group;
          const cards=list && list.querySelector('.admin-cards');
          if(cards && onbIsVisible(cards)) return cards;
          return list || document.getElementById('admin-orders-view-toggle');
        }
        return f;
      },
      fallback:['#admin-list .park-list-row','#admin-list .admin-cards .day-card','#admin-list .admin-cards','#admin-orders-view-toggle','#admin-list'],
      placement:()=>isMobile()?'bottom':'bottom',
      skipIf:()=>!document.getElementById('admin-list'),
      onEnter(){
        if(isMobile() && typeof closeAdminSidebar==='function') closeAdminSidebar();
      }
    },
    {
      title:'Настройки кабинета',
      body:'<p>Здесь настраивается всё для работы: профиль компании, сотрудники (водители и PIN), свой автопарк и тариф ₽/км и ₽/ч, контрагенты и портал заказчика.</p><p>Тур можно перезапустить: «Помощь» в меню.</p>',
      // 17.12: на ПК — шестерёнка в топбаре; на телефоне её нет, ведём к пункту «Настройки кабинета» в меню
      target:()=>{
        if(isMobile()){
          const item=document.getElementById('admin-nav-settings');
          if(item && onbIsVisible(item)) return item;
        }
        return document.getElementById('admin-cabinet-settings-btn') || document.getElementById('admin-nav-settings');
      },
      fallback:['#admin-nav-settings','#admin-cabinet-settings-btn','#admin-sidebar .admin-nav-item'],
      skipIf:()=>{
        const g=document.getElementById('admin-cabinet-settings-btn');
        const item=document.getElementById('admin-nav-settings');
        return !onbIsVisible(g) && !onbIsVisible(item);
      }, // настройки — только руководителю
      placement:()=>isMobile()?'bottom':'right',
      onEnter(){
        if(isMobile() && typeof openAdminSidebar==='function'){
          const sb=document.getElementById('admin-sidebar');
          if(sb && !sb.classList.contains('open')) openAdminSidebar();
        }
      },
      onLeave(){
        if(isMobile() && typeof closeAdminSidebar==='function') closeAdminSidebar();
      }
    }
  ],
  driver:[
    {
      title:'Главная',
      body:'<p>Сводка дня: километры, заработок и статус смены.</p><p>Баннеры «Выехал» / «Прибыл» и смена статуса заказа — на «Главной». Ежедневный осмотр — во вкладке «ЕТО».</p>',
      target:'btn-home',
      placement:'top'
    },
    {
      title:'ЕТО',
      body:'<p>Ежедневный техосмотр перед выездом: авто, одометр, жидкости, свет.</p><p>Откройте вкладку «ЕТО» внизу → «Открыть смену» (если смены ещё нет). Все шаги осмотра — на этой же вкладке, в чате и форме ниже. Без завершённого ЕТО заказы в работу не берутся.</p>',
      target:'btn-eto',
      placement:'top'
    },
    {
      title:'Заявки',
      body:'<p>Все ваши заказы: выехал, прибыл, одометры, маршрут. В карточке — действия по шагам (в том числе «Печать бланка ТН», если бумажная накладная).</p><p>Если накладная электронная (ЭТрН): T1 — грузоотправитель; на погрузке вы подписываете T2 (приём к перевозке). После выезда — QR для инспектора. На выгрузке T3 подписывает грузополучатель, вы — T4 (подтверждение доставки).</p>',
      target:'btn-orders',
      placement:'top'
    },
    {
      title:'История смен',
      body:'<p>Закрытые смены: дата, авто, пробег, заказы в смене.</p>',
      target:'btn-shifts',
      placement:'top'
    },
    {
      title:'Профиль водителя',
      body:'<p>Начисления и ожидающие расчёта суммы, уведомления, выход.</p><p>Подсказки и полная инструкция — в профиле или на <a href="help.html?role=driver" target="_blank" rel="noopener">странице помощи водителя</a>.</p>',
      target:'btn-cabinet',
      placement:'top'
    }
  ],
  customer:[
    {
      title:'Новая заявка',
      body:'<p>Укажите адреса загрузки и выгрузки, дату подачи ТС, тоннаж и ориентиры км/часов — для расчёта минимальной цены.</p>',
      // 17.12: ведём к первой секции формы (а не ко всему 3000-пиксельному form-section) и прокручиваем в кадр
      target:()=>document.querySelector('#customer-portal .cust-form-block[data-cust-step="cargo"]') || document.querySelector('#customer-portal .form-section'),
      fallback:['#customer-portal .cust-form-block[data-cust-step="cargo"]','#customer-portal .form-section','#cust-order-form'],
      placement:()=>isMobile()?'bottom':'right',
      onEnter(){
        try{ if(typeof setCustomerPortalTab==='function' && typeof custPortalTab!=='undefined' && custPortalTab!=='new') setCustomerPortalTab('new'); }catch(_){}
      }
    },
    {
      title:'Расчёт цены',
      body:'<p>Здесь появится <strong>минимальная цена</strong> по тарифу перевозчика. Вашу цену можно поднять, но не ниже минимума.</p>',
      // 17.12: #cust-price-preview может быть скрыт/пуст до выбора транспорта — ведём к видимому разделу «Условия и цена»
      target:()=>{
        const price=document.getElementById('cust-price-preview');
        if(onbIsVisible(price)) return price;
        const terms=document.querySelector('#customer-portal .cust-form-block[data-cust-step="terms"]');
        if(terms && onbIsVisible(terms)){
          // на телефоне высокая карточка + тултип не помещаются — подсвечиваем шапку раздела «Условия и цена»
          if(isMobile() && terms.getBoundingClientRect().height > (window.innerHeight||844)-300){
            return terms.querySelector('.cust-form-block-head') || terms;
          }
          return terms;
        }
        return null;
      },
      fallback:['#customer-portal .cust-form-block[data-cust-step="terms"]','#customer-portal .form-section','#cust-order-form'],
      placement:()=>isMobile()?'bottom':'right',
      onEnter(){
        try{ if(typeof setCustomerPortalTab==='function' && typeof custPortalTab!=='undefined' && custPortalTab!=='new') setCustomerPortalTab('new'); }catch(_){}
      }
    },
    {
      title:'Отправка заявки',
      body:'<p>После отправки заявка появится у перевозчика во «Входящих». Если у него включена биржа — заказ могут взять и партнёры.</p>',
      target:'cust-submit',
      fallback:['#customer-portal .cust-form-block[data-cust-step="terms"]','#customer-portal .form-section'],
      placement:()=>isMobile()?'top':'right',
      onEnter(){
        try{ if(typeof setCustomerPortalTab==='function' && typeof custPortalTab!=='undefined' && custPortalTab!=='new') setCustomerPortalTab('new'); }catch(_){}
      }
    },
    {
      title:'Мои заявки',
      body:'<p>Статусы: на бирже, назначен, в работе, закрыт. История ваших отправок.</p><p>Инструкция: <a href="help.html?role=customer" target="_blank" rel="noopener">Помощь заказчику</a>.</p>',
      // 17.12: список «Мои заявки» на вкладке «Новая заявка» скрыт, поэтому ведём к видимой ссылке
      // «Мои заявки» в «Связанных разделах» (или к пункту меню), не уводя с формы и не закрывая тур.
      target:'cust-orders-list',
      fallback:[
        '#cust-form-checklist .cust-link-row[data-cust-goto="orders"]',
        '#cust-portal-tabs [data-cust-tab="orders"]',
        '#customer-portal #cust-tab-orders .cust-page-head',
        '#customer-portal .cust-page-head'
      ],
      placement:()=>isMobile()?'bottom':'left'
    }
  ]
};

window.ArmadaOnboarding={
  showRolesWelcome,
  maybeAdmin,
  maybeDriver,
  maybeCustomer,
  replay,
  openHelp,
  openRoleHelpMenu,
  resetAll(){
    Object.values(KEYS).forEach(k=>{
      try{
        localStorage.removeItem(k);
        const s=userSuffix();
        if(s) localStorage.removeItem(k+'_'+s);
      }catch(_){}
    });
  }
};
