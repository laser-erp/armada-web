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
      skipIf:()=>!isMobile()
    },
    {
      title:'Разделы',
      body:'<p><strong>Рабочий стол логиста</strong> — заказы и машины вашего перевозчика. <strong>ЕТО</strong> — техосмотры.</p><p><strong>Биржа</strong> в меню видна, если в тарифе кабинета включён модуль «Биржа» и ваша фирма работает как биржевой логист (без своего парка в справочнике). <strong>Настройки кабинета</strong> — профиль компании, сотрудники, свой автопарк, контрагенты.</p>',
      target:()=>document.querySelector('.admin-sidebar-nav'),
      placement:()=>isMobile()?'bottom':'right',
      onEnter(){
        if(isMobile() && typeof openAdminSidebar==='function'){
          const sb=document.getElementById('admin-sidebar');
          if(sb && !sb.classList.contains('open')) openAdminSidebar();
        }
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
      placement:()=>isMobile()?'top':'bottom'
    },
    {
      title:'ЭТрН на карточке',
      body:'<p>T1 — грузоотправитель, T2 — перевозчик на погрузке, T3 — грузополучатель на выгрузке, T4 — подтверждение доставки перевозчиком. После T1 на карточке — <strong>«Подписать T2»</strong>.</p><p>Подробнее — <a href="help.html?role=admin#etrn" target="_blank" rel="noopener">раздел помощи про ЭТрН</a>.</p>',
      target:'admin-filters',
      placement:()=>isMobile()?'top':'bottom',
      skipIf:()=>!document.getElementById('admin-filters')
    },
    {
      title:'Настройки кабинета',
      body:'<p>Здесь настраивается всё для работы: профиль компании, сотрудники (водители и PIN), свой автопарк и тариф ₽/км и ₽/ч, контрагенты и портал заказчика.</p><p>Тур можно перезапустить: «Помощь» в меню.</p>',
      target:'admin-cabinet-settings-btn',
      skipIf:()=>{ const g=document.getElementById('admin-cabinet-settings-btn'); return !g||g.hidden; }, // настройки — только руководителю
      placement:()=>isMobile()?'bottom':'right',
      onEnter(){
        if(isMobile() && typeof openAdminSidebar==='function'){
          const sb=document.getElementById('admin-sidebar');
          if(sb && !sb.classList.contains('open')) openAdminSidebar();
        }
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
      target:()=>document.querySelector('#customer-portal .form-section'),
      placement:'bottom'
    },
    {
      title:'Расчёт цены',
      body:'<p>Здесь появится <strong>минимальная цена</strong> по тарифу перевозчика. Вашу цену можно поднять, но не ниже минимума.</p>',
      target:'cust-price-preview',
      placement:'bottom'
    },
    {
      title:'Отправка заявки',
      body:'<p>После отправки заявка появится у перевозчика во «Входящих». Если у него включена биржа — заказ могут взять и партнёры.</p>',
      target:'cust-submit',
      placement:'top'
    },
    {
      title:'Мои заявки',
      body:'<p>Статусы: на бирже, назначен, в работе, закрыт. История ваших отправок.</p><p>Инструкция: <a href="help.html?role=customer" target="_blank" rel="noopener">Помощь заказчику</a>.</p>',
      target:'cust-orders-list',
      placement:'top'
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
