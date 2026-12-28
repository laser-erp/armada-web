/* Список заявок: группы, строки и карточки — перенесено из admin.js без изменений, фаза 7.4. */
function ensureAdminGroupOrderLimits(){
  if(!state.adminGroupOrderLimits || typeof state.adminGroupOrderLimits!=='object'){
    state.adminGroupOrderLimits={};
  }
  return state.adminGroupOrderLimits;
}
function adminParkListOrdersPageSize(groupId){
  const lim=ensureAdminGroupOrderLimits();
  const n=lim[groupId];
  return n!=null&&n>0?n:ADMIN_PARK_LIST_ORDERS_CHUNK;
}
function adminParkListApplyDefaultExpandedGroups(groups){
  if(!adminParkListUsesCompact()) return;
  let opened=0;
  (groups||[]).forEach(g=>{
    if(state.adminExpandedGroups[g.id]!==undefined) return;
    state.adminExpandedGroups[g.id]=opened<ADMIN_PARK_LIST_OPEN_GROUPS;
    if(state.adminExpandedGroups[g.id]) opened++;
  });
}
function adminParkContextHintHtml(){
  const co=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  const dispatcher=typeof isDispatcherCompany==='function' && isDispatcherCompany(co);
  const hasPark=typeof companyHasOwnPark==='function' && companyHasOwnPark(co);
  const billingOk=typeof adminLogistExchangeBrowseEnabled==='function' && adminLogistExchangeBrowseEnabled();
  if(dispatcher){
    return hasPark
      ? 'Логист и диспетчер — одна должность. Сначала свой парк, остаток можно отдать на биржу: там вы заказчик перевозки.'
      : 'Диспетчер без своего парка: заявки на биржу — вы заказчик перевозки, партнёр везёт.';
  }
  if(!billingOk){
    return 'Биржа недоступна на текущем тарифе кабинета. Подключите тариф «Бизнес» в настройках кабинета (раздел «Тариф»).';
  }
  return hasPark
    ? 'Чтобы в меню появилась «Биржа»: Настройки кабинета → Профиль компании → включите «Диспетчер — кнопка Биржа» → Сохранить. Сначала назначайте свой парк, остаток — на биржу.'
    : 'Своего парка нет. Настройки кабинета → Профиль компании → включите «Диспетчер — кнопка Биржа» → Сохранить.';
}
function syncAdminParkHintBtn(){
  const btn=$('admin-park-hint');
  if(!btn) return;
  const on=(state.adminFilter||'all')==='inbox' && adminParkListUsesCompact();
  btn.hidden=!on;
  if(on){
    const hint=adminParkContextHintHtml();
    btn.title=hint;
    btn.setAttribute('aria-label', hint);
  }
  if(btn.dataset&&!btn.dataset.wired){
    btn.dataset.wired='1';
    btn.onclick=async ()=>{
      const msg=adminParkContextHintHtml();
      if(typeof armadaAlert==='function') await armadaAlert({ title:'Свой парк и биржа', message:msg });
      else if(typeof armadaAlertFleet==='function') await armadaAlertFleet({ title:'Свой парк и биржа', message:msg });
      else alert(msg);
    };
  }
}
function syncAdminParkListChrome(){
  const shell=$('admin');
  const list=$('admin-list');
  const on=adminParkListCompactActive();
  if(shell) shell.classList.toggle('adm-park-list-mode', on);
  if(list) list.classList.toggle('adm-park-list-v2', on);
}
function adminParkListRowHtml(o){
  const st=statusText(o);
  const stCls=orderStatusClass(o);
  const route=typeof adminKanbanRouteCompact==='function'?adminKanbanRouteCompact(o):(typeof routeText==='function'?routeText(o):'');
  const when=typeof orderListWhenLabel==='function'?orderListWhenLabel(o):'без даты';
  const drv=String(o.driverName||'').trim();
  const plate=String(o.vehiclePlate||'').trim();
  const crew=(drv&&drv!=='Диспетчер'&&drv!=='—')?`${drv}${plate?` · ${plate}`:''}`:'не назначен';
  const price=o.priceForClient?`${fmt(o.priceForClient)} ₽`:o.pricePending?'уточняется':'';
  const numLabel=adminParkListNumLabel(o);
  const ezzNum=typeof orderEzzCustomerNumberText==='function'?orderEzzCustomerNumberText(o):'';
  const whenLine=`${when}${price?` · ${price}`:''}`;
  return `<div class="park-list-row" data-order-card="${esc(o.id)}" data-id="${esc(o.id)}" role="button" tabindex="0">
    ${adminOrderPickHtml(o)}
    <span class="park-list-num" title="${esc(numLabel)}">${esc(numLabel)}</span>
    <span class="order-status park-list-st ${stCls}" title="${esc(st)}">${esc(st)}</span>
    <span class="park-list-route" title="${esc(route)}">${esc(route)}</span>
    <span class="park-list-cust" title="${esc(o.customer||'')}${ezzNum?' · '+esc(ezzNum):''}">${ezzNum?esc(ezzNum)+' · ':''}${esc(o.customer||'—')}</span>
    <span class="park-list-crew" title="${esc(crew)}">${esc(crew)}</span>
    <span class="park-list-when" title="${esc(whenLine)}">${esc(when)}${price?` · ${esc(price)}`:''}</span>
    <button type="button" class="secondary park-list-open open-rates" data-id="${esc(o.id)}">Карточка</button>
  </div>`;
}
function adminGroupOrdersHtml(orders, groupId){
  const list=orders||[];
  if(adminParkListUsesCompact()){
    const limit=adminParkListOrdersPageSize(groupId);
    const slice=list.slice(0, limit);
    let html=slice.map(adminParkListRowHtml).join('');
    if(list.length>limit){
      const step=Math.min(ADMIN_PARK_LIST_ORDERS_CHUNK, list.length-limit);
      html+=`<button type="button" class="secondary park-list-more" data-group-more="${esc(groupId)}">Показать ещё ${step} (всего ${list.length})</button>`;
    }
    return html;
  }
  return list.map(adminOrderCardHtml).join('');
}
function adminOrderCardHtml(o){
  const m=metrics(o);
  const hasRate=selectedRate(o)!=null;
  const pay=m.driverPay;
  const onEx=!!o.onExchange && !looksClosedOrder(o) && o.startOdometer==null;
  const st=statusText(o);
  const stCls=orderStatusClass(o);
  const sp=findSpaceById(orderSpaceId(o));
  const ownerLine=adminSuperUiActive()
    ? `<p>Фирма: ${esc(sp?sp.name:'—')}${o.ownerAdminName?` · ${esc(o.ownerAdminName)}`:''}</p>`
    : '';
  const phone=(()=>{ const dp=orderDriverPhone(o); return dp?` · <a href="tel:${esc(dp)}" style="color:var(--accent)" onclick="event.stopPropagation()">☎ ${esc(dp)}</a>`:''; })();
  const sideBtns=[
    onEx?`<button type="button" class="secondary go-exchange">Биржа</button>`:'',
    typeof isBookingRequested==='function' && isBookingRequested(o) && isMyFirmOrder(o)
      ?`<button type="button" class="primary in-book-ok" data-id="${o.id}">Подтвердить бронь</button>`:'',
    typeof isBookingRequested==='function' && isBookingRequested(o) && isMyFirmOrder(o)
      ?`<button type="button" class="secondary in-book-no" data-id="${o.id}">Отклонить бронь</button>`:'',
    !onEx && !looksClosedOrder(o) && !o.cancelledAt && o.startOdometer==null && isMyFirmOrder(o)
      && (typeof isDispatcherCompany==='function' && isDispatcherCompany(findCompanyById(o.ownCompanyId)||currentOwnCompany()))
      ?`<button type="button" class="secondary pub-exchange" data-id="${o.id}">Биржа</button>`:'',
    canReturnOrderToExchange(o)
      && (typeof isDispatcherCompany==='function' && isDispatcherCompany(findCompanyById(o.ownCompanyId)||currentOwnCompany()))
      ?`<button type="button" class="secondary ret-exchange" data-id="${o.id}">На биржу снова</button>`:'',
    !looksClosedOrder(o)&&!o.cancelledAt
      ?`<button type="button" class="secondary cancel-order" data-id="${o.id}">Отменить</button>`:''
  ].filter(Boolean).join('');
  const etrnBadge=typeof orderEtrnBadgeHtml==='function'?orderEtrnBadgeHtml(o):'';
  const etrnCheck=typeof orderEtrnChecklistHtml==='function'?orderEtrnChecklistHtml(o):'';
  const etrnAct=typeof adminOrderEtrnActionHtml==='function'?adminOrderEtrnActionHtml(o):'';
  return `<div class="order-card${onEx?' exchange-mark':''}" data-order-card="${esc(o.id)}">
    <div class="order-card-head">
      ${adminOrderPickHtml(o)}
      <h3>Заказ №${adminOrderSeqNo(o)}${esc(orderDayLabelSuffix(o.dayNumber))}</h3>
      ${etrnBadge}
    </div>
    <div class="order-status ${stCls}">${esc(st)}</div>
    ${etrnCheck}
    <p>${esc(dateTime(o.createdAt))}</p>
    ${ownerLine}
    ${o.ownCompanyName?`<p style="color:var(--text);font-weight:600">От: ${esc(o.ownCompanyName)}</p>`:''}
    <p>Заказчик: ${esc(o.customer||'—')}${o.carrierCompanyName?` · Перевозчик: ${esc(o.carrierCompanyName)}`:''}</p>
    ${typeof orderEzzCustomerNumberLineHtml==='function'?orderEzzCustomerNumberLineHtml(o):''}
    ${o.transportApp?`<p style="color:var(--accent)">Договор‑заявка: ${esc(o.transportApp.customerCompanyName||'')} → ${esc(o.transportApp.carrierCompanyName||'')}</p>`:''}
    <p>${esc(o.driverName)} · ${esc(o.vehiclePlate)}${o.bookedPlate&&o.bookedPlate!==o.vehiclePlate?` · бронь ${esc(o.bookedPlate)}`:''}${phone}</p>
    ${o.fulfillment==='logist'?'<p>Срочно: заказчик просит закрыть как можно скорее</p>':o.fulfillment==='direct'?'<p>Прямой парк, без срочной ставки логиста</p>':''}
    ${typeof logistMarginLine==='function'&&logistMarginLine(o)?`<p class="order-money">${esc(logistMarginLine(o))}</p>`:''}
    <p>${esc(orderContactLine(o))}</p>
    <p class="order-route">${esc(routeText(o))}</p>
    ${orderTimesLines(ensureOrderTimeStamps(o))}
    ${orderReqText(o)?`<p>ТС: ${esc(orderReqText(o))}</p>`:''}
    ${o.pricePending?`<p class="rate-missing">Цену уточнит перевозчик</p>`:''}
    ${orderScheduleLines(o, false)}
    <p class="order-km">Нулевой: ${fmt(o.emptyKmBefore)} · с грузом: ${fmt(o.loadedKm)} · до стоянки: ${fmt(o.emptyKmAfter)}</p>
    ${hasRate
      ? `<p class="order-money">Нал (ЗП): ${fmt(selectedRate(o))} ₽ · клиенту: ${fmt(clientRate(o))} ₽ · ЗП: ${fmt(pay)} ₽</p>`
      : `<p class="rate-missing">Ставка не заполнена — нажмите кнопку ниже</p>`}
    <div class="order-actions">
      ${etrnAct}
      <button type="button" class="primary open-rates" data-id="${o.id}">${hasRate?'Изменить ставки / финансы':'Заполнить ставки'}</button>
      <button type="button" class="secondary copy-order" data-id="${o.id}">Повторить</button>
      ${sideBtns?`<div class="row">${sideBtns}</div>`:''}
    </div>
  </div>`;
}
function adminGroupCardHtml(g){
  const open=!!state.adminExpandedGroups[g.id];
  const t=g.totals;
  const unassigned=adminShiftGroupIsUnassigned(g);
  const shiftNote=g.shift
    ? (g.openShift?`Смена с ${dateTime(g.shift.startedAt)}`:`Смена закрыта ${dateTime(g.shift.endedAt)}`)
    : 'Без привязки к смене';
  const ui=adminShiftGroupUiState(g);
  const title=ui.title;
  const statusCls=ui.statusCls;
  const statusLabel=ui.statusLabel;
  const headLine=unassigned
    ? `${esc(title)} · ${esc(g.dayLabel)}`
    : `${esc(title)} · ${esc(g.dayLabel)} · ${esc(g.driverName)}`;
  return `<div class="day-card day-total-card${ui.cardOpen?' open-shift':''}" data-group-card="${esc(g.id)}">
    <div class="day-card-top">
      <h3>${headLine}</h3>
      <span class="day-tog" aria-hidden="true">${open?'▼':'▶'}</span>
    </div>
    <p>${esc(g.vehiclePlate)} · заказов: ${t.count} · ${esc(shiftNote)}</p>
    <div class="day-status ${statusCls}">${esc(statusLabel)}</div>
    <div class="day-metrics">
      <div class="m"><span>Выручка</span><b class="accent">${esc(fmt(t.revenue))} ₽</b></div>
      <div class="m"><span>Расходы</span><b>${esc(fmt(t.expenses))} ₽</b></div>
      <div class="m"><span>Прибыль</span><b>${esc(fmt(t.profit))} ₽</b></div>
      <div class="m"><span>ЗП</span><b>${esc(fmt(t.pay))} ₽</b></div>
      <div class="m"><span>ГСМ</span><b>${esc(fmt(t.fuel))} ₽</b></div>
      <div class="m"><span>Км</span><b>${esc(fmt(t.km))}</b></div>
    </div>
    ${typeof adminGroupDayFooterHtml==='function'&&adminGroupDayFooterHtml(g)?`<p class="day-pay">${esc(adminGroupDayFooterHtml(g))}</p>`:''}
    ${open?`<div class="day-total-details">${adminGroupOrdersHtml(g.orders, g.id)}</div>`:''}
  </div>`;
}
