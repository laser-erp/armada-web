(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const state = {
    nav: 'b',
    screen: 'home',
    orderTab: 'active',
    formStep: 1,
    formMode: 'form',
    openTabs: [{ id: 'home', title: 'Главная', screen: 'home' }],
    activeTabId: 'home',
    selectedOrderId: null,
    panelOpen: false,
    orderPanelTab: 'details',
    chatLineFilter: 'all',
    draftLines: [{ typeId: 'tent20', qty: 1, cargo: '', weight: '', l: '', w: '', h: '' }],
    samePhone: true,
    toast: null,
    flow: 'cabinet',
  };

  function totalUnread() {
    return Z2_MOCK.orders.reduce((s, o) => s + (o.unread || 0), 0);
  }

  function markOrderChatRead(orderId) {
    const o = Z2_MOCK.orders.find((x) => x.id === orderId);
    if (o && o.unread) {
      o.unread = 0;
      showToast('Уведомления по заявке прочитаны (прототип)');
    }
  }

  function showToast(text) {
    state.toast = text;
    render();
    setTimeout(() => { state.toast = null; render(); }, 2800);
  }

  const statusClass = (key) => {
    const map = {
      accepted: 'accepted',
      picking: 'picking',
      assigned: 'assigned',
      in_transit: 'in_transit',
      delivered: 'delivered',
      closed: 'closed',
      cancelled: 'cancelled',
      inquiry: 'inquiry',
    };
    return map[key] || 'accepted';
  };

  function sortByLastChat(orders) {
    return [...orders].sort((a, b) => (b.lastChatAt || 0) - (a.lastChatAt || 0));
  }

  function orderListTitle(o) {
    if (o.kind === 'inquiry') return (o.title || 'Запрос логисту');
    if (o.lines && o.lines.length > 1) return `№ ${o.no} · ${o.lines.length} машины`;
    if (o.lines && o.lines[0]) return `№ ${o.no} · ${o.lines[0].type}`;
    return `№ ${o.no}`;
  }

  function createInquiryDraft(firstMessage) {
    const id = 'o' + Date.now();
    const text = (firstMessage || 'Вопрос логисту').trim();
    const o = {
      id,
      kind: 'inquiry',
      no: 'Запрос',
      title: text.length > 48 ? text.slice(0, 48) + '…' : text,
      route: 'Черновик — обсуждение с логистом',
      date: '—',
      aggregate: 'Черновик · запрос',
      aggregateKey: 'inquiry',
      totalFrom: 0,
      unread: 0,
      lastChatAt: Date.now(),
      lastMessagePreview: 'Вы: ' + text,
      logist: { name: 'Анна Козлова', phone: '+7 495 123-45-67', role: 'Диспетчер ООО «Армада»' },
      lines: [],
      chat: [{ id: 'm0', from: 'customer', at: 'сейчас', text }],
    };
    Z2_MOCK.orders.unshift(o);
    goScreen('orders');
    openOrderPanel(id, 'chat');
    showToast('Создан черновик-запрос. Общение только внутри этой заявки.');
  }

  function setNav(mode) {
    state.nav = mode;
    document.body.dataset.nav = mode;
    $$('.z2-seg button').forEach((b) => b.classList.toggle('active', b.dataset.nav === mode));
    if (mode === 'a' && state.openTabs.length === 0) {
      openTab('home', 'Главная', 'home');
    }
    render();
  }

  function openTab(id, title, screen) {
    if (!state.openTabs.find((t) => t.id === id)) {
      state.openTabs.push({ id, title, screen });
    }
    state.activeTabId = id;
    state.screen = screen;
    render();
  }

  function closeTab(id, e) {
    if (e) e.stopPropagation();
    if (state.openTabs.length <= 1) return;
    state.openTabs = state.openTabs.filter((t) => t.id !== id);
    if (state.activeTabId === id) {
      const last = state.openTabs[state.openTabs.length - 1];
      state.activeTabId = last.id;
      state.screen = last.screen;
    }
    render();
  }

  function goScreen(screen, title) {
    state.screen = screen;
    state.panelOpen = false;
    state.selectedOrderId = null;
    if (state.nav === 'a') {
      const id = screen;
      openTab(id, title || screenTitles[screen] || screen, screen);
    } else {
      $$('.z2-nav-item').forEach((n) => n.classList.toggle('active', n.dataset.screen === screen));
      $$('.z2-bottom-nav button').forEach((n) => n.classList.toggle('active', n.dataset.screen === screen));
      render();
    }
  }

  const screenTitles = {
    home: 'Главная',
    new: 'Новая заявка',
    orders: 'Мои заявки',
    calendar: 'Календарь',
    docs: 'Документы',
    company: 'Компания',
  };

  function openOrderPanel(orderId, tab) {
    state.selectedOrderId = orderId;
    state.panelOpen = true;
    state.chatLineFilter = 'all';
    state.orderPanelTab = tab || 'details';
    if (state.orderPanelTab === 'chat') markOrderChatRead(orderId);
    if (state.nav === 'a') {
      const o = Z2_MOCK.orders.find((x) => x.id === orderId);
      openTab('order-' + orderId, o ? '№ ' + o.no : 'Заявка', 'orders');
    }
    render();
  }

  function closePanel() {
    state.panelOpen = false;
    render();
  }

  function fmtPrice(n) {
    if (!n) return '—';
    return 'от ' + n.toLocaleString('ru-RU') + ' ₽';
  }

  function estimatePrice() {
    let sum = 12000;
    state.draftLines.forEach((ln) => {
      const vt = Z2_MOCK.vehicleTypes.find((v) => v.id === ln.typeId);
      const base = vt && vt.id.includes('20') ? 18000 : vt && vt.id === 'manip' ? 22000 : 14000;
      sum += base * (parseInt(ln.qty, 10) || 1);
    });
    return sum;
  }

  function canShowPrice() {
    const hasRoute = $('#f-pickup') && $('#f-pickup').value && $('#f-dropoff') && $('#f-dropoff').value;
    const hasWeight = state.draftLines.some((l) => l.weight && parseFloat(l.weight) > 0);
    return hasRoute && hasWeight;
  }

  function setFlow(flow) {
    state.flow = flow;
    state.panelOpen = false;
    document.body.dataset.flow = flow;
    $$('.z2-flow-seg button').forEach((b) => b.classList.toggle('active', b.dataset.flow === flow));
    document.querySelector('.z2-body')?.classList.toggle('z2-hidden', flow !== 'cabinet');
    document.querySelector('.z2-tabs-a')?.classList.toggle('z2-hidden', flow !== 'cabinet');
    document.querySelector('.z2-bottom-nav')?.classList.toggle('z2-hidden', flow !== 'cabinet');
    const sb = $('#z2-session-bar');
    if (sb) sb.classList.toggle('z2-hidden', flow !== 'cabinet');
    render();
  }

  function renderSessionBar() {
    const el = $('#z2-session-bar');
    if (!el || state.flow !== 'cabinet') return;
    el.innerHTML = `<span>${Z2_MOCK.binding.sessionLine}</span> <button type="button" class="z2-session-more" data-flow="invite">Как сменить перевозчика?</button>`;
  }

  function renderInviteRegister() {
    const inv = Z2_MOCK.binding.invite;
    return `
      <div class="z2-entry-wrap">
        <div class="z2-entry-card">
          <h1 class="z2-screen-title">Регистрация в портале заказчика</h1>
          <p class="z2-price-hint">Вы перешли по <strong>личной ссылке логиста</strong> (или отсканировали QR). После регистрации заявки и чат — только с этим перевозчиком.</p>
          <div class="z2-logist-card z2-logist-card--invite">
            <div class="z2-logist-label">Ваш логист</div>
            <div class="z2-logist-name">${inv.logistName}</div>
            <div class="z2-logist-role">${inv.logistRole} · ${inv.carrierName}</div>
            <a class="z2-logist-phone" href="tel:${inv.logistPhone.replace(/\s/g, '')}">${inv.logistPhone}</a>
          </div>
          <form class="z2-card" onsubmit="return false">
            <div class="z2-field"><label>Компания</label><input value="ООО «Новый заказчик»" readonly></div>
            <div class="z2-grid2">
              <div class="z2-field"><label>ИНН</label><input placeholder="10 или 12 цифр"></div>
              <div class="z2-field"><label>Телефон</label><input type="tel" placeholder="+7 …"></div>
            </div>
            <div class="z2-grid2">
              <div class="z2-field"><label>PIN для входа</label><input type="password" placeholder="4–8 цифр"></div>
              <div class="z2-field"><label>Повтор PIN</label><input type="password"></div>
            </div>
            <button type="button" class="z2-btn z2-btn-primary" id="invite-submit" style="width:100%">Зарегистрироваться</button>
          </form>
          <p class="z2-price-hint">${Z2_MOCK.binding.siteArmada}</p>
        </div>
      </div>`;
  }

  function renderLogistQr() {
    const inv = Z2_MOCK.binding.invite;
    return `
      <div class="z2-entry-wrap">
        <div class="z2-entry-card z2-logist-profile-demo">
          <p class="z2-demo-ribbon">Пример: кабинет логиста /a/ (не заказчик)</p>
          <h1 class="z2-screen-title">Профиль логиста · ссылки заказчику</h1>
          <p><strong>${inv.logistName}</strong> · ${inv.carrierName}</p>
          <div class="z2-qr-block">
            <div class="z2-qr-fake" aria-hidden="true"></div>
            <p class="z2-price-hint">${inv.qrLabel}</p>
            <code class="z2-invite-url">${inv.url}</code>
            <button type="button" class="z2-btn z2-btn-ghost" id="copy-invite-url">Скопировать ссылку</button>
          </div>
          <p class="z2-price-hint">Так же: «Ссылка /z/invite/…» в карточке заказчика у логиста. Общий вход <code>/z/</code> — только для уже зарегистрированных.</p>
          <button type="button" class="z2-btn z2-btn-primary" data-flow="invite">Открыть экран регистрации заказчика</button>
        </div>
      </div>`;
  }

  function renderHome() {
    const blocks = [
      { screen: 'new', ico: '➕', title: 'Новая заявка', desc: '3 шага или чат одной фразой' },
      { screen: 'orders', ico: '📋', title: 'Мои заявки', desc: 'Заявки и переписки с логистом' },
      { screen: 'calendar', ico: '📅', title: 'Календарь', desc: 'Подтверждённые даты' },
      { screen: 'docs', ico: '📄', title: 'Документы и оплата', desc: 'Договор, счета' },
      { screen: 'company', ico: '🏢', title: 'Компания и адреса', desc: 'Реквизиты, запрос документов' },
    ];
    return `
      <h1 class="z2-screen-title">Кабинет заказчика</h1>
      <p style="color:var(--z2-muted);font-size:0.88rem;margin:0 0 16px">ООО «СТРОЙТЕХ» — перевозки без лишних полей</p>
      <div class="z2-blocks">
        ${blocks.map((b) => `
          <div class="z2-block-card" data-go="${b.screen}">
            <div class="ico">${b.ico}</div>
            <h3>${b.title}</h3>
            <p>${b.desc}</p>
          </div>`).join('')}
      </div>`;
  }

  function renderOrders() {
    const active = Z2_MOCK.orders.filter((o) =>
      o.kind === 'inquiry' || (o.aggregateKey !== 'cancelled' && o.aggregateKey !== 'closed' && o.aggregateKey !== 'delivered'));
    const history = Z2_MOCK.orders.filter((o) => !active.includes(o));
    const list = sortByLastChat(state.orderTab === 'active' ? active : history);
    return `
      <h1 class="z2-screen-title">Мои заявки</h1>
      <p class="z2-list-hint">Список заявок — это и список переписок. Сверху — где недавно писали.</p>
      <div class="z2-actions" style="margin-bottom:12px">
        <button type="button" class="z2-btn z2-btn-primary" id="btn-ask-logist">Спросить логиста</button>
        <button type="button" class="z2-btn z2-btn-ghost" data-go="new">Новая заявка</button>
      </div>
      <div class="z2-tabs-inner">
        <button type="button" data-otab="active" class="${state.orderTab === 'active' ? 'active' : ''}">Активные</button>
        <button type="button" data-otab="history" class="${state.orderTab === 'history' ? 'active' : ''}">История</button>
      </div>
      <div class="z2-list">
        ${list.map((o) => `
          <div class="z2-row ${state.selectedOrderId === o.id ? 'selected' : ''}" data-order="${o.id}">
            <div class="z2-row-main">
              <div class="z2-row-title">${orderListTitle(o)}
                ${o.unread ? `<span class="z2-badge" title="Новые сообщения">${o.unread}</span>` : ''}
              </div>
              <div class="z2-row-sub z2-chat-preview">${o.lastMessagePreview || o.route}</div>
              ${o.kind !== 'inquiry' ? `<div class="z2-row-sub">${o.route} · ${o.date}</div>` : ''}
            </div>
            <span class="z2-st ${statusClass(o.aggregateKey)}">${o.aggregate}</span>
            <div class="z2-row-price">${o.totalFrom ? fmtPrice(o.totalFrom) : ''}</div>
          </div>`).join('')}
      </div>`;
  }

  function renderOrderPanel() {
    const o = Z2_MOCK.orders.find((x) => x.id === state.selectedOrderId);
    if (!o) return '';
    const tab = state.orderPanelTab;
    const unreadTab = o.unread ? `<span class="z2-badge z2-badge--sm">${o.unread}</span>` : '';
    return `
      <div class="z2-panel-head">
        <button type="button" class="z2-btn z2-btn-ghost z2-panel-back" style="padding:6px 10px">←</button>
        <h2>№ ${o.no}</h2>
        <span class="z2-st ${statusClass(o.aggregateKey)}">${o.aggregate}</span>
      </div>
      <div class="z2-panel-tabs">
        <button type="button" class="z2-panel-tab ${tab === 'details' ? 'active' : ''}" data-ptab="details">Детали</button>
        <button type="button" class="z2-panel-tab ${tab === 'chat' ? 'active' : ''}" data-ptab="chat">Чат ${unreadTab}</button>
      </div>
      <div class="z2-panel-body ${tab === 'chat' ? 'z2-panel-body--chat' : ''}">
        ${tab === 'chat' ? renderOrderChat(o) : renderOrderDetails(o)}
      </div>`;
  }

  function renderOrderDetails(o) {
    const cancelled = o.aggregateKey === 'cancelled';
    if (o.kind === 'inquiry') {
      return `
        <p class="z2-inquiry-banner">Это <strong>черновик-запрос</strong>. Заявка и есть тема разговора — пишите в «Чат». Когда станет ясно, что везти — оформите полную заявку.</p>
        <p style="margin:0 0 12px"><strong>${o.title || 'Вопрос логисту'}</strong></p>
        <div class="z2-actions">
          <button type="button" class="z2-btn z2-btn-primary" data-open-chat>Перейти в чат</button>
          <button type="button" class="z2-btn z2-btn-ghost" data-convert-inquiry>Оформить полную заявку</button>
          <button type="button" class="z2-btn z2-btn-ghost" data-cancel-inquiry>Удалить черновик</button>
        </div>`;
    }
    return `
        <p style="margin:0 0 8px"><strong>${o.route}</strong></p>
        <p style="margin:0 0 12px;color:var(--z2-muted);font-size:0.85rem">Подача: ${o.date}</p>
        ${!cancelled ? `<p class="z2-price-box"><span class="big">${fmtPrice(o.totalFrom)}</span><br><span class="z2-price-hint">Итоговая сумма после подтверждения перевозчиком</span></p>` : ''}
        <div class="z2-line-status">
          <h4>Машины в заявке</h4>
          ${(o.lines || []).map((ln) => `
            <div class="z2-mini-line">
              <span>${ln.qty > 1 ? ln.qty + '× ' : ''}${ln.type} — ${ln.cargo}</span>
              <span class="z2-st ${statusClass(ln.statusKey)}">${ln.status}</span>
            </div>`).join('')}
        </div>
        <div class="z2-actions">
          ${cancelled ? '<button type="button" class="z2-btn z2-btn-primary" data-repeat>Повторить заявку</button>' : `
            <button type="button" class="z2-btn z2-btn-primary" data-open-chat>Чат по этой заявке</button>
            ${o.aggregateKey === 'accepted' || o.aggregateKey === 'picking' ? '<button type="button" class="z2-btn z2-btn-ghost" data-cancel>Отменить</button>' : ''}
          `}
        </div>`;
  }

  function renderOrderChat(o) {
    const lg = o.logist || {};
    const filter = state.chatLineFilter;
    const msgs = (o.chat || []).filter((m) => {
      if (filter === 'all') return true;
      return m.lineId === filter;
    });
    const lineOpts = o.lines && o.lines.length > 1
      ? `<div class="z2-chat-filter">
          <label>Показать:</label>
          <select id="chat-line-filter">
            <option value="all" ${filter === 'all' ? 'selected' : ''}>Вся заявка</option>
            ${o.lines.map((ln) => `<option value="${ln.id}" ${filter === ln.id ? 'selected' : ''}>${ln.qty > 1 ? ln.qty + '× ' : ''}${ln.type}</option>`).join('')}
          </select>
        </div>`
      : '';
    return `
      <div class="z2-logist-card">
        <div class="z2-logist-label">Ваш логист</div>
        <div class="z2-logist-name">${lg.name || '—'}</div>
        <div class="z2-logist-role">${lg.role || ''}</div>
        ${lg.phone ? `<a class="z2-logist-phone" href="tel:${lg.phone.replace(/\s/g, '')}">${lg.phone}</a>` : ''}
      </div>
      ${lineOpts}
      <div class="z2-order-chat-msgs" id="order-chat-msgs">
        ${msgs.map((m) => `
          <div class="z2-bubble ${m.from === 'customer' ? 'user' : 'bot'}">
            ${m.lineLabel ? `<div class="z2-msg-line-tag">По машине: ${m.lineLabel}</div>` : ''}
            ${m.text}
            ${m.attachment ? `<div class="z2-attach-chip">📎 ${m.attachment.name}</div>` : ''}
            <div class="z2-msg-time">${m.at}</div>
          </div>`).join('')}
      </div>
      <div class="z2-order-chat-compose">
        <button type="button" class="z2-btn z2-btn-ghost z2-attach-btn" id="order-attach" title="Фото или документ">📎</button>
        <select id="chat-send-line" class="z2-chat-send-line" ${!o.lines || o.lines.length < 2 ? 'hidden' : ''}>
          <option value="">Вся заявка</option>
          ${(o.lines || []).map((ln) => `<option value="${ln.id}">${ln.type}</option>`).join('')}
        </select>
        <input id="order-chat-input" placeholder="Сообщение по этой заявке…" autocomplete="off">
        <button type="button" class="z2-btn z2-btn-primary" id="order-chat-send">➤</button>
      </div>
      <p class="z2-price-hint" style="margin-top:8px">Уведомление: push / браузер «Новое по заявке № ${o.no}» (в продукте)</p>`;
  }

  function renderNewForm() {
    const step = state.formStep;
    const price = canShowPrice() ? estimatePrice() : null;
    let body = '';
    if (step === 1) {
      body = `
        <div class="z2-grid2">
          <div class="z2-field"><label>Откуда</label><input id="f-pickup" list="addr-list" placeholder="Адрес погрузки" value="МО, Домодедово, ул. Складская, 12"></div>
          <div class="z2-field"><label>Куда</label><input id="f-dropoff" list="addr-list" placeholder="Адрес выгрузки" value=""></div>
        </div>
        <datalist id="addr-list">${Z2_MOCK.addresses.map((a) => `<option value="${a.line}">`).join('')}</datalist>
        <div class="z2-grid2">
          <div class="z2-field"><label>Дата и время подачи</label><input type="datetime-local" value="2026-10-24T09:00"></div>
        </div>
        <div class="z2-grid2">
          <div class="z2-field"><label>Телефон на погрузке *</label><input type="tel" placeholder="+7 …" value="+7 926 100-00-01"></div>
          <div class="z2-field"><label>Телефон на выгрузке *</label><input type="tel" placeholder="+7 …" value="+7 926 100-00-01" ${state.samePhone ? 'readonly' : ''}></div>
        </div>
        <label style="font-size:0.85rem;display:flex;gap:8px;align-items:center;margin-bottom:12px">
          <input type="checkbox" id="f-same-phone" ${state.samePhone ? 'checked' : ''}> Тот же номер на выгрузке
        </label>`;
    } else if (step === 2) {
      body = `
        <p style="font-size:0.85rem;color:var(--z2-muted)">Добавьте строки: тип машины × количество. Под каждой — груз (вес и габариты обязательны).</p>
        ${state.draftLines.map((ln, idx) => `
          <div class="z2-line-block" data-line="${idx}">
            <div class="z2-line-head">
              <select data-type="${idx}">
                ${Z2_MOCK.vehicleTypes.map((v) => `<option value="${v.id}" ${v.id === ln.typeId ? 'selected' : ''}>${v.icon} ${v.label}</option>`).join('')}
              </select>
              <label>Кол-во <input class="z2-qty" type="number" min="1" max="20" value="${ln.qty}" data-qty="${idx}"></label>
              ${state.draftLines.length > 1 ? `<button type="button" class="z2-btn z2-btn-ghost" data-rm-line="${idx}" style="padding:6px 10px">Удалить</button>` : ''}
            </div>
            <div class="z2-field"><label>Что везём</label><input data-cargo="${idx}" value="${ln.cargo}" placeholder="Паллеты, блоки…"></div>
            <div class="z2-grid2">
              <div class="z2-field"><label>Вес, т *</label><input data-weight="${idx}" value="${ln.weight}" placeholder="22"></div>
            </div>
            <div class="z2-field"><label>Габариты груза, м (Д × Ш × В) *</label>
              <div class="z2-grid3">
                <input data-l="${idx}" value="${ln.l}" placeholder="Д">
                <input data-w="${idx}" value="${ln.w}" placeholder="Ш">
                <input data-h="${idx}" value="${ln.h}" placeholder="В">
              </div>
            </div>
            <p class="z2-price-hint">Подобран кузов: <strong>${Z2_MOCK.vehicleTypes.find((v) => v.id === ln.typeId)?.label || '—'}</strong> — можно изменить в списке</p>
          </div>`).join('')}
        <button type="button" class="z2-btn z2-btn-ghost" id="add-line">+ Ещё машина</button>`;
    } else {
      body = `
        <p><strong>Маршрут:</strong> ${$('#f-pickup')?.value || '…'} → ${$('#f-dropoff')?.value || '…'}</p>
        <ul style="padding-left:18px;font-size:0.9rem">
          ${state.draftLines.map((ln) => {
            const v = Z2_MOCK.vehicleTypes.find((x) => x.id === ln.typeId);
            return `<li>${ln.qty}× ${v?.label} — ${ln.cargo || 'груз'}, ${ln.weight || '?'} т</li>`;
          }).join('')}
        </ul>
        <div class="z2-price-box">
          <div class="big">${price ? fmtPrice(price) : 'Цена появится после заполнения маршрута и веса'}</div>
          <div class="z2-price-hint">Без расшифровки тарифов перевозчика — только ориентир для вас</div>
        </div>
        <div class="z2-field"><label>Комментарий для диспетчера</label><textarea rows="2" placeholder="Пропуск, контакт на объекте…"></textarea></div>`;
    }

    const stepsHtml = [1, 2, 3].map((n) =>
      `<div class="z2-step-dot ${n < step ? 'done' : ''} ${n === step ? 'current' : ''}">Шаг ${n}</div>`
    ).join('');

    return `
      <h1 class="z2-screen-title">Новая заявка</h1>
      <div class="z2-card" style="margin-bottom:12px;padding:12px">
        <p style="margin:0 0 8px;font-size:0.88rem">Вопрос «вообще», без рейса? Это тоже заявка — черновик с чатом.</p>
        <button type="button" class="z2-btn z2-btn-ghost" id="btn-ask-logist-new">Спросить логиста (черновик)</button>
      </div>
      <div class="z2-mode-toggle z2-seg">
        <button type="button" data-mode="form" class="${state.formMode === 'form' ? 'active' : ''}">Форма 3 шага</button>
        <button type="button" data-mode="chat" class="${state.formMode === 'chat' ? 'active' : ''}">Чат одной фразой</button>
      </div>
      ${state.formMode === 'chat' ? renderChat() : `
        <div class="z2-steps">${stepsHtml}</div>
        <div class="z2-card">${body}</div>
        <div class="z2-actions">
          ${step > 1 ? '<button type="button" class="z2-btn z2-btn-ghost" id="step-back">Назад</button>' : ''}
          ${step < 3 ? '<button type="button" class="z2-btn z2-btn-primary" id="step-next">Далее</button>' : '<button type="button" class="z2-btn z2-btn-primary" id="step-send">Отправить заявку</button>'}
        </div>
      `}`;
  }

  function renderChat() {
    return `
      <div class="z2-chat">
        <div class="z2-chat-msgs" id="chat-msgs">
          <div class="z2-bubble bot">Напишите заявку одной фразой. Например: «Завтра 9:00 с Домодедово на Строителей 8, 2 тента 20т паллеты 22т и манипулятор 5т»</div>
        </div>
        <div class="z2-chat-foot">
          <button type="button" class="z2-btn z2-btn-ghost" id="chat-repeat" style="padding:8px 12px">Повторить прошлую</button>
          <input id="chat-input" placeholder="Ваше сообщение…" autocomplete="off">
          <button type="button" class="z2-btn z2-btn-primary" id="chat-send" style="padding:8px 14px">➤</button>
        </div>
      </div>`;
  }

  function renderCalendar() {
    return `
      <h1 class="z2-screen-title">Календарь</h1>
      <p style="color:var(--z2-muted);font-size:0.88rem">Точка на дате — машина подтверждена на этот день. Нажмите дату, чтобы увидеть заявки.</p>
      <div class="z2-card z2-cal">
        <div class="z2-cal-grid" id="cal-grid"></div>
        <div id="cal-detail" style="margin-top:12px;font-size:0.85rem"></div>
      </div>`;
  }

  function renderDocs() {
    return `
      <h1 class="z2-screen-title">Документы и оплата</h1>
      <div class="z2-card">
        <p style="margin:0 0 12px"><strong>${Z2_MOCK.company.contract.no}</strong> — <span style="color:var(--z2-ok)">${Z2_MOCK.company.contract.status}</span></p>
        ${Z2_MOCK.documents.map((d) => `
          <div class="z2-mini-line">
            <span><strong>${d.kind}</strong><br><span style="color:var(--z2-muted);font-size:0.8rem">${d.name}</span></span>
            <span style="font-size:0.78rem;color:var(--z2-muted)">${d.status}</span>
          </div>`).join('')}
        <p class="z2-price-hint" style="margin-top:12px">Счёт — по конкретной заявке. Договор и реквизиты — в «Компания» (запрос без чата).</p>
      </div>`;
  }

  function renderCompany() {
    return `
      <h1 class="z2-screen-title">Компания и адреса</h1>
      <div class="z2-card">
        <p><strong>${Z2_MOCK.company.name}</strong><br>ИНН ${Z2_MOCK.company.inn}</p>
        <h4 style="margin:16px 0 8px">Документы компании (не по заявке)</h4>
        <p class="z2-price-hint">Нужен дубликат договора или акт сверки — запросите здесь. Отдельного чата нет: логист ответит в «Документы» или по почте.</p>
        <button type="button" class="z2-btn z2-btn-primary" id="btn-doc-request" style="margin:12px 0">Запросить документ у логиста</button>
        <h4 style="margin:16px 0 8px">Сохранённые адреса</h4>
        ${Z2_MOCK.addresses.map((a) => `
          <div class="z2-mini-line"><span>${a.label}</span><span style="color:var(--z2-muted);font-size:0.8rem">${a.line}</span></div>`).join('')}
        <button type="button" class="z2-btn z2-btn-ghost" style="margin-top:12px">+ Добавить адрес</button>
      </div>`;
  }

  function renderTabsA() {
    return state.openTabs.map((t) => `
      <div class="z2-tab ${t.id === state.activeTabId ? 'active' : ''}" data-tab="${t.id}">
        <span>${t.title}</span>
        ${t.id !== 'home' ? `<button type="button" class="z2-tab-x" data-close-tab="${t.id}">×</button>` : ''}
      </div>`).join('');
  }

  function renderWork() {
    switch (state.screen) {
      case 'home': return renderHome();
      case 'orders': return renderOrders();
      case 'new': return renderNewForm();
      case 'calendar': return renderCalendar();
      case 'docs': return renderDocs();
      case 'company': return renderCompany();
      default: return renderHome();
    }
  }

  function buildCalGrid() {
    const grid = $('#cal-grid');
    if (!grid) return;
    const days = [];
    for (let d = 1; d <= 31; d++) {
      const key = `2026-10-${String(d).padStart(2, '0')}`;
      const past = d < 22;
      const has = Z2_MOCK.calendar[key];
      days.push(`<div class="z2-cal-day ${past ? 'past' : ''} ${has ? 'has' : ''} ${d === 23 ? 'today' : ''}" data-cal="${key}">${d}</div>`);
    }
    grid.innerHTML = days.join('');
  }

  function updateHeaderUnread() {
    const el = $('#header-unread');
    const n = totalUnread();
    if (!el) return;
    if (n > 0) {
      el.textContent = String(n);
      el.classList.remove('z2-hidden');
    } else {
      el.classList.add('z2-hidden');
    }
  }

  function render() {
    const work = $('.z2-work');
    const panel = $('.z2-panel');
    const tabsA = $('.z2-tabs-a');
    renderSessionBar();
    if (state.flow === 'invite') {
      if (work) work.innerHTML = renderInviteRegister();
      if (panel) { panel.innerHTML = ''; panel.classList.remove('open'); }
      bindWorkEvents();
      return;
    }
    if (state.flow === 'logist-qr') {
      if (work) work.innerHTML = renderLogistQr();
      if (panel) { panel.innerHTML = ''; panel.classList.remove('open'); }
      bindWorkEvents();
      return;
    }
    updateHeaderUnread();
    const toastEl = $('#z2-toast');
    if (toastEl) {
      toastEl.textContent = state.toast || '';
      toastEl.classList.toggle('z2-hidden', !state.toast);
    }
    if (tabsA) tabsA.innerHTML = renderTabsA();
    if (work) {
      work.innerHTML = renderWork();
      work.classList.toggle('has-panel', state.panelOpen && state.screen === 'orders');
    }
    if (panel) {
      panel.innerHTML = state.panelOpen ? renderOrderPanel() : '';
      panel.classList.toggle('open', state.panelOpen);
    }
    buildCalGrid();
    bindWorkEvents();
  }

  function bindWorkEvents() {
    $$('[data-go]').forEach((el) => el.addEventListener('click', () => goScreen(el.dataset.go, screenTitles[el.dataset.go])));

    $$('[data-otab]').forEach((b) => b.addEventListener('click', () => {
      state.orderTab = b.dataset.otab;
      render();
    }));

    $$('[data-order]').forEach((row) => row.addEventListener('click', () => openOrderPanel(row.dataset.order, 'details')));

    $$('[data-ptab]').forEach((b) => b.addEventListener('click', () => {
      state.orderPanelTab = b.dataset.ptab;
      if (state.orderPanelTab === 'chat' && state.selectedOrderId) markOrderChatRead(state.selectedOrderId);
      render();
    }));

    $('[data-open-chat]')?.addEventListener('click', () => {
      state.orderPanelTab = 'chat';
      if (state.selectedOrderId) markOrderChatRead(state.selectedOrderId);
      render();
    });

    $('#chat-line-filter')?.addEventListener('change', (e) => {
      state.chatLineFilter = e.target.value;
      render();
    });

    $('#order-chat-send')?.addEventListener('click', sendOrderChat);
    $('#order-chat-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendOrderChat(); });
    $('#order-attach')?.addEventListener('click', () => {
      const o = Z2_MOCK.orders.find((x) => x.id === state.selectedOrderId);
      if (!o) return;
      o.chat.push({
        id: 'local', from: 'customer', at: 'сейчас', text: 'Фото с погрузки (прототип)',
        attachment: { name: 'photo-pogruzka.jpg', kind: 'image' },
      });
      render();
    });

    $('#header-notif')?.addEventListener('click', () => {
      goScreen('orders');
      const first = sortByLastChat(Z2_MOCK.orders.filter((x) => x.unread > 0))[0];
      if (first) openOrderPanel(first.id, 'chat');
    });

    const askLogist = () => {
      const q = window.prompt('Ваш вопрос логисту (создастся черновик-заявка):', 'Будет машина на следующей неделе?');
      if (q) createInquiryDraft(q);
    };
    $('#btn-ask-logist')?.addEventListener('click', askLogist);
    $('#btn-ask-logist-new')?.addEventListener('click', askLogist);

    $('#btn-doc-request')?.addEventListener('click', () => {
      showToast('Запрос отправлен логисту (прототип). Ответ — в разделе «Документы», без чата.');
    });

    $('[data-convert-inquiry]')?.addEventListener('click', () => {
      showToast('Открываем полную заявку с текстом из чата (прототип)');
      goScreen('new');
    });

    $('[data-cancel-inquiry]')?.addEventListener('click', () => {
      const id = state.selectedOrderId;
      Z2_MOCK.orders = Z2_MOCK.orders.filter((x) => x.id !== id);
      closePanel();
      showToast('Черновик удалён');
      render();
    });

    $$('[data-tab]').forEach((tab) => tab.addEventListener('click', (e) => {
      if (e.target.closest('.z2-tab-x')) return;
      const t = state.openTabs.find((x) => x.id === tab.dataset.tab);
      if (t) {
        state.activeTabId = t.id;
        state.screen = t.screen;
        render();
      }
    }));

    $$('[data-close-tab]').forEach((btn) => btn.addEventListener('click', (e) => closeTab(btn.dataset.closeTab, e)));

    $$('.z2-nav-item, .z2-bottom-nav button').forEach((n) => {
      n.addEventListener('click', () => goScreen(n.dataset.screen, screenTitles[n.dataset.screen]));
    });

    const back = $('.z2-panel-back');
    if (back) back.addEventListener('click', closePanel);

    $('#step-next')?.addEventListener('click', () => { if (state.formStep < 3) { state.formStep++; render(); } });
    $('#step-back')?.addEventListener('click', () => { if (state.formStep > 1) { state.formStep--; render(); } });
    $('#step-send')?.addEventListener('click', () => {
      alert('Прототип: заявка отправлена. Статус «Принята».');
      state.formStep = 1;
      goScreen('orders');
    });

    $$('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      state.formMode = b.dataset.mode;
      render();
    }));

    $('#f-same-phone')?.addEventListener('change', (e) => {
      state.samePhone = e.target.checked;
      render();
    });

    $('#add-line')?.addEventListener('click', () => {
      state.draftLines.push({ typeId: 'board', qty: 1, cargo: '', weight: '', l: '', w: '', h: '' });
      render();
    });

    state.draftLines.forEach((ln, idx) => {
      $(`[data-type="${idx}"]`)?.addEventListener('change', (e) => { ln.typeId = e.target.value; });
      $(`[data-qty="${idx}"]`)?.addEventListener('input', (e) => { ln.qty = e.target.value; });
      $(`[data-cargo="${idx}"]`)?.addEventListener('input', (e) => { ln.cargo = e.target.value; });
      $(`[data-weight="${idx}"]`)?.addEventListener('input', (e) => { ln.weight = e.target.value; });
      $(`[data-l="${idx}"]`)?.addEventListener('input', (e) => { ln.l = e.target.value; });
      $(`[data-w="${idx}"]`)?.addEventListener('input', (e) => { ln.w = e.target.value; });
      $(`[data-h="${idx}"]`)?.addEventListener('input', (e) => { ln.h = e.target.value; });
      $(`[data-rm-line="${idx}"]`)?.addEventListener('click', () => {
        state.draftLines.splice(idx, 1);
        render();
      });
    });

    $('#chat-send')?.addEventListener('click', sendChat);
    $('#chat-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });
    $('#chat-repeat')?.addEventListener('click', () => goScreen('new'));

    $$('[data-cal]').forEach((d) => d.addEventListener('click', () => {
      const key = d.dataset.cal;
      const items = Z2_MOCK.calendar[key];
      const el = $('#cal-detail');
      if (el) {
        el.innerHTML = items
          ? items.map((i) => `<div>№ ${i.no}: ${i.label}</div>`).join('')
          : '<span class="z2-empty">Подтверждённых броней на эту дату нет</span>';
      }
    }));

    $('[data-repeat]')?.addEventListener('click', () => goScreen('new'));

    $('#invite-submit')?.addEventListener('click', () => {
      showToast('Прототип: регистрация → кабинет, привязка к ООО «Армада»');
      setFlow('cabinet');
      goScreen('home');
    });

    $('#copy-invite-url')?.addEventListener('click', () => {
      const url = Z2_MOCK.binding.invite.url;
      if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
      showToast('Ссылка скопирована');
    });
  }

  function sendOrderChat() {
    const input = $('#order-chat-input');
    const o = Z2_MOCK.orders.find((x) => x.id === state.selectedOrderId);
    if (!input || !o || !input.value.trim()) return;
    const lineSel = $('#chat-send-line');
    const lineId = lineSel && lineSel.value ? lineSel.value : null;
    const line = lineId && o.lines ? o.lines.find((l) => l.id === lineId) : null;
    const text = input.value.trim();
    o.chat.push({
      id: 'c' + Date.now(),
      from: 'customer',
      at: 'сейчас',
      text,
      lineId: lineId || undefined,
      lineLabel: line ? (line.qty > 1 ? line.qty + '× ' : '') + line.type : undefined,
    });
    o.lastChatAt = Date.now();
    o.lastMessagePreview = 'Вы: ' + text;
    input.value = '';
    render();
    const box = $('#order-chat-msgs');
    if (box) box.scrollTop = box.scrollHeight;
  }

  function sendChat() {
    const input = $('#chat-input');
    const msgs = $('#chat-msgs');
    if (!input || !msgs || !input.value.trim()) return;
    const text = input.value.trim();
    msgs.innerHTML += `<div class="z2-bubble user">${text}</div>`;
    input.value = '';
    setTimeout(() => {
      msgs.innerHTML += `<div class="z2-bubble bot">Понял: маршрут и машины записал. Уточните телефон на выгрузке или нажмите «тот же» в форме — осталось 2 шага.</div>`;
      msgs.scrollTop = msgs.scrollHeight;
    }, 400);
  }

  $$('.z2-seg button[data-nav]').forEach((b) => b.addEventListener('click', () => setNav(b.dataset.nav)));

  if (!window.__z2FlowClick) {
    window.__z2FlowClick = true;
    document.body.addEventListener('click', (e) => {
      const flowBtn = e.target.closest('[data-flow]');
      if (flowBtn && flowBtn.dataset.flow) setFlow(flowBtn.dataset.flow);
    });
  }

  document.body.dataset.nav = state.nav;
  setFlow('cabinet');
  goScreen('home');
})();
