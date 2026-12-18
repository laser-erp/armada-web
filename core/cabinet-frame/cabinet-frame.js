/* ==========================================================================
   АРМАДА — единый каркас кабинета (Вариант 1): шапка (eyebrow · H1 · подзаголовок ·
   основная кнопка справа) + ряд вкладок 6 разделов + синхронизация с меню.

   ВАЖНО: бизнес-логика не переписывается. Вкладки и пункты меню вызывают те же
   существующие функции: openCabinetSettings(...), openCatalogsFromCabinet(...),
   openAdminProfile(), openCounterpartyEditorFromCabinet(...).
   Разметка контента остаётся в своих экранах; этот файл только рисует общий каркас
   поверх него, считает счётчики и синхронизирует активную вкладку/пункт меню.

   Стили — /redesign-cabinet-unified.css (классы .cab-ui / .cab-frame / .cab-tabbar /
   .cab-card / .cab-btn); они не завязаны на #admin-* и переиспользуемы для /z и /o.

   Фаза 1: каркас + вкладки + шапка + единые карточки. Фаза 2 (позже): правые
   сводные карточки (банк, как входят, сводка парка). Шапка компании из Варианта 3
   добавляется отдельным блоком между .cab-head и .cab-tabbar (см. cabinetFrameHtml).
   ========================================================================== */

var CAB_FRAME_TABS = [
  { key: 'company', label: 'Компания', nav: 'cab:profile-company', count: null },
  { key: 'staff', label: 'Сотрудники', nav: 'cab:staff', count: 'staff' },
  { key: 'fleet', label: 'Автопарк', nav: 'cab:fleet', count: 'fleet' },
  { key: 'counterparties', label: 'Контрагенты', nav: 'cab:counterparties', count: 'counterparties' },
  { key: 'billing', label: 'Тарифы и оплата', nav: 'cab:billing', count: null },
  { key: 'payroll', label: 'Бухгалтерия', nav: 'cab:payroll', count: null },
  { key: 'logist', label: 'Логист', nav: 'profile', count: null },
];

var CAB_FRAME_NAV_TO_KEY = {
  'cab:profile-company': 'company',
  'cab:staff': 'staff',
  'cab:fleet': 'fleet',
  'cab:counterparties': 'counterparties',
  'cab:billing': 'billing',
  'cab:payroll': 'payroll',
  profile: 'logist',
};

var CAB_FRAME_KEY_TO_NAV = {
  company: 'cab:profile-company',
  staff: 'cab:staff',
  fleet: 'cab:fleet',
  counterparties: 'cab:counterparties',
  billing: 'cab:billing',
  payroll: 'cab:payroll',
  logist: 'profile',
};

/* Заголовки/подзаголовки разделов. Ключи-«подвиды» (drivers/vehicles/finance/contracts)
   подсвечивают родительскую вкладку, но имеют свой подзаголовок. */
