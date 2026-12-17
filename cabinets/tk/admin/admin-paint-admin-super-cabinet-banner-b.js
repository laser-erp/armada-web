/* Вторая половина cabinets/tk/admin/admin-paint-admin-super-cabinet-banner.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ admin-paint-admin-super-cabinet-banner.js. */
/* Вариант 1 (task-34): «Заявки на подключение» — 5 секций-карточек в едином стиле супер-админа. Логика/кнопки/классы прежние. */
function supLeadSec(title, hint, count, cards, emptyTitle, emptyHint) {
  return `<section class="form-section sup-lead-sec">
      <div class="sup-lead-sec-head">
        <h2 class="form-section-title">${title}</h2>
        <span class="sup-lead-count${count ? ' has' : ''}">${count}</span>
      </div>
      <p class="cat-panel-hint">${hint}</p>
      <div class="cat-list">
        ${cards || `<div class="empty-box"><b>${emptyTitle}</b><span>${emptyHint}</span></div>`}
      </div>
    </section>`;
}

function renderAdminConnectLeads(){
  migrateCustomerPortalLeads();
  const portalLeads=typeof pendingPortalAccessLeads==='function'?pendingPortalAccessLeads():[];
  const carrierLeads=typeof pendingCarrierConnectLeads==='function'?pendingCarrierConnectLeads():[];
  const logistLeads=typeof pendingLogistConnectLeads==='function'?pendingLogistConnectLeads():[];
  const selfSignupLeads=typeof pendingSelfSignupLeads==='function'?pendingSelfSignupLeads():[];
  const pilotProjectLeads=typeof pendingPilotProjectLeads==='function'?pendingPilotProjectLeads():[];
  const form=$('connect-leads-form');
  if(!form) return;
  const emptyAll=!portalLeads.length&&!carrierLeads.length&&!logistLeads.length&&!selfSignupLeads.length&&!pilotProjectLeads.length;
  const dt=(v)=>esc(typeof dateTime==='function'?dateTime(v):v);

  const pilotSec=supLeadSec('Пилотный проект · с главной',
    `<a href="/landing.html#pilot" target="_blank" rel="noopener">landing.html#pilot</a> — окно «Пилотный проект». Пометка <strong>пилот</strong>.`,
    pilotProjectLeads.length,
    pilotProjectLeads.map(l=>`
      <div class="item-card sup-lead" data-lead-id="${esc(l.id)}">
        <div class="item-top">
          <div class="item-name">${esc(l.company)} <span class="chip amber">пилот</span></div>
          <span class="hint">${dt(l.createdAt)}</span>
        </div>
        <div class="hint">${esc(l.phone)}${l.contactName?` · ${esc(l.contactName)}`:''}${l.fleetSize?` · ${esc(l.fleetSize)} маш.`:''}</div>
        ${l.workNeeds?`<div class="hint"><strong>Нужно в работе:</strong> ${esc(l.workNeeds)}</div>`:''}
        ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
        <div class="row sup-lead-actions">
          <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
        </div>
      </div>`).join(''),
    'Пока пусто', 'Заявки из окна «Пилотный проект» на главной появятся здесь');

  const portalSec=supLeadSec('Новый заказчик · портал',
    `С <a href="/kp-zakaz.html" target="_blank" rel="noopener">kp-zakaz.html</a> — «Хочу отправлять грузы». В справочнике включите портал и выдайте PIN.`,
    portalLeads.length,
    portalLeads.map(l=>`
      <div class="item-card sup-lead" data-lead-id="${esc(l.id)}">
        <div class="item-top">
          <div class="item-name">${esc(l.company)}</div>
          <span class="hint">${dt(l.createdAt)}</span>
        </div>
        <div class="hint">${esc(l.phone)}${l.inn?` · ИНН ${esc(l.inn)}`:''}${l.contactName?` · ${esc(l.contactName)}`:''}</div>
        ${l.workNeeds?`<div class="hint"><strong>Нужно в работе:</strong> ${esc(l.workNeeds)}</div>`:''}
        ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
        ${l.carrierHint?`<div class="hint">Перевозчик: ${esc(l.carrierHint)}</div>`:''}
        <div class="row sup-lead-actions">
          <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
        </div>
      </div>`).join(''),
    'Пока пусто', 'Заявки заказчиков с посадочной страницы появятся здесь');

  const carrierSec=supLeadSec('Новый перевозчик',
    `<a href="/pilot.html?role=carrier" target="_blank" rel="noopener">pilot.html</a> · роль перевозчик. Создайте кабинет, руководителя, вход /a и /v.`,
    carrierLeads.length,
    carrierLeads.map(l=>`
      <div class="item-card sup-lead" data-lead-id="${esc(l.id)}">
        <div class="item-top">
          <div class="item-name">${esc(l.company)} <span class="chip">перевозчик</span></div>
          <span class="hint">${dt(l.createdAt)}</span>
        </div>
        <div class="hint">${esc(l.phone)}${l.contactName?` · ${esc(l.contactName)}`:''}${l.city?` · ${esc(l.city)}`:''}${l.fleetSize?` · ${esc(l.fleetSize)} маш.`:''}</div>
        ${l.workNeeds?`<div class="hint"><strong>Нужно в работе:</strong> ${esc(l.workNeeds)}</div>`:''}
        ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
        <div class="row sup-lead-actions">
          <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
        </div>
      </div>`).join(''),
    'Пока пусто', 'Заявки перевозчиков с pilot.html появятся здесь');

  const selfSignupSec=supLeadSec('Саморегистрация · логист / ТК',
    `<a href="/logist-register.html" target="_blank" rel="noopener">logist-register.html</a> — кабинет уже создан, пробный период 30 дней. Можно <strong>заблокировать</strong> (подписка приостановлена).`,
    selfSignupLeads.length,
    selfSignupLeads.map(l=>`
      <div class="item-card sup-lead" data-lead-id="${esc(l.id)}">
        <div class="item-top">
          <div class="item-name">${esc(l.company)}${l.status==='blocked'?' <span class="chip red">заблокирован</span>':''}</div>
          <span class="hint">${dt(l.createdAt)}</span>
        </div>
        <div class="hint">${esc(l.phone)}${l.inn?` · ИНН ${esc(l.inn)}`:''}${l.contactName?` · ${esc(l.contactName)}`:''}${l.spaceId?` · Space ${esc(l.spaceId)}`:''}</div>
        <div class="row sup-lead-actions">
          ${l.status!=='blocked'?`<button type="button" class="secondary self-signup-block-btn" data-lead-id="${esc(l.id)}">Заблокировать</button>`:''}
          <button type="button" class="secondary self-signup-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
          ${l.spaceId?`<a class="secondary sup-lead-link" href="/a/" target="_blank" rel="noopener">Кабинет /a</a>`:''}
        </div>
      </div>`).join(''),
    'Пока пусто', 'Саморегистрации логистов и ТК с logist-register.html появятся здесь');

  const logistSec=supLeadSec('Новый логист · заявка (ручная)',
    `<a href="/pilot.html?role=logist" target="_blank" rel="noopener">pilot.html</a> · роль логист. Пилот 30 дней — кабинет, руководитель, справочники.`,
    logistLeads.length,
    logistLeads.map(l=>`
      <div class="item-card sup-lead" data-lead-id="${esc(l.id)}">
        <div class="item-top">
          <div class="item-name">${esc(l.company)} <span class="chip">логист</span></div>
          <span class="hint">${dt(l.createdAt)}</span>
        </div>
        <div class="hint">${esc(l.phone)}${l.contactName?` · ${esc(l.contactName)}`:''}${l.city?` · ${esc(l.city)}`:''}${l.fleetSize?` · ${esc(l.fleetSize)} маш.`:''}</div>
        ${l.workNeeds?`<div class="hint"><strong>Нужно в работе:</strong> ${esc(l.workNeeds)}</div>`:''}
        ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
        <div class="row sup-lead-actions">
          <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
        </div>
      </div>`).join(''),
    'Пока пусто', 'Ручные заявки логистов появятся здесь после отправки формы pilot.html');

  form.innerHTML=`
    <p class="cat-panel-hint sup-lead-intro">Заявки на перевозку с <a href="/order.html" target="_blank" rel="noopener">order.html</a> — в канбан «Входящие». Здесь только подключение кабинетов.</p>
    ${emptyAll?`<div class="banner info sup-lead-empty-all"><b>Нет необработанных заявок на подключение.</b> Новые заявки с лендингов появятся в секциях ниже.</div>`:''}
    <div class="sup-leads-grid">
      ${carrierSec}
      ${selfSignupSec}
      ${logistSec}
      ${portalSec}
      ${pilotSec}
    </div>`;
  $('connect-leads-back').onclick=()=>{ show('admin'); renderAdmin(); };
  wireCustomerPortalLeadButtons(form, renderAdminConnectLeads);
  form.querySelectorAll('.self-signup-block-btn').forEach(b=>b.onclick=async ()=>{
    if(!adminSuperUiActive()) return;
    const id=b.dataset.leadId;
    if(!id||typeof blockSelfSignupLead!=='function') return;
    if(!(await armadaAsk('Заблокировать кабинет? Вход останется, но работа будет недоступна.'))) return;
    blockSelfSignupLead(id);
    renderAdminConnectLeads();
    updateAdminConnectLeadsBadge();
  });
  form.querySelectorAll('.self-signup-done-btn').forEach(b=>b.onclick=()=>{
    if(!adminSuperUiActive()) return;
    const id=b.dataset.leadId;
    if(!id||typeof markSelfSignupLeadDone!=='function') return;
    markSelfSignupLeadDone(id);
    renderAdminConnectLeads();
    updateAdminConnectLeadsBadge();
  });
  updateAdminConnectLeadsBadge();
}
function openAdminActivity(){
  if(!adminSuperUiActive()){ alert('Доступно только супер админу'); return; }
  const run=async()=>{
    if(typeof armadaSuperLoadGlobalsIfHub==='function') await armadaSuperLoadGlobalsIfHub('activity');
    renderAdminActivity();
    show('admin-activity-screen');
  };
  void run();
}
