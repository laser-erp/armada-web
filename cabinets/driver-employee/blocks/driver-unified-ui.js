/* АРМАДА driver-cabinet — единый стиль /v (Вариант 1): шапка, вкладки, карточки Главной и ЕТО.
 * Только представление: добавляет обёртки/классы/иконки и карточки-сводки поверх существующей
 * разметки. Бизнес-логика (смена, ЕТО, заказы, история, профиль, ПЭП, ЗП) остаётся в прежних
 * блоках; новые кнопки вызывают те же функции (showEto/showOrders), что и раньше.
 * Стили — redesign-driver-unified.css (включается классом html.drv-ui). */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var ICONS = {
    home: '<path d="M3.5 10.2 12 3.5l8.5 6.7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.8 20v-5.6h4.4V20"/>',
    shield: '<path d="M12 3.2 4.8 6v5.3c0 4.4 3 7.9 7.2 9.5 4.2-1.6 7.2-5.1 7.2-9.5V6L12 3.2Z"/><path d="m8.9 12.1 2.2 2.2 4-4.4"/>',
    list: '<path d="M8.5 6.5h11"/><path d="M8.5 12h11"/><path d="M8.5 17.5h11"/><path d="M4.3 6.5h.2"/><path d="M4.3 12h.2"/><path d="M4.3 17.5h.2"/>',
    clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.9"/>',
    user: '<circle cx="12" cy="8.2" r="3.3"/><path d="M5.2 20c.6-3.4 3.3-5.4 6.8-5.4s6.2 2 6.8 5.4"/>',
    car: '<path d="M4 16.5V12l1.7-4.2A2 2 0 0 1 7.6 6.5h8.8a2 2 0 0 1 1.9 1.3L20 12v4.5"/><path d="M3.5 12h17"/><circle cx="7.5" cy="16.6" r="1.5"/><circle cx="16.5" cy="16.6" r="1.5"/>',
    check: '<path d="m5 12.4 4.4 4.4L19 7"/>',
    chevron: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
    info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4"/><path d="M12 7.6h.01"/>'
  };
  var TAB_ICONS = {
    'btn-home': 'home',
    'btn-eto': 'shield',
    'btn-orders': 'list',
    'btn-shifts': 'clock',
    'btn-cabinet': 'user'
  };
  var PANELS = [
    { id: 'eto-panel', eyebrow: 'Ежедневный техосмотр', title: 'ЕТО', sub: 'Перед выездом · шаги осмотра' },
    { id: 'orders-panel', eyebrow: 'Мои заявки', title: 'Заявки', sub: 'Закрытые заявки ниже. Новые появятся здесь.' },
    { id: 'shifts-panel', eyebrow: 'Мои смены', title: 'История', sub: 'Календарь, смены, километры и ЗП' },
    { id: 'cabinet-panel', eyebrow: 'Водитель', title: 'Профиль', sub: 'ПЭП, данные, смены и начисления' }
  ];
  var PAINTED = { header: '', tabs: false, panels: false, extra: '', eto: '' };

  function byId(id) { return document.getElementById(id); }
  function node(sel, root) { return (root || document).querySelector(sel); }
  function escHtml(v) {
    try { if (typeof esc === 'function') return esc(v); } catch (_) {}
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtNum(v) {
    try { if (typeof fmt === 'function') return fmt(v); } catch (_) {}
    return String(v);
  }
  function icon(name, cls) {
    var body = ICONS[name] || '';
    if (!body) return '';
    return '<svg class="' + (cls || 'drv-uni-ic') + '" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  }

  /* ---------- чтение состояния (только существующие функции/данные) ---------- */
  function currentShift() {
    try { if (typeof driverEtoShift === 'function') return driverEtoShift() || null; } catch (_) {}
    try { if (typeof state !== 'undefined' && state && state.shift) return state.shift; } catch (_) {}
    return null;
  }
  function etoDoneToday(s) {
    try { if (s && typeof driverIsEtoDoneToday === 'function') return !!driverIsEtoDoneToday(s); } catch (_) {}
    return false;
  }
  function etoShowsDone() {
    try { if (typeof driverEtoPanelShowsDone === 'function') return !!driverEtoPanelShowsDone(); } catch (_) {}
    return false;
  }
  function needCloseShift() {
    try { return typeof shiftAwaitingClose === 'function' && !!shiftAwaitingClose(); } catch (_) { return false; }
  }
  function plateOf(s) {
    try { if (s && s.vehiclePlate) return String(s.vehiclePlate).trim(); } catch (_) {}
    try { if (typeof driverProfilePlate === 'function') return String(driverProfilePlate() || '').trim(); } catch (_) {}
    return '';
  }
  function firmLabel() {
    var label = '';
    try {
      if (typeof driverSessionCompanyLabel === 'function') {
        var cid = (typeof DRIVER_COMPANY_ID !== 'undefined') ? DRIVER_COMPANY_ID : null;
        var nm = (typeof DRIVER !== 'undefined') ? DRIVER : '';
        label = String(driverSessionCompanyLabel(cid, nm) || '').trim();
      }
    } catch (_) {}
    if (label) return label;
    /* запасной путь: фирма, указанная в открытой смене (ownCompanyName) */
    try { var s = currentShift(); if (s && s.ownCompanyName) return String(s.ownCompanyName).trim(); } catch (_) {}
    try {
      if (typeof findDriverRecord === 'function' && typeof DRIVER !== 'undefined' && DRIVER) {
        var rec = findDriverRecord(DRIVER, null);
        if (rec && rec.companyName) return String(rec.companyName).trim();
      }
    } catch (_) {}
    return '';
  }
  function todayLabel() {
    try { if (typeof driverTodayLabel === 'function') return String(driverTodayLabel() || ''); } catch (_) {}
    return '';
  }
  function driverName() {
    try { return String((typeof DRIVER !== 'undefined' && DRIVER) || '').trim(); } catch (_) { return ''; }
  }
  function lineAdmitted(s) {
    try { if (s && typeof shiftLineAdmitted === 'function') return !!shiftLineAdmitted(s); } catch (_) {}
    try { if (s && s.lineAdmitted === true) return true; } catch (_) {}
    return false;
  }
  function portalOrders() {
    try {
      if (typeof driverPortalOrders === 'function') return driverPortalOrders() || [];
      if (typeof allOrders === 'function') return (allOrders() || []).filter(function (o) {
        return o && typeof orderBelongsToDriver === 'function' && orderBelongsToDriver(o);
      });
    } catch (_) {}
    return [];
  }
  function isClosed(o) {
    try { if (typeof looksClosedOrder === 'function') return !!looksClosedOrder(o); } catch (_) {}
    return !!(o && (o.closedAt || o.finishedAt));
  }
  function orderKm(o) {
    if (!o || o.endOdometer == null || o.startOdometer == null) return null;
    var n = Number(o.endOdometer) - Number(o.startOdometer);
    return isFinite(n) && n >= 0 ? n : null;
  }
  function orderTime(o) {
    var iso = o && (o.closedAt || o.finishedAt || o.endAt || o.updatedAt || '');
    if (!iso) return '';
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    } catch (_) { return ''; }
  }
  function orderRouteShort(o) {
    try { if (typeof driverClosedRouteShort === 'function') return driverClosedRouteShort(o); } catch (_) {}
    try { if (typeof routeText === 'function') return routeText(o) || ''; } catch (_) {}
    return '';
  }
  function recentClosed(limit) {
    var list = portalOrders().filter(function (o) { return o && !o.cancelledAt && isClosed(o); });
    list.sort(function (a, b) {
      var ta = new Date(a.closedAt || a.finishedAt || a.endAt || a.updatedAt || 0).getTime() || 0;
      var tb = new Date(b.closedAt || b.finishedAt || b.endAt || b.updatedAt || 0).getTime() || 0;
      return tb - ta;
    });
    return list.slice(0, limit || 2);
  }
  function recentSig(list) {
    return list.map(function (o) {
      return [o.id, o.sequentialNumber, o.startOdometer, o.endOdometer, o.closedAt || o.finishedAt || '', o.vehiclePlate || ''].join('|');
    }).join(';');
  }

  /* ---------- чистые HTML-сборки (их же проверяет тест) ---------- */
  function metaHtml(d) {
    var parts = [];
    // Авто в шапке показываем только у открытой смены: у закрытой смены
    // остаётся только текст «Смена закрыта», без старой плашки машины.
    if (d && d.plate && d.hasShift) {
      parts.push('<span class="drv-uni-meta-chip">' + icon('car') + '<span>' + escHtml(d.plate) + '</span></span>');
    }
    if (d && d.hasShift) {
      parts.push(d.etoDone
        ? '<span class="drv-uni-meta-chip ok">' + icon('shield') + '<span>ЕТО пройден</span></span>'
        : '<span class="drv-uni-meta-chip wait">' + icon('shield') + '<span>ЕТО не пройден</span></span>');
      if (d.etoDone && d.admitted === false) {
        parts.push('<span class="drv-uni-meta-chip wait">' + icon('info') + '<span>Нужен допуск</span></span>');
      }
      parts.push('<span class="drv-uni-meta-right">Смена открыта</span>');
    } else {
      parts.push('<span class="drv-uni-meta-right">Смена закрыта</span>');
    }
    return parts.join('');
  }
  function shiftChipState(d) {
    if (!d || !d.hasShift) return { hidden: true, text: '', cls: '' };
    if (d.needClose) return { hidden: false, text: 'Закройте смену', cls: 'warn' };
    if (d.etoDone && d.admitted === false) return { hidden: false, text: 'Допуск', cls: 'wait' };
    if (d.etoDone) return { hidden: false, text: 'На линии', cls: 'ok' };
    return { hidden: false, text: d.etoStep || 'ЕТО', cls: 'wait' };
  }
  function etoCardHtml(d) {
    var tile = d.etoDone ? 'ok' : (d.hasShift ? 'wait' : 'grey');
    var title = d.hasShift ? (d.etoDone ? 'ЕТО на сегодня пройден' : 'ЕТО не пройден') : 'Смена закрыта';
    var sub = d.hasShift
      ? (d.etoDone
        ? [d.plate, d.odo != null ? 'одометр ' + fmtNum(d.odo) : ''].filter(Boolean).join(' · ')
        : 'Пройдите осмотр перед выездом')
      : 'Откройте смену, чтобы пройти ЕТО';
    var chips = '';
    if (d.hasShift && d.etoDone) {
      chips = d.admitted
        ? '<span class="drv-uni-chip ok">' + icon('check') + 'Допущен на линию</span>'
        : '<span class="drv-uni-chip wait">Ожидает допуска</span>';
    } else if (d.hasShift) {
      chips = '<span class="drv-uni-chip wait">Нужно пройти ЕТО</span>';
    }
    return '<div class="drv-uni-card drv-uni-eto-card">' +
      '<div class="drv-uni-eto-head"><span class="drv-uni-tile ' + tile + '">' + icon('shield') + '</span>' +
      '<div class="drv-uni-eto-t"><b>' + escHtml(title) + '</b><span>' + escHtml(sub) + '</span></div></div>' +
      '<div class="drv-uni-eto-foot">' + chips +
      '<button type="button" class="drv-uni-link" data-drv-uni-eto="1">Открыть ЕТО ' + icon('chevron') + '</button></div>' +
      '</div>';
  }
  function recentCardHtml(list) {
    var rows = '';
    if (list && list.length) {
      rows = list.map(function (o) {
        var km = orderKm(o);
        var meta = [orderTime(o), km != null ? km + ' км' : ''].filter(Boolean).join(' · ');
        return '<button type="button" class="drv-uni-orow" data-drv-uni-order="' + escHtml(o.id) + '">' +
          '<span class="drv-uni-orow-main">' +
          '<span class="drv-uni-orow-l1"><span class="onr">№' + escHtml(String(o.sequentialNumber == null ? '' : o.sequentialNumber)) + '</span>' +
          '<span class="st closed">Закрыт</span><span class="onr-meta">' + escHtml(meta) + '</span></span>' +
          '<span class="drv-uni-orow-route">' + icon('car') + '<span>' + escHtml(orderRouteShort(o) || 'Маршрут не указан') + '</span></span>' +
          '</span><span class="drv-uni-chev">' + icon('chevron') + '</span></button>';
      }).join('');
    } else {
      rows = '<div class="drv-uni-empty">Закрытых заявок пока нет — они появятся здесь после рейса.</div>';
    }
    return '<div class="drv-uni-card drv-uni-recent-card">' +
      '<div class="drv-uni-card-head"><div><b>Мои заявки</b><span>Закрытые · последние рейсы</span></div>' +
      '<button type="button" class="drv-uni-link" data-drv-uni-orders="1">Все заявки ' + icon('chevron') + '</button></div>' +
      rows + '</div>';
  }
  function homeNoteHtml(d) {
    var text;
    if (!d || !d.hasShift) text = 'Смена закрыта. Откройте смену, чтобы работать с заказами и пройти ЕТО.';
    else if (d.needClose) text = 'Смена ещё открыта. Перед уходом нажмите «Закрыть смену» и укажите одометр на стоянке.';
    else if (d.etoDone && d.admitted === false) text = 'Смена открыта. ЕТО на сегодня пройден, но нужен допуск — отметку ставит медик или механик.';
    else if (d.etoDone) text = 'Смена открыта. ЕТО на сегодня пройден — можно работать с заказами или закрыть смену.';
    else text = 'Смена открыта. Сейчас нужно пройти ЕТО — откройте вкладку ЕТО.';
    return '<div class="drv-uni-note">' + icon('info') + '<span>' + escHtml(text) + '</span></div>';
  }
  function etoRows(s) {
    var rows = [];
    if (!s) return rows;
    if (s.odometer != null) rows.push({ t: 'Одометр на стоянке', v: String(s.odometer) });
    if (s.etoRefueled != null || s.fuelLiters != null) {
      var fuel = s.etoRefueled
        ? ('Заправлялся' + (s.fuelLiters ? ' · ' + fmtNum(s.fuelLiters) + ' л' : ''))
        : 'Не заправлялся';
      rows.push({ t: 'Топливо', v: fuel });
    }
    var gur = s.gur || s.powerSteeringLevel;
    if (gur) rows.push({ t: 'Жидкость ГУР', v: String(gur) });
    var coolant = s.coolant || s.coolantLevel;
    if (coolant) rows.push({ t: 'Уровень ОЖ', v: String(coolant) });
    var light = s.light || {};
    if (light.lowBeam || light.brake || light.turn) {
      var bad = light.lowBeam === 'Нет' || light.brake === 'Нет' || light.turn === 'Нет';
      rows.push({ t: 'Освещение', v: bad ? 'Не исправно' : 'Исправно', sub: 'ближний свет · стоп-сигналы · поворотники' });
    }
    var oil = s.oil || s.engineOilLevel;
    if (oil) rows.push({ t: 'Масло в ДВС', v: String(oil) });
    return rows;
  }
  function etoChecklistHtml(s) {
    var rows = etoRows(s);
    if (!rows.length) return '';
    return '<div class="drv-uni-card drv-uni-eto-check">' +
      '<div class="drv-uni-card-head"><div><b>Что проверено</b><span>Результаты осмотра за сегодня</span></div>' +
      '<span class="drv-uni-tile xs ok">' + icon('check') + '</span></div>' +
      rows.map(function (r) {
        return '<div class="drv-uni-chk-row"><span class="drv-uni-chk-ic">' + icon('check') + '</span>' +
          '<span class="drv-uni-chk-l">' + escHtml(r.t) + '</span>' +
          '<span class="drv-uni-chk-v"><b>' + escHtml(r.v) + '</b>' + (r.sub ? '<span>' + escHtml(r.sub) + '</span>' : '') + '</span></div>';
      }).join('') + '</div>';
  }
  function etoSummaryHtml(s) {
    var plate = plateOf(s);
    var admitted = lineAdmitted(s);
    var chips = admitted
      ? '<span class="drv-uni-chip ok">' + icon('check') + 'Допущен на линию</span><span class="drv-uni-chip grey">Смена открыта</span>'
      : '<span class="drv-uni-chip wait">Ожидает допуска</span><span class="drv-uni-chip grey">Смена открыта</span>';
    return '<div class="drv-uni-card drv-uni-eto-result" id="drv-uni-eto-summary">' +
      '<div class="drv-uni-eto-head"><span class="drv-uni-tile ok">' + icon('shield') + '</span>' +
      '<div class="drv-uni-eto-t"><b>ЕТО на сегодня пройден</b><span>' +
      escHtml(plate || 'авто') + ' · одометр ' + escHtml(String(s && s.odometer != null ? s.odometer : '—')) +
      '</span></div></div>' +
      '<div class="drv-uni-eto-chips">' + chips + '</div></div>' +
      etoChecklistHtml(s);
  }
  function etoStatusHtml(s) {
    var plate = plateOf(s);
    var odo = s && s.odometer != null ? String(s.odometer) : '';
    var text = 'Смена открыта' + (plate ? ', авто ' + plate : '') + (odo ? '. Одометр ЕТО: ' + odo : '') + '.';
    return '<div class="drv-uni-eto-status">' + icon('shield') + '<span>' + escHtml(text) + '</span></div>';
  }

  /* ---------- покраска шапки ---------- */
  function paintHeader() {
    var driver = byId('driver');
    if (!driver) return;
    var top = node('.driver-topbar', driver);
    if (!top) return;
    if (!node('.drv-uni-logo', top)) {
      var logo = document.createElement('div');
      logo.className = 'drv-uni-logo';
      logo.setAttribute('aria-hidden', 'true');
      /* Тема «Брендбук 2.0»: официальный белый горизонтальный логотип в тёмной шапке /v. */
      var bbLogo = document.documentElement.getAttribute('data-armada-preset') === 'brandbook';
      logo.innerHTML =
        '<img src="' + (bbLogo ? '/brand/armada-logo-horizontal-white.svg' : '/brand/armada-mark.svg') +
        '" alt="" width="26" height="26" decoding="async" />';
      top.insertBefore(logo, top.firstChild);
    }
    if (!node('.drv-uni-brand', top)) {
      var brand = document.createElement('div');
      brand.className = 'drv-uni-brand';
      brand.setAttribute('aria-hidden', 'true');
      brand.innerHTML = '<b>АРМАДА</b><span>Кабинет водителя</span>';
      top.insertBefore(brand, node('.driver-who', top) || null);
    }
    var s = currentShift();
    var hasShift = !!(s && !s.endedAt);
    var etoDone = etoDoneToday(s);
    var needClose = needCloseShift();
    var d = {
      plate: plateOf(s),
      hasShift: hasShift,
      etoDone: etoDone,
      admitted: lineAdmitted(s),
      needClose: needClose,
      etoStep: ''
    };
    if (hasShift && !etoDone) {
      try { if (typeof etoStepLabel === 'function') d.etoStep = String(etoStepLabel(s) || ''); } catch (_) {}
    }
    var sig = JSON.stringify(d);
    var sub = byId('driver-sub');
    var firm = firmLabel();
    var date = todayLabel();
    var wantSub = [firm, date].filter(Boolean).join(' · ');
    if (sub && wantSub && sub.textContent !== wantSub) sub.textContent = wantSub;
    var chip = byId('driver-shift-chip');
    if (chip) {
      var cs = shiftChipState(d);
      if (cs.hidden) {
        if (!chip.hidden) chip.hidden = true;
      } else {
        if (chip.hidden) chip.hidden = false;
        if (chip.textContent !== cs.text) chip.textContent = cs.text;
        var wantCls = 'driver-shift-chip ' + cs.cls;
        if (chip.className !== wantCls) chip.className = wantCls;
      }
    }
    var meta = node('.drv-uni-meta', top);
    if (!meta) {
      meta = document.createElement('div');
      meta.className = 'drv-uni-meta';
      top.appendChild(meta);
    }
    if (PAINTED.header !== sig || meta.getAttribute('data-sig') !== sig) {
      meta.innerHTML = metaHtml(d);
      /* d уже содержит admitted (lineAdmitted(s)) */
      meta.setAttribute('data-sig', sig);
      PAINTED.header = sig;
    }
    measureHead();
  }
  function measureHead() {
    var driver = byId('driver');
    if (!driver) return;
    var top = node('.driver-topbar', driver);
    if (!top) return;
    try {
      var h = Math.round(top.getBoundingClientRect().height);
      if (h > 0) driver.style.setProperty('--drv-head-h', h + 'px');
    } catch (_) {}
  }

  /* ---------- иконки вкладок ---------- */
  function paintTabs() {
    if (PAINTED.tabs) return;
    var ok = true;
    Object.keys(TAB_ICONS).forEach(function (id) {
      var btn = byId(id);
      if (!btn) { ok = false; return; }
      var ico = node('.tab-ico', btn);
      if (!ico) { ok = false; return; }
      if (ico.getAttribute('data-drv-uni') === '1') return;
      ico.setAttribute('data-drv-uni', '1');
      ico.innerHTML = icon(TAB_ICONS[id]);
    });
    if (ok) PAINTED.tabs = true;
  }

  /* ---------- заголовки экранов-панелей ---------- */
  function paintPanels() {
    if (PAINTED.panels) return;
    var ok = true;
    PANELS.forEach(function (p) {
      var panel = byId(p.id);
      if (!panel) { ok = false; return; }
      if (node('.drv-uni-phead', panel)) return;
      var head = document.createElement('div');
      head.className = 'drv-uni-phead';
      head.innerHTML = '<div class="drv-uni-eyebrow"><i></i>' + escHtml(p.eyebrow) + '</div>' +
        '<h1>' + escHtml(p.title) + '</h1>' +
        '<p class="drv-uni-sub">' + escHtml(p.sub) + '</p>';
      panel.insertBefore(head, panel.firstChild);
    });
    if (ok) PAINTED.panels = true;
  }

  /* ---------- Главная: карточка ЕТО + «Мои заявки» + подсказка ---------- */
  function wireHomeExtra(extra) {
    extra.querySelectorAll('[data-drv-uni-eto]').forEach(function (b) {
      b.onclick = function () { if (typeof showEto === 'function') showEto(); };
    });
    extra.querySelectorAll('[data-drv-uni-orders]').forEach(function (b) {
      b.onclick = function () { if (typeof showOrders === 'function') showOrders(); };
    });
    extra.querySelectorAll('[data-drv-uni-order]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-drv-uni-order');
        try { if (typeof driverClosedOpenId !== 'undefined') driverClosedOpenId = id; } catch (_) {}
        if (typeof showOrders === 'function') showOrders();
      };
    });
  }
  function paintHome() {
    var home = byId('driver-home');
    if (!home) return;
    if (!driverName()) { PAINTED.extra = ''; return; }
    var extra = byId('drv-uni-home-extra');
    if (!extra) {
      extra = document.createElement('div');
      extra.id = 'drv-uni-home-extra';
      extra.className = 'drv-uni-home-extra';
      home.appendChild(extra);
    }
    var s = currentShift();
    var hasShift = !!(s && !s.endedAt);
    var d = {
      hasShift: hasShift,
      etoDone: etoDoneToday(s),
      admitted: lineAdmitted(s),
      needClose: needCloseShift(),
      plate: plateOf(s),
      odo: s && s.odometer != null ? s.odometer : null
    };
    var closed = recentClosed(2);
    var sig = JSON.stringify([d, recentSig(closed)]);
    if (extra.getAttribute('data-sig') === sig && extra.firstChild) return;
    extra.innerHTML = etoCardHtml(d) + recentCardHtml(closed) + homeNoteHtml(d);
    extra.setAttribute('data-sig', sig);
    wireHomeExtra(extra);
    PAINTED.extra = sig;
  }

  /* ---------- ЕТО: итоговая карточка с чек-листом / статус мастера ---------- */
  function etoSignature(s, done) {
    if (!s) return JSON.stringify([done, 'no-shift']);
    var light = s.light || {};
    return JSON.stringify([
      done, s.id || '', s.startedAt || '', s.endedAt || '', s.odometer != null ? s.odometer : null,
      s.etoRefueled, s.fuelLiters, s.gur || s.powerSteeringLevel || '', s.coolant || s.coolantLevel || '',
      light.lowBeam || '', light.brake || '', light.turn || '', s.oil || s.engineOilLevel || '',
      s.vehiclePlate || '', lineAdmitted(s),
      (typeof state !== 'undefined' && state) ? (state.step || '') : '',
      (typeof state !== 'undefined' && state) ? (state.orderStep || '') : ''
    ]);
  }
  function paintEto() {
    var body = byId('eto-body');
    if (!body) return;
    var s = currentShift();
    var done = etoShowsDone();
    var summary = byId('drv-uni-eto-summary');
    if (done && s) {
      /* уже вставили итоговую карточку — не трогаем (иначе цикл наблюдателя) */
      if (summary && summary.parentNode === body) return;
      body.querySelectorAll('.drv-uni-eto-check, .drv-uni-eto-status, #drv-uni-eto-summary').forEach(function (n) {
        if (n.parentNode) n.parentNode.removeChild(n);
      });
      /* прячем дублирующие текстовые подсказки — их заменяет карточка «ЕТО пройден» */
      body.querySelectorAll(':scope > p.hint').forEach(function (p) {
        if (/ЕТО на сегодня пройден/i.test(p.textContent || '') || p.classList.contains('ok-hint')) p.classList.add('drv-uni-dup');
      });
      var wrap = document.createElement('div');
      wrap.innerHTML = etoSummaryHtml(s);
      var first = body.firstChild;
      while (wrap.firstChild) body.insertBefore(wrap.firstChild, first);
      return;
    }
    /* не done: убираем итоговые карточки, если остались от прежнего рендера */
    if (summary && summary.parentNode) summary.parentNode.removeChild(summary);
    body.querySelectorAll('.drv-uni-eto-check').forEach(function (n) { n.parentNode && n.parentNode.removeChild(n); });
    var status = body.querySelector('.drv-uni-eto-status');
    if (s && !s.endedAt && !done) {
      if (status) return;
      var st = document.createElement('div');
      st.innerHTML = etoStatusHtml(s);
      var firstNode = body.firstChild;
      while (st.firstChild) body.insertBefore(st.firstChild, firstNode);
      return;
    }
    if (status && status.parentNode) status.parentNode.removeChild(status);
  }

  /* ---------- Заявки: пустая биржа карточкой, без дубля «Мои заявки» ---------- */
  function paintOrdersList() {
    var list = byId('orders-list');
    if (!list) return;
    list.querySelectorAll(':scope > .orders-hint').forEach(function (h) {
      var t = (h.textContent || '').trim();
      if (/^Биржа пуста/.test(t) && !h.classList.contains('drv-uni-exchange-empty')) {
        h.classList.add('drv-uni-exchange-empty');
        h.innerHTML = '<span class="drv-uni-ex-t"><b>Биржа пуста</b><span>Новые заявки появятся здесь.</span></span>';
      }
    });
    list.querySelectorAll(':scope > .drv-section-label').forEach(function (l) {
      if (/^Мои заявки$/i.test((l.textContent || '').trim())) l.classList.add('drv-uni-dup');
    });
    list.querySelectorAll(':scope > .orders-hint:not(.drv-uni-exchange-empty)').forEach(function (h) {
      if (/^Закрытые заявки ниже\.?\s*Новые появятся здесь\.?$/.test((h.textContent || '').trim())) h.classList.add('drv-uni-dup');
    });
  }

  /* ---------- общий тик ---------- */
  function tick() {
    var driver = byId('driver');
    // 17.12: в автотесте scripts/verify-no-autowrite-loop.mjs нет documentElement, а у body нет classList.contains —
    // без guard падает весь прогон autowrite-loop; в браузере documentElement всегда с classList.
    var root = document.documentElement || document.body;
    if (!root || !root.classList || typeof root.classList.contains !== 'function') return;
    /* только наёмный водитель (/v): режим частного перевозчика (owner-driver) оформляет /o */
    var employeeMode = !!driver && driver.classList.contains('show')
      && !driver.classList.contains('owner-driver-active')
      && !driver.classList.contains('owner-driver-handoff');
    if (!employeeMode) {
      if (root.classList.contains('drv-ui')) root.classList.remove('drv-ui');
      return;
    }
    if (!root.classList.contains('drv-ui')) root.classList.add('drv-ui');
    paintHeader();
    paintTabs();
    paintPanels();
    paintHome();
    paintEto();
    paintOrdersList();
  }
  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    var run = function () { scheduled = false; try { tick(); } catch (err) { if (window.console && console.warn) console.warn('drv-uni', err); } };
    if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(run);
    else setTimeout(run, 16);
  }
  function observe() {
    if (typeof MutationObserver !== 'function') return;
    var obs = new MutationObserver(schedule);
    function watch(el, opts) { if (el) obs.observe(el, opts); }
    watch(byId('driver'), { attributes: true, attributeFilter: ['class'] });
    watch(byId('driver-home'), { childList: true, subtree: true, characterData: true });
    watch(byId('eto-body'), { childList: true, subtree: true, characterData: true });
    watch(byId('orders-list'), { childList: true, subtree: true, characterData: true });
    watch(node('#driver .driver-topbar'), { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    ['eto-panel', 'orders-panel', 'shifts-panel', 'cabinet-panel'].forEach(function (id) {
      watch(byId(id), { attributes: true, attributeFilter: ['class'] });
    });
  }

  window.drvUniIcon = icon;
  window.drvUniMetaHtml = metaHtml;
  window.drvUniShiftChipState = shiftChipState;
  window.drvUniEtoCardHtml = etoCardHtml;
  window.drvUniRecentCardHtml = recentCardHtml;
  window.drvUniHomeNoteHtml = homeNoteHtml;
  window.drvUniEtoRows = etoRows;
  window.drvUniEtoChecklistHtml = etoChecklistHtml;
  window.drvUniEtoSummaryHtml = etoSummaryHtml;
  window.drvUniEtoStatusHtml = etoStatusHtml;
  window.drvUniTick = tick;
  window.drvUniSchedule = schedule;

  function init() {
    observe();
    tick();
    window.addEventListener('resize', schedule);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('armada:driver-cabinet-shown', schedule);
    setTimeout(schedule, 300);
    setTimeout(schedule, 1200);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
    else schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
