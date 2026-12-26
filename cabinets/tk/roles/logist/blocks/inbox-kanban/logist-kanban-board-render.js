/* АРМАДА logist / inbox-kanban — карточка канбана и отрисовка доски. Фаза 7.4: деление logist-kanban-board.js, перенос без изменений. */
function adminKanbanCardHtml(o){
  const rp=(Array.isArray(o.routePoints)&&o.routePoints.length>2)?o.routePoints:[]; // 23.12 кругорейс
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
  if(rp.length){ badges.push('<span class="kanban-badge">кругорейс</span>'); badges.push(`<span class="kanban-badge">${rp.length} точки</span>`); }
  const etrn=typeof orderEtrnBadgeHtml==='function'?orderEtrnBadgeHtml(o):'';
  if(o.ezz){const es=String(o.ezz.status||'');if(es==='waiting_t2')badges.push('<span class="order-etrn-badge pending">ЭЗЗ · ждёт Т2</span>');else if(es==='confirmed')badges.push('<span class="order-etrn-badge ok">ЭЗЗ · подтверждена</span>');else if(es==='declined')badges.push('<span class="order-etrn-badge warn">ЭЗЗ · отказ</span>');}
  const ezzOrBotSrc=(String(o.source||'')==='ezz'||String(o.source||'')==='bot'||String(o.id||'').startsWith('ezz-')||String(o.id||'').startsWith('bot-'));
  if(ezzOrBotSrc&&typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)&&!o.acceptedAt&&o.startOdometer==null&&!looksClosedOrder(o)&&!o.cancelledAt)badges.push('<span class="kanban-badge kanban-badge--warn">водитель не принял</span>');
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
        ${typeof orderEzzCustomerNumberLineHtml==='function'?orderEzzCustomerNumberLineHtml(o):''}
      </div>
      ${dimWarn||''}
      <span class="order-status ${stCls} kanban-card-status" title="${esc(st)}">${esc(st)}</span>
    </div>
    <p class="kanban-card-route kanban-card-route-compact" title="${esc(routeCompact)}">${rp.length?rp.map(p=>`<span class="kanban-point-kind${p.kind==='unloading'?' kanban-point-kind--unload':''}" style="font-weight:700;color:${p.kind==='unloading'?'#8b5a13':'var(--accent)'}">${p.kind==='unloading'?'Выгрузка':'Загрузка'}</span> ${esc(adminKanbanPlaceCompact(p.address||'')||String(p.address||'').split(',')[0].trim()||'')}`).join(' → '):esc(routeCompact)}</p>
    <p class="kanban-card-meta">${esc(when)}${price?` · ${esc(price)}`:''}</p>
    ${rp.length&&typeof routePointsProgress==='function'?(()=>{const pr=routePointsProgress(rp); const cur=pr.current; return `<div class="kanban-card-points" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:5px">${rp.map((p,i)=>`<span class="kanban-point-chip${routePointIsDone(p)?' kanban-point-chip--done':''}${cur&&p===cur?' kanban-point-chip--now':''}" style="font-size:10px;padding:2px 5px;border-radius:7px;border:1px solid var(--border);background:${routePointIsDone(p)?'#eaf5ee':(cur&&p===cur?'#fbf1dc':'var(--field)')}">${i+1} · ${p.kind==='unloading'?'Выгрузка':'Загрузка'}</span>`).join('')}</div><p class="kanban-card-now" style="font-size:10.5px;font-weight:700;color:#8b5a13;margin:4px 0 0">Сейчас: точка ${Math.max(1,rp.indexOf(cur)+1)} из ${rp.length} — ${cur?(cur.kind==='unloading'?'выгрузка':'загрузка')+', '+esc(adminKanbanPlaceCompact(cur.address||'')||String(cur.address||'').split(',')[0].trim()||''):'—'}</p>`;})():''}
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
