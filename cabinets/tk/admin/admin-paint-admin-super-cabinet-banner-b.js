/* Вторая половина cabinets/tk/admin/admin-paint-admin-super-cabinet-banner.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ admin-paint-admin-super-cabinet-banner.js. */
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
  form.innerHTML=`
    <p class="cat-panel-hint">Очередь с лендингов: подключить <strong>заказчика</strong> (портал /z), <strong>перевозчика</strong> или <strong>логиста</strong> (пилот). Заявки на перевозку с <a href="/order.html" target="_blank" rel="noopener">order.html</a> — в канбан «Входящие».</p>
    ${emptyAll?`<div class="empty" style="margin:12px 0">Нет необработанных заявок на подключение</div>`:''}
    <section class="form-section">
      <h2 class="form-section-title">Пилотный проект · с главной</h2>
      <p class="cat-panel-hint"><a href="/landing.html#pilot" target="_blank" rel="noopener">landing.html#pilot</a> — окно «Пилотный проект». Пометка <strong>пилот</strong>.</p>
      <div class="cat-list">
        ${pilotProjectLeads.length?pilotProjectLeads.map(l=>`
          <div class="item-card" data-lead-id="${esc(l.id)}">
            <div class="item-top">
              <div class="item-name">${esc(l.company)} <span class="hint">· пилот</span></div>
              <span class="hint">${esc(typeof dateTime==='function'?dateTime(l.createdAt):l.createdAt)}</span>
            </div>
            <div class="hint">${esc(l.phone)}${l.contactName?` · ${esc(l.contactName)}`:''}${l.fleetSize?` · ${esc(l.fleetSize)} маш.`:''}</div>
            ${l.workNeeds?`<div class="hint"><strong>Нужно в работе:</strong> ${esc(l.workNeeds)}</div>`:''}
            ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
            <div class="row" style="margin-top:8px">
              <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
            </div>
          </div>`).join(''):`<div class="empty">Пока пусто</div>`}
      </div>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">Новый заказчик · портал</h2>
      <p class="cat-panel-hint">С <a href="/kp-zakaz.html" target="_blank" rel="noopener">kp-zakaz.html</a> — «Хочу отправлять грузы». В справочнике включите портал и выдайте PIN.</p>
      <div class="cat-list">
        ${portalLeads.length?portalLeads.map(l=>`
          <div class="item-card" data-lead-id="${esc(l.id)}">
            <div class="item-top">
              <div class="item-name">${esc(l.company)}</div>
              <span class="hint">${esc(typeof dateTime==='function'?dateTime(l.createdAt):l.createdAt)}</span>
            </div>
            <div class="hint">${esc(l.phone)}${l.inn?` · ИНН ${esc(l.inn)}`:''}${l.contactName?` · ${esc(l.contactName)}`:''}</div>
            ${l.workNeeds?`<div class="hint"><strong>Нужно в работе:</strong> ${esc(l.workNeeds)}</div>`:''}
            ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
            ${l.carrierHint?`<div class="hint">Перевозчик: ${esc(l.carrierHint)}</div>`:''}
            <div class="row" style="margin-top:8px">
              <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
            </div>
          </div>`).join(''):`<div class="empty">Пока пусто</div>`}
      </div>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">Новый перевозчик</h2>
      <p class="cat-panel-hint"><a href="/pilot.html?role=carrier" target="_blank" rel="noopener">pilot.html</a> · роль перевозчик. Создайте кабинет, руководителя, вход /a и /v.</p>
      <div class="cat-list">
        ${carrierLeads.length?carrierLeads.map(l=>`
          <div class="item-card" data-lead-id="${esc(l.id)}">
            <div class="item-top">
              <div class="item-name">${esc(l.company)} · перевозчик</div>
              <span class="hint">${esc(typeof dateTime==='function'?dateTime(l.createdAt):l.createdAt)}</span>
            </div>
            <div class="hint">${esc(l.phone)}${l.contactName?` · ${esc(l.contactName)}`:''}${l.city?` · ${esc(l.city)}`:''}${l.fleetSize?` · ${esc(l.fleetSize)} маш.`:''}</div>
            ${l.workNeeds?`<div class="hint"><strong>Нужно в работе:</strong> ${esc(l.workNeeds)}</div>`:''}
            ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
            <div class="row" style="margin-top:8px">
              <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
            </div>
          </div>`).join(''):`<div class="empty">Пока пусто</div>`}
      </div>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">Саморегистрация · логист / ТК</h2>
      <p class="cat-panel-hint"><a href="/logist-register.html" target="_blank" rel="noopener">logist-register.html</a> — кабинет уже создан, пробный период 30 дней. Можно <strong>заблокировать</strong> (подписка приостановлена).</p>
      <div class="cat-list">
        ${selfSignupLeads.length?selfSignupLeads.map(l=>`
          <div class="item-card" data-lead-id="${esc(l.id)}">
            <div class="item-top">
              <div class="item-name">${esc(l.company)}${l.status==='blocked'?' <span class="hint">· заблокирован</span>':''}</div>
              <span class="hint">${esc(typeof dateTime==='function'?dateTime(l.createdAt):l.createdAt)}</span>
            </div>
            <div class="hint">${esc(l.phone)}${l.inn?` · ИНН ${esc(l.inn)}`:''}${l.contactName?` · ${esc(l.contactName)}`:''}</div>
            ${l.spaceId?`<div class="hint">Space: ${esc(l.spaceId)}</div>`:''}
            <div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px">
              ${l.status!=='blocked'?`<button type="button" class="secondary self-signup-block-btn" data-lead-id="${esc(l.id)}">Заблокировать</button>`:''}
              <button type="button" class="secondary self-signup-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
              ${l.spaceId?`<a class="secondary" href="/a/" target="_blank" rel="noopener">Кабинет /a</a>`:''}
            </div>
          </div>`).join(''):`<div class="empty">Пока пусто</div>`}
      </div>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">Новый логист · заявка (ручная)</h2>
      <p class="cat-panel-hint"><a href="/pilot.html?role=logist" target="_blank" rel="noopener">pilot.html</a> · роль логист. Пилот 30 дней — кабинет, руководитель, справочники.</p>
      <div class="cat-list">
        ${logistLeads.length?logistLeads.map(l=>`
          <div class="item-card" data-lead-id="${esc(l.id)}">
            <div class="item-top">
              <div class="item-name">${esc(l.company)} · логист</div>
              <span class="hint">${esc(typeof dateTime==='function'?dateTime(l.createdAt):l.createdAt)}</span>
            </div>
            <div class="hint">${esc(l.phone)}${l.contactName?` · ${esc(l.contactName)}`:''}${l.city?` · ${esc(l.city)}`:''}${l.fleetSize?` · ${esc(l.fleetSize)} маш.`:''}</div>
            ${l.workNeeds?`<div class="hint"><strong>Нужно в работе:</strong> ${esc(l.workNeeds)}</div>`:''}
            ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
            <div class="row" style="margin-top:8px">
              <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
            </div>
          </div>`).join(''):`<div class="empty">Пока пусто</div>`}
      </div>
    </section>`;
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