var CAB_FRAME_META = {
  company: {
    h1: 'Компания',
    sub: 'Реквизиты, банк и контакты компании — подставляются в счета, акты и договоры-заявки.',
  },
  staff: {
    h1: 'Сотрудники',
    sub: 'Кто работает в кабинете: руководитель, логисты, водители, механики и бухгалтеры. Доступ настраивается ролью.',
  },
  fleet: {
    h1: 'Свой автопарк',
    sub: 'Машины, документы и тариф. Габариты и тоннаж — в подборе транспорта и заявках.',
  },
  counterparties: {
    h1: 'Контрагенты',
    sub: 'Справочник заказчиков и перевозчиков: реквизиты, роли, договоры и адреса.',
  },
  billing: {
    h1: 'Тарифы и оплата',
    sub: 'Текущий тариф, лимиты, срок оплаты и история платежей.',
  },
  payroll: {
    h1: 'Бухгалтерия',
    sub: 'Начисления, выплаты и остаток по водителям. Баланс собирается из операций.',
  },
  logist: {
    h1: 'Логист',
    sub: 'Личные данные, печать, подпись и доступ в кабинет.',
  },
  hub: {
    h1: 'Настройки кабинета',
    sub: 'Всё для настройки кабинета: реквизиты, сотрудники, парк, контрагенты, тарифы и оформление.',
  },
  theme: {
    h1: 'Оформление кабинета',
    sub: 'Тема, цвет, логотип и подпись для заказчиков: кабинет логиста, водители и портал.',
  },
  'doc-expiry': {
    h1: 'Сроки документов',
    sub: 'Пороги напоминаний и сводка по срокам документов парка и водителей.',
  },
  drivers: {
    h1: 'Сотрудники',
    sub: 'Водители кабинета: документы, телефон и доступ на /v/ по телефону и PIN.',
  },
  vehicles: {
    h1: 'Свой автопарк',
    sub: 'Машины парка: тип кузова, тоннаж, габариты, сроки документов и тариф.',
  },
  finance: {
    h1: 'Свой автопарк',
    sub: 'Тариф фирмы: ₽/км, ₽/ч и пакет — из него считаются заявки.',
  },
  contracts: {
    h1: 'Контрагенты',
    sub: 'Журнал договоров с заказчиками и перевозчиками.',
  },
  customers: {
    h1: 'Контрагенты',
    sub: 'Заказчики и контрагенты с ролью «заказчик».',
  },
};

var CAB_FRAME_ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  sparkles: '<path d="M12 3l1.8 4.9L18.7 9.7l-4.9 1.8L12 16.4l-1.8-4.9L5.3 9.7l4.9-1.8L12 3z"/><path d="M19 15l.7 1.9 1.9.7-1.9.7L19 20.2l-.7-1.9-1.9-.7 1.9-.7L19 15z"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  doc: '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/>',
};

function cabinetFrameEsc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

/** Декодируем HTML-сущности из названия фирмы (как escDisplay), затем экранируем один раз. */
function cabinetFrameText(v) {
  var s = String(v == null ? '' : v);
  if (typeof armadaDecodeHtmlEntities === 'function') {
    try { s = armadaDecodeHtmlEntities(s); } catch (_) {}
  }
  return cabinetFrameEsc(s);
}

/** ПК-режим каркаса (>=800px): на мобиле .cab-ui не добавляем — остаются прежние мобильные стили. */
function cabinetFrameDesktop() {
  try {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !!window.matchMedia('(min-width:800px)').matches;
  } catch (_) { return true; }
}

function cabinetFrameEl(id) {
  try {
    if (typeof document === 'undefined' || !document || !document.getElementById) return null;
    return document.getElementById(id);
  } catch (_) { return null; }
}

function cabinetFrameIcon(name) {
  var body = CAB_FRAME_ICONS[name] || '';
  if (!body) return '';
  return '<svg class="cab-ic" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
}

/** Название фирмы для eyebrow: «Кабинет · ООО «Армада»». */
function cabinetFrameCompanyName() {
  var name = '';
  try {
    if (typeof currentOwnCompany === 'function') {
      var co = currentOwnCompany();
      if (co && co.name) name = String(co.name);
    }
  } catch (_) {}
  if (!name) {
    try {
      var sid = typeof cabinetSettingsEffectiveSpaceId === 'function'
        ? cabinetSettingsEffectiveSpaceId()
        : (typeof currentSpaceId === 'function' ? currentSpaceId() : null);
      var sp = sid && typeof findSpaceById === 'function' ? findSpaceById(sid) : null;
      if (sp && sp.name) name = String(sp.name);
    } catch (_) {}
  }
  if (!name) {
    try {
      if (typeof currentAdmin !== 'undefined' && currentAdmin && currentAdmin.name) name = String(currentAdmin.name);
    } catch (_) {}
  }
  return name || 'Кабинет';
}

