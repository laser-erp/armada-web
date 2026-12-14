/* АРМАДА logist / inbox-kanban — карточка канбана и отрисовка доски. Фаза 7.4: деление logist-kanban-board.js, перенос без изменений. */
function adminKanbanCardHtml(o){
  const st=statusText(o);
  const stCls=orderStatusClass(o);
  const badges=[];
  if(o.executorType==='partner'){
    const pn=o.carrierCompanyName||(o.transportApp&&o.transportApp.carrierCompanyName)||'партнёр';
    badges.push(`<span class="kanban-badge kanban-badge--partner">Партнёр · ${esc(pn)}</span>`);
  }
  if(typeof isBookingRequested==='function'&&isBookingRequested(o)){
    badges.push('<span class="kanban-badge kanban-badge--warn">Бронь</span>');
  }
  if(typeof adminOrderPastPickup==='function'&&adminOrderPastPickup(o)){
    badges.push('<span class="kanban-badge kanban-badge--warn" title="Время подачи прошло, рейс не начат">просрочена</span>');
  }
  if(o.fulfillment==='logist'&&typeof orderKeepsLogist==='function'&&orderKeepsLogist(o)&&!o.onExchange){
    badges.push('<span class="kanban-badge">Срочно</span>');
  }
  const etrn=typeof orderEtrnBadgeHtml==='function'?orderEtrnBadgeHtml(o):'';
  const etrnCheck=typeof orderEtrnChecklistHtml==='function'?orderEtrnChecklistHtml(o,{compact:true}):'';
  const price=o.priceForClient?`${fmt(o.priceForClient)} ₽`:o.pricePending?'цена уточняется':'';
  const when=typeof orderListWhenLabel==='function'?orderListWhenLabel(o):'без даты';
  const dimWarn=adminKanbanCardDimWarnHtml(o);
  const quick=[];
  if(typeof isBookingRequested==='function'&&isBookingRequested(o)&&isMyFirmOrder(o)){
    quick.push(`<button type="button" class="secondary in-book-ok" data-id="${esc(o.id)}">Подтвердить</button>`);
    quick.push(`<button type="button" class="secondary in-book-no" data-id="${esc(o.id)}">Отклонить</button>`);
  }
  if(!o.onExchange&&!looksClosedOrder(o)&&!o.cancelledAt&&o.startOdometer==null&&isMyFirmOrder(o)
    &&typeof isDispatcherCompany==='function'&&isDispatcherCompany(findCompanyById(o.ownCompanyId)||currentOwnCompany())){
    quick.push(`<button type="button" class="secondary pub-exchange" data-id="${esc(o.id)}">Биржа</button>`);
  }
  const etrnAct=typeof adminOrderEtrnActionHtml==='function'?adminOrderEtrnActionHtml(o):'';
  if(etrnAct) quick.unshift(etrnAct);
  if(adminKanbanOrderHasAssignFleet(o)&&adminKanbanAssignReassignMode(o)){
    quick.push(`<button type="button" class="secondary kanban-assign-open" data-id="${esc(o.id)}">Назначение</button>`);
  }
  if(quick.length){
    quick.push(`<button type="button" class="secondary open-rates" data-id="${esc(o.id)}">Карточка</button>`);
  }
  const menu=quick.length?`<details class="kanban-card-menu">
    <summary class="kanban-card-menu-btn" aria-label="Действия по заявке">⋯</summary>
    <div class="kanban-card-menu-panel">${quick.join('')}</div>
  </details>`:'';
  const assignBtn=(typeof isLogistInboxOrder==='function'&&isLogistInboxOrder(o)&&adminKanbanOrderHasAssignFleet(o))
    ?`<button type="button" class="primary kanban-assign-open" data-id="${esc(o.id)}">Назначить</button>`:'';
  const foot=[assignBtn, menu].filter(Boolean).join('');
  const cardTitle=adminKanbanCardTitle(o);
  const cardCust=String(o.customer||'—').trim();
  const routeCompact=adminKanbanRouteCompact(o);
  return `<article class="kanban-card" data-order-card="${esc(o.id)}" tabindex="0">
    <div class="kanban-card-head">
      <div class="kanban-card-title-wrap">
        <strong class="kanban-card-title" title="${esc(cardTitle)}">${esc(cardTitle)}</strong>
        <p class="kanban-card-customer" title="${esc(cardCust)}">${esc(cardCust)}</p>
      </div>
      ${dimWarn||''}
      <span class="order-status ${stCls} kanban-card-status" title="${esc(st)}">${esc(st)}</span>
    </div>
    <p class="kanban-card-route kanban-card-route-compact" title="${esc(routeCompact)}">${esc(routeCompact)}</p>
    <p class="kanban-card-meta">${esc(when)}${price?` · ${esc(price)}`:''}</p>
    ${adminKanbanDriverLineHtml(o)}
    ${typeof logistDepartReadinessBadge==='function'?logistDepartReadinessBadge(o):''}
    ${etrnCheck}
    ${badges.length||etrn?`<div class="kanban-card-badges">${badges.join('')}${etrn||''}</div>`:''}
    ${adminKanbanAssignBlockHtml(o)}
    ${adminKanbanReassignBlockHtml(o)}
    ${foot?`<div class="kanban-card-foot">${foot}</div>`:''}
  </article>`;
}
function renderAdminKanbanBoard(orders){
  const buckets={inbox:[],assigned:[],exchange:[],progress:[],closed:[]};
  (orders||[]).forEach(o=>{
    const key=typeof adminKanbanColumnKey==='function'?adminKanbanColumnKey(o):null;
    if(key==='closed'){
      if(adminKanbanIncludeClosed(o)) buckets.closed.push(o);
      return;
    }
    if(key&&buckets[key]) buckets[key].push(o);
  });
  Object.keys(buckets).forEach(k=>{
    buckets[k].sort((a,b)=>adminKanbanSortKey(b)-adminKanbanSortKey(a));
  });
  if(buckets.inbox.length&&typeof markAdminInboxOrdersSeen==='function') markAdminInboxOrdersSeen(buckets.inbox);
  const hiddenClosed=(orders||[]).filter(o=>looksClosedOrder(o)&&!adminKanbanIncludeClosed(o)).length;
  const mobCol=state.adminKanbanMobileCol||'inbox';
  const mobTabs=ADMIN_KANBAN_COLUMNS.map(col=>{
    const n=(buckets[col.id]||[]).length;
    const on=col.id===mobCol;
    const accent=ADMIN_KANBAN_COL_ACCENT[col.id]||'var(--accent)';
    return `<button type="button" class="kanban-mob-tab${on?' on':''}" data-kanban-tab="${col.id}" role="tab" aria-selected="${on?'true':'false'}" style="--kanban-tab-accent:${accent}"><span class="kanban-mob-dot" style="background:${accent}"></span>${esc(col.title)} <b>${n}</b></button>`;
  }).join('');
  const cols=ADMIN_KANBAN_COLUMNS.map(col=>{
    const list=buckets[col.id]||[];
    const accent=ADMIN_KANBAN_COL_ACCENT[col.id]||'var(--accent)';
    const cards=list.length?list.map(adminKanbanCardHtml).join(''):'<p class="kanban-col-empty" aria-hidden="true"></p>';
    const closedMore=col.id==='closed'&&hiddenClosed>0
      ?`<button type="button" class="secondary kanban-closed-more">Ещё ${hiddenClosed} (старше ${ADMIN_KANBAN_CLOSED_DAYS} дн.)</button>`
      :'';
    return `<section class="kanban-col" data-kanban-col="${col.id}" style="--kanban-col-accent:${accent}">
      <header class="kanban-col-head"><span>${esc(col.title)}</span><b>${list.length}</b></header>
      <div class="kanban-col-body">${cards}${closedMore}</div>
    </section>`;
  }).join('');
  return `<div class="orders-board-head">
    <details class="cat-panel-hint kanban-etrn-hint"><summary>Что значат T1–T4 (ЭТрН)</summary>T1 не блокирует выезд со стоянки · T1+T2 — до выезда с грузом с погрузки · T3 — грузополучатель · T4 — выдача перевозчиком</details>
  </div>
  <div class="kanban-mob-tabs" role="tablist" aria-label="Колонки канбана">${mobTabs}</div>
  <div class="kanban-board-wrap" data-kanban-mob-col="${esc(mobCol)}"><div class="kanban-board">${cols}</div></div>`;
}