/** Счётчики для вкладок: сотрудники (люди в кабинете), машины, контрагенты. */
function cabinetFrameCounts() {
  var out = { staff: 0, fleet: 0, counterparties: 0 };
  try {
    var sid = typeof cabinetStaffEffectiveSpaceId === 'function'
      ? cabinetStaffEffectiveSpaceId()
      : (typeof currentSpaceId === 'function' ? currentSpaceId() : null);
    if (sid && typeof cabinetStaffAdminsForSpace === 'function') {
      var admins = cabinetStaffAdminsForSpace(sid) || [];
      var sp = typeof findSpaceById === 'function' ? findSpaceById(sid) : null;
      var owner = sp && sp.adminId ? sp.adminId : null;
      if (typeof cabinetStaffPeople === 'function' && typeof state !== 'undefined' && state) {
        out.staff = cabinetStaffPeople(sid, admins, owner).length;
      } else {
        out.staff = admins.length;
      }
    }
  } catch (_) {}
  try {
    if (typeof cabinetSettingsStats === 'function') {
      var st = cabinetSettingsStats() || {};
      out.fleet = +st.veh || 0;
      out.counterparties = +st.counterparties || 0;
    }
  } catch (_) {}
  return out;
}

/** Компании в области «Профиль компании» (как в openCatalogs: не «заказчики»-партнёры). */
function cabinetFrameCompaniesInScope() {
  try {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.companies)) return [];
    // список «Компании» — все компании кабинета (не сужаем по выбранной фирме, как и в openCatalogs)
    return state.companies.filter(function (c) {
      if (!c) return false;
      if (typeof companyInMySpace === 'function' && !companyInMySpace(c)) return false;
      if (typeof isSpaceShadowCompany === 'function' && isSpaceShadowCompany(c)) return false;
      if (typeof catalogCompanyIsPartnerCustomer === 'function' && catalogCompanyIsPartnerCustomer(c)) return false;
      return true;
    });
  } catch (_) { return []; }
}

function cabinetFrameVisibleScreen() {
  var ids = ['admin-cabinet-settings-screen', 'admin-catalogs-screen', 'admin-profile-screen'];
  for (var i = 0; i < ids.length; i++) {
    var el = cabinetFrameEl(ids[i]);
    if (el && el.classList && el.classList.contains('show')) return ids[i];
  }
  return null;
}

/** HTML шапки и вкладок. Сюда позже встраивается шапка компании из Варианта 3. */
function cabinetFrameHtml(o) {
  o = o || {};
  var acts = (o.actions || []).map(function (a, i) {
    var variant = a.variant === 'outline' ? 'cab-btn-outline' : (a.variant === 'ghost' ? 'cab-btn-ghost' : 'cab-btn-primary');
    return '<button type="button" class="cab-btn ' + variant + '" data-cab-act="' + i + '">' +
      cabinetFrameIcon(a.icon) + '<span>' + cabinetFrameEsc(a.label) + '</span></button>';
  }).join('');
  var tabs = '';
  if (o.showTabs !== false) {
    var counts = o.counts || {};
    tabs = '<nav class="cab-tabbar" role="tablist" aria-label="Разделы кабинета">' +
      CAB_FRAME_TABS.map(function (t) {
        var n = t.count && counts ? +counts[t.count] || 0 : 0;
        var cnt = n > 0 ? '<span class="cab-cnt">' + n + '</span>' : '';
        var on = o.activeTab === t.key;
        return '<button type="button" class="cab-tab' + (on ? ' on' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') +
          '" data-cab-tab="' + t.key + '">' + cabinetFrameEsc(t.label) + cnt + '</button>';
      }).join('') + '</nav>';
  }
  return '<div class="cab-head">' +
      '<div class="cab-head-l">' +
        '<div class="cab-eyebrow"><span class="cab-eyebrow-dot" aria-hidden="true"></span>Кабинет · ' + cabinetFrameText(o.company || 'Кабинет') + '</div>' +
        '<h1 class="cab-h1">' + cabinetFrameEsc(o.title || '') + '</h1>' +
        '<p class="cab-sub">' + cabinetFrameEsc(o.sub || '') + '</p>' +
      '</div>' +
      '<div class="cab-head-actions">' + acts + '</div>' +
    '</div>' + tabs;
}

/** Синхронизация активной вкладки и пункта меню (+ шестерёнка «Настройки кабинета»). */
function cabinetFrameMarkNav(activeTab, opts) {
  opts = opts || {};
  var nav = activeTab ? (CAB_FRAME_KEY_TO_NAV[activeTab] || null) : null;
  try { if (typeof window !== 'undefined') window.__cabFrameNav = nav || null; } catch (_) {}
  try {
    if (typeof document === 'undefined' || !document || !document.querySelectorAll) return;
    document.querySelectorAll('.admin-nav-item[data-nav]').forEach(function (b) {
      var on = !!nav && b.getAttribute('data-nav') === nav;
      if (b.classList) b.classList.toggle('on', on);
    });
    var gear = cabinetFrameEl('admin-cabinet-settings-btn');
    if (gear && gear.classList) gear.classList.toggle('on', opts.gear !== false);
  } catch (_) {}
}

/**
 * Карточка-сущность (водитель/ТС) открыта из кабинета: запомнить раздел меню, чтобы syncAdminNav
 * не сбрасывал активный пункт на «Рабочий стол». Возвращает true, если открыта из кабинета
 * (или уже внутри карточки из кабинета); с «Рабочего стола» возвращает false — там активным остаётся он.
 */
function cabinetFrameNoteEntityCard(nav) {
  try {
    if (typeof document === 'undefined' || !document || !document.querySelector) return false;
    var hasCabScreen = !!document.querySelector('#admin-cabinet-settings-screen.show, #admin-catalogs-screen.show, #admin-profile-screen.show');
    var curNav = (typeof window !== 'undefined' && window.__cabFrameNav) ? window.__cabFrameNav : null;
    if (!hasCabScreen && !curNav) return false;
    if (typeof window !== 'undefined') window.__cabFrameNav = nav || curNav || null;
    return true;
  } catch (_) { return false; }
}

function cabinetFrameMeasureTopbar() {
  try {
    if (typeof document === 'undefined' || !document || !document.querySelector) return;
    var tb = document.querySelector('#admin .admin-topbar');
    if (!tb || !tb.getBoundingClientRect) return;
    var bottom = Math.round(tb.getBoundingClientRect().bottom || 0);
    if (bottom > 0) document.documentElement.style.setProperty('--cab-topbar-h', bottom + 'px');
  } catch (_) {}
}

/** Отрисовать каркас в экране. opts: {screen, active (вкладка|null), meta, title, sub, actions:[{label,variant,icon,onClick}], showTabs} */
function cabinetFramePaint(opts) {
  opts = opts || {};
  var screenId = opts.screen || cabinetFrameVisibleScreen();
  if (!screenId) return;
  var screen = cabinetFrameEl(screenId);
  if (!screen) return;
  var frame = screen.querySelector ? screen.querySelector('[data-cab-frame]') : null;
  if (!frame) return;
  var desktop = cabinetFrameDesktop();
  var shell = frame.parentElement;
  if (shell && shell.classList) shell.classList.toggle('cab-ui', desktop);
  if (screen.classList) screen.classList.add('cab-mode');

  var activeTab = opts.activeTab !== undefined ? opts.activeTab : (opts.active || null);
  var meta = CAB_FRAME_META[opts.meta || opts.active || 'hub'] || CAB_FRAME_META.hub;
  var actions = (opts.actions || []).filter(Boolean);
  frame.innerHTML = cabinetFrameHtml({
    company: cabinetFrameCompanyName(),
    title: opts.title || meta.h1,
    sub: opts.sub || meta.sub,
    actions: actions,
    counts: cabinetFrameCounts(),
    activeTab: activeTab,
    showTabs: opts.showTabs !== false,
  });
  frame.querySelectorAll('[data-cab-tab]').forEach(function (b) {
    b.onclick = function () { cabinetFrameGo(b.getAttribute('data-cab-tab')); };
  });
  frame.querySelectorAll('[data-cab-act]').forEach(function (b) {
    var a = actions[+b.getAttribute('data-cab-act')];
    if (a && typeof a.onClick === 'function') b.onclick = function () { a.onClick(); };
  });
  cabinetFrameMarkNav(activeTab, opts);
  cabinetFrameMeasureTopbar();
}

/* ---------- Действия шапки (делегируют существующим кнопкам/функциям) ---------- */

function cabinetFrameFleetAdd() {
  var btn = cabinetFrameEl('own-veh-add-open');
  if (btn) { btn.click(); return; }
  var already = false;
  try { already = typeof fleetVehAddFormOpen !== 'undefined' && !!fleetVehAddFormOpen; } catch (_) {}
  if (!already) {
    try { if (typeof fleetVehAddFormOpen !== 'undefined') fleetVehAddFormOpen = true; } catch (_) {}
    try { if (typeof catalogTab !== 'undefined') catalogTab = 'vehicles'; } catch (_) {}
    if (typeof openCatalogs === 'function') openCatalogs();
  } else {
    try { if (typeof catalogTab !== 'undefined' && catalogTab !== 'vehicles') { catalogTab = 'vehicles'; if (typeof openCatalogs === 'function') openCatalogs(); } } catch (_) {}
  }
  setTimeout(function () {
    var f = cabinetFrameEl('own-veh-plate') || cabinetFrameEl('own-veh-model-search');
    if (f && f.focus) { try { f.scrollIntoView({ block: 'center' }); } catch (_) {} f.focus(); }
  }, 80);
}

function cabinetFrameDriverAddFocus() {
  var input = cabinetFrameEl('own-drv-name');
  if (input) {
    try { input.scrollIntoView({ block: 'center' }); } catch (_) {}
    setTimeout(function () { if (input.focus) input.focus(); }, 80);
    return;
  }
  if (typeof openCatalogsFromCabinet === 'function') openCatalogsFromCabinet('drivers');
  setTimeout(function () {
    var i = cabinetFrameEl('own-drv-name');
    if (i) { try { i.scrollIntoView({ block: 'center' }); } catch (_) {} if (i.focus) i.focus(); }
  }, 140);
}

function cabinetFrameBillingExtend() {
  var msg = 'Продление и смена тарифа — по счёту от АРМАДЫ: напишите своему менеджеру, он выставит счёт и отметит оплату.';
  if (typeof armadaAlert === 'function') {
    armadaAlert({ title: 'Продлить тариф', message: msg, okLabel: 'Понятно' });
    return;
  }
  try { alert(msg); } catch (_) {}
}

function cabinetFrameCatalogEditorActions() {
  return [
    { label: 'Сохранить изменения', variant: 'outline', icon: 'check', onClick: function () { var b = cabinetFrameEl('co-save'); if (b) b.click(); } },
    { label: 'Заполнить по ИНН', variant: 'primary', icon: 'sparkles', onClick: function () { var b = cabinetFrameEl('co-inn-lookup'); if (b) b.click(); } },
  ];
}

function cabinetFrameActionsForCabinet(view) {
  var acts = [];
  function add(label, variant, icon, onClick) { acts.push({ label: label, variant: variant, icon: icon, onClick: onClick }); }
  if (view === 'staff') {
    if (cabinetFrameEl('cab-add-driver')) {
      add('Водитель', 'outline', 'plus', function () { if (typeof openCatalogsFromCabinet === 'function') openCatalogsFromCabinet('drivers'); });
    }
    var addStaff = cabinetFrameEl('cab-add-staff');
    if (addStaff) add('Добавить сотрудника', 'primary', 'plus', function () { addStaff.click(); });
  } else if (view === 'fleet') {
    add('Добавить машину', 'primary', 'plus', cabinetFrameFleetAdd);
    var finTile = document.querySelector ? document.querySelector('#cabinet-settings-form [data-cat-from-cab="finance"]') : null;
    if (finTile) add('Тариф', 'outline', 'card', function () { finTile.click(); });
  } else if (view === 'counterparties') {
    var addCp = cabinetFrameEl('cab-cp-new');
    if (addCp) add('Добавить контрагента', 'primary', 'plus', function () { addCp.click(); });
  } else if (view === 'billing') {
    add('Продлить тариф', 'primary', 'card', cabinetFrameBillingExtend);
  } else if (view === 'theme' || view === 'doc-expiry' || view === 'payroll') {
    add('Настройки кабинета', 'outline', 'back', function () { if (typeof openCabinetSettings === 'function') openCabinetSettings('hub'); });
  }
  return acts;
}

/** Каркас для экрана «Настройки кабинета» (staff/fleet/counterparties/billing/hub/theme/…). */
function cabinetFramePaintCabinet(view) {
  view = view || (typeof cabinetSettingsView !== 'undefined' ? cabinetSettingsView : 'hub');
  var active = (view === 'staff' || view === 'fleet' || view === 'counterparties' || view === 'billing' || view === 'payroll') ? view : null;
  cabinetFramePaint({
    screen: 'admin-cabinet-settings-screen',
    active: active,
    meta: view || 'hub',
    actions: cabinetFrameActionsForCabinet(view),
  });
}

/** Каркас для «Профиля логиста». */
function cabinetFramePaintProfile() {
  cabinetFramePaint({
    screen: 'admin-profile-screen',
    active: 'logist',
    meta: 'logist',
    actions: [
      { label: 'Сохранить изменения', variant: 'primary', icon: 'check', onClick: function () { var b = cabinetFrameEl('adm-profile-save'); if (b) b.click(); } },
    ],
  });
}

/** Каркас для каталогов в режиме кабинета: Компания / Водители / Авто / Тариф / Договоры / Заказчики. */
function cabinetFrameOnCatalogs() {
  var screen = cabinetFrameEl('admin-catalogs-screen');
  if (!screen) return;
  var inCab = false;
  try { inCab = typeof cabinetSettingsFromHub !== 'undefined' && !!cabinetSettingsFromHub; } catch (_) {}
  var desktop = cabinetFrameDesktop();
  var shell = screen.querySelector ? screen.querySelector('.admin-form-shell') : null;
  if (screen.classList) screen.classList.toggle('cab-mode', inCab);
  if (shell && shell.classList) shell.classList.toggle('cab-ui', inCab && desktop);

  // Если карточка-редактор не открыта, снимаем «adm-catalog-editor-open»: иначе после «Компании»
  // (авто-открытая карточка) и перехода на «Автопарк»/«Контрагенты» каталог оставался в 2-колоночной
  // сетке и карточка «Машины» сжималась в левую колонку.
  var box = cabinetFrameEl('co-editor');
  var ctrBox = cabinetFrameEl('contract-editor');
  var editorOpen = !!((box && box.classList && box.classList.contains('show') && String(box.innerHTML || '').trim())
    || (ctrBox && ctrBox.classList && ctrBox.classList.contains('show') && String(ctrBox.innerHTML || '').trim()));
  if (!editorOpen && typeof setCatalogEditorOpen === 'function') {
    try { setCatalogEditorOpen(false); } catch (_) {}
  }

  var tabsEl = cabinetFrameEl('cat-tabs');
  if (tabsEl) {
    var nTabs = tabsEl.querySelectorAll ? tabsEl.querySelectorAll('[data-cat-tab]').length : 0;
    try { tabsEl.hidden = inCab && nTabs <= 1; } catch (_) {}
  }
  if (!inCab) {
    if (screen.classList) { screen.classList.remove('cab-single-company'); screen.classList.remove('cab-counterparty-edit'); }
    var staleFrame = screen.querySelector ? screen.querySelector('[data-cab-frame]') : null;
    if (staleFrame) staleFrame.innerHTML = '';
    return;
  }

  var tab = 'companies';
  try { if (typeof catalogTab !== 'undefined' && catalogTab) tab = catalogTab; } catch (_) {}
  var cpEdit = false;
  try { cpEdit = typeof cabinetSettingsCounterpartyEdit !== 'undefined' && !!cabinetSettingsCounterpartyEdit; } catch (_) {}
  var companies = cabinetFrameCompaniesInScope();

  var active = 'company', meta = 'company', sub = null, actions = [];

  if (cpEdit) {
    active = 'counterparties';
    meta = 'counterparties';
    sub = 'Карточка контрагента: реквизиты, роли, банк и договоры. Изменения сохраняются в справочник.';
    actions = cabinetFrameCatalogEditorActions();
  } else if (tab === 'drivers') {
    active = 'staff';
    meta = 'drivers';
    actions = [
      { label: 'К сотрудникам', variant: 'outline', icon: 'back', onClick: function () { if (typeof openCabinetSettings === 'function') openCabinetSettings('staff'); } },
      { label: 'Добавить водителя', variant: 'primary', icon: 'plus', onClick: cabinetFrameDriverAddFocus },
    ];
  } else if (tab === 'vehicles') {
    active = 'fleet';
    meta = 'vehicles';
    actions = [
      { label: 'Добавить машину', variant: 'primary', icon: 'plus', onClick: cabinetFrameFleetAdd },
    ];
  } else if (tab === 'finance') {
    active = 'fleet';
    meta = 'finance';
    actions = [
      { label: 'Сохранить тариф', variant: 'primary', icon: 'check', onClick: function () { var b = cabinetFrameEl('fin-save'); if (b) b.click(); } },
    ];
  } else if (tab === 'contracts') {
    active = 'counterparties';
    meta = 'contracts';
    actions = [
      { label: 'К контрагентам', variant: 'outline', icon: 'back', onClick: function () { if (typeof openCabinetSettings === 'function') openCabinetSettings('counterparties'); } },
      { label: 'Добавить контрагента', variant: 'primary', icon: 'plus', onClick: function () { if (typeof openCounterpartyEditorFromCabinet === 'function') openCounterpartyEditorFromCabinet(null, null); } },
    ];
  } else if (tab === 'customers') {
    active = 'counterparties';
    meta = 'customers';
    actions = [
      { label: 'Добавить контрагента', variant: 'primary', icon: 'plus', onClick: function () { if (typeof openCounterpartyEditorFromCabinet === 'function') openCounterpartyEditorFromCabinet(null, 'customer'); } },
    ];
  } else {
    active = 'company';
    meta = 'company';
    if (editorOpen) {
      sub = 'Реквизиты, банк и контакты компании — подставляются в счета, акты и договоры-заявки.';
      actions = cabinetFrameCatalogEditorActions();
    } else if (companies.length === 1) {
      actions = [
        { label: 'Заполнить по ИНН', variant: 'primary', icon: 'sparkles', onClick: function () { cabinetAutoOpenCompanyEditor(true); } },
      ];
    } else {
      sub = 'Выберите компанию в списке или добавьте новую — реквизиты, банк и контакты хранятся в карточке.';
      actions = [
        { label: 'Добавить компанию', variant: 'primary', icon: 'plus', onClick: function () { var b = cabinetFrameEl('co-new'); if (b) b.click(); } },
      ];
    }
  }

  var single = active === 'company' && tab === 'companies' && !cpEdit && companies.length === 1;
  if (screen.classList) {
    screen.classList.toggle('cab-single-company', single);
    screen.classList.toggle('cab-counterparty-edit', !!cpEdit);
  }
  cabinetFramePaint({
    screen: 'admin-catalogs-screen',
    active: active,
    meta: meta,
    sub: sub,
    actions: actions,
  });
}

/** 1 компания — сразу карточка; 2+ — список (выбранная ранее компания открывается снова). */
function cabinetAutoOpenCompanyEditor() {
  if (typeof catalogCompanyEditorOpen !== 'function') return false;
  var box = cabinetFrameEl('co-editor');
  if (box && box.classList && box.classList.contains('show') && String(box.innerHTML || '').trim()) return false;
  var list = cabinetFrameCompaniesInScope();
  if (!list.length) return false;
  var pick = null;
  if (list.length === 1) {
    pick = list[0];
  } else {
    var selId = '';
    try { if (typeof catalogActiveCompanyId !== 'undefined' && catalogActiveCompanyId) selId = String(catalogActiveCompanyId); } catch (_) {}
    if (selId) pick = list.filter(function (c) { return String(c.id) === selId; })[0] || null;
  }
  if (!pick) return false;
  var allCabinets = false;
  try { allCabinets = typeof catalogAllCabinetsOpen === 'function' && catalogAllCabinetsOpen(); } catch (_) {}
  catalogCompanyEditorOpen(pick, allCabinets);
  return true;
}

/* ---------- Переключение вкладок и пунктов меню (те же существующие функции) ---------- */

function cabinetFrameGo(key) {
  key = String(key || '');
  if (key === 'company') {
    if (typeof openCatalogsFromCabinet === 'function') openCatalogsFromCabinet('companies');
    return;
  }
  if (key === 'staff') { if (typeof openCabinetSettings === 'function') openCabinetSettings('staff'); return; }
  if (key === 'fleet') {
    if (typeof openCatalogsFromCabinet === 'function') openCatalogsFromCabinet('vehicles');
    else if (typeof openCabinetSettings === 'function') openCabinetSettings('fleet');
    return;
  }
  if (key === 'counterparties') { if (typeof openCabinetSettings === 'function') openCabinetSettings('counterparties'); return; }
  if (key === 'billing') { if (typeof openCabinetSettings === 'function') openCabinetSettings('billing'); return; }
  if (key === 'payroll') { if (typeof openCabinetSettings === 'function') openCabinetSettings('payroll'); return; }
  if (key === 'logist') { if (typeof openAdminProfile === 'function') openAdminProfile(); return; }
}

/** Пункт меню (data-nav) → та же функция, что и вкладка. */
function cabinetFrameGoNav(nav) {
  var key = CAB_FRAME_NAV_TO_KEY[String(nav || '')] || null;
  if (!key) return false;
  cabinetFrameGo(key);
  return true;
}

/** Клик по крошке «Рабочий стол / Кабинет» в топбаре — назад в рабочий стол. */
function cabinetFrameBackToAdmin() {
  try {
    if (typeof setAdminNav === 'function') { setAdminNav('orders'); return; }
  } catch (_) {}
  if (typeof show === 'function') show('admin');
  if (typeof renderAdmin === 'function') renderAdmin();
}

function cabinetFrameInit() {
  try {
    var home = cabinetFrameEl('admin-topbar-cab-home');
    if (home && !home.dataset.cabWired) {
      home.dataset.cabWired = '1';
      home.onclick = cabinetFrameBackToAdmin;
    }
    if (typeof window !== 'undefined' && window.addEventListener && !window.__cabFrameResizeWired) {
      window.__cabFrameResizeWired = true;
      window.addEventListener('resize', function () { cabinetFrameMeasureTopbar(); });
    }
    cabinetFrameMeasureTopbar();
  } catch (_) {}
}

cabinetFrameInit();
