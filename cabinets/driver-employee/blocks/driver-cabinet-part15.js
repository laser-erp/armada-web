/* АРМАДА driver-cabinet — блок 15 */
function openDriverPanel(panelId, navId){
  hideDriverPanels();
  const el=$(panelId);
  if(el) el.classList.add('show');
  if(navId) setDriverNav(navId);
  syncDriverMainVisibility();
}

function driverRoutePointPhone(o, p){
  const fromPt=formatPhone(p&&p.contactPhone||'');
  if(fromPt) return fromPt;
  if(p&&p.kind==='unloading') return formatPhone(o.unloadingContactPhone||'')||'';
  return formatPhone(o.loadingContactPhone||'')||'';
}
function driverOrderPointsHtml(o){
  const pts=ensureRoutePoints(o)||[];
  if(!pts.length){
    return `<div class="route">${esc(routeText(o)||'Маршрут не указан')}</div>`;
  }
  const showContact=typeof driverMaySeeContact==='function'&&driverMaySeeContact(o);
  return `<div class="drv-points">${pts.map(p=>{
    const ph=showContact?driverRoutePointPhone(o, p):'';
    const call=ph?`<a class="drv-link" href="tel:${esc(ph)}">Позвонить</a>`:'';
    const phInner=ph?(typeof orderPhoneTextLinkHtml==='function'?orderPhoneTextLinkHtml(ph, formatPhone(ph)):esc(formatPhone(ph))):'не указан';
    const phoneLine=showContact?`<span class="meta">${phInner}${call?' · '+call:''}</span>`:'';
    return `<div class="pt"><span>${esc(kindTitle(p.kind))}</span><b>${esc(p.address||'—')}</b>${phoneLine}</div>`;
  }).join('')}</div>`;
}
function driverOrderAckBlock(o){
  if(typeof orderDriverAckState!=='function'||orderDriverAckState(o)!=='pending') return '';
  return `<div class="hint">Ожидает подтверждения заказа. Ознакомьтесь с маршрутом и подтвердите.</div>`+
    `<button type="button" class="primary drv-ack" data-id="${esc(o.id)}">Подтвердить заказ</button>`;
}
function driverOrderCardHtml(o, opts){
  opts=opts||{};
  const closed=looksClosedOrder(o)||!!o.cancelledAt;
  const enRoute=typeof orderEnRouteToLoading==='function'?orderEnRouteToLoading(o):(!closed&&o.departOdometer!=null&&o.startOdometer==null);
  const awaiting=typeof orderAwaitingFinalize==='function'?orderAwaitingFinalize(o):false;
  const ackPending=typeof orderDriverAckState==='function'&&orderDriverAckState(o)==='pending';
  const canDepart=!closed && o.startOdometer==null && !enRoute && o.departOdometer==null && !o.departAt && !o.onExchange
    && (typeof driverOrderCanDepartToday!=='function'||driverOrderCanDepartToday(o));
  const canArrive=!closed && enRoute && o.startOdometer==null;
  const inWork=!closed && !awaiting && typeof orderAfterLoadingArrival==='function'?orderAfterLoadingArrival(o):(!closed&&!awaiting&&o.startOdometer!=null);
  const stCls=closed?'closed':(awaiting?'progress':((o.startOdometer!=null||o.departOdometer!=null)?'progress':'wait'));
  const phone=formatPhone(o.contactPhone||'');
  const canContact=driverMaySeeContact(o)&&!!phone;
  const contact=driverContactLine(o);
  const contactHtml=contact&&typeof orderPhoneContactLineHtml==='function'?orderPhoneContactLineHtml(o.contactName, o.contactPhone):esc(contact);
  const loadPh=driverMaySeeContact(o)&&o.loadingContactPhone?(typeof orderPhoneTextLinkHtml==='function'?orderPhoneTextLinkHtml(o.loadingContactPhone, formatPhone(o.loadingContactPhone)):esc(formatPhone(o.loadingContactPhone))):'';
  const unloadPh=driverMaySeeContact(o)&&o.unloadingContactPhone?(typeof orderPhoneTextLinkHtml==='function'?orderPhoneTextLinkHtml(o.unloadingContactPhone, formatPhone(o.unloadingContactPhone)):esc(formatPhone(o.unloadingContactPhone))):'';
  const acts=[];
  const needContinue=!closed && !ackPending && (canDepart||canArrive||inWork||awaiting);
  if(needContinue) acts.push(`<button type="button" class="secondary drv-act-continue" data-id="${esc(o.id)}">Продолжить на главной</button>`);
  if(typeof orderTransportDocMode==='function'&&orderTransportDocMode(o)==='paper_tn'&&typeof printOrderDoc==='function'){
    const sid=(typeof orderSpaceId==='function'?orderSpaceId(o):null)||o.spaceId||null;
    const tnOk=typeof billingCanUseTnPrint!=='function'||billingCanUseTnPrint(sid).ok;
    if(tnOk) acts.push(`<button type="button" class="secondary drv-print-tn" data-id="${esc(o.id)}">Печать бланка ТН</button>${typeof orderDocShareBtnHtml==='function'?orderDocShareBtnHtml('paperTn', o.id):''}`);
  }
  if(canContact){
    acts.push(`<a class="drv-link" href="tel:${esc(phone)}">Позвонить</a>`);
    acts.push(`<a class="drv-link" href="sms:${esc(phone)}">СМС</a>`);
  }
  const docLbl=typeof orderTransportDocModeLabel==='function'?orderTransportDocModeLabel(o):'ЭТрН';
  const docLine=`<div class="meta">Документ: ${esc(docLbl==='Бумажная ТН'?'бумажная ТН':docLbl)}</div>`;
  return `<div class="drv-order-card${opts.compact?' drv-active-card':''}" data-order-card="${esc(o.id)}">
    <h3>Заказ №${o.sequentialNumber}${esc(orderDayLabelSuffix(o.dayNumber))}</h3>
    <div class="st ${stCls}">${esc(statusText(o))}</div>
    ${typeof driverOrderWorkDayNoteHtml==='function'?driverOrderWorkDayNoteHtml(o):''}
    ${docLine}
    ${canDepart&&typeof driverDepartChecklistHtml==='function'?driverDepartChecklistHtml(o):''}
    ${typeof orderOverloadWarningHtml==='function'?orderOverloadWarningHtml(o):''}
    ${driverOrderPointsHtml(o)}
    ${typeof driverPreShiftInfoHtml==='function'?driverPreShiftInfoHtml(o):''}
    ${driverOrderAckBlock(o)}
    <div class="meta">${esc(o.vehiclePlate||'—')}${o.vehicleAt?` · подача ${esc(formatRuDateTimeAt(o.vehicleAt))}`:''}</div>
    ${o.freeAt||o.vehicleAt?`<div class="meta">${o.freeAt?`Освобождение: ${esc(formatRuDateTimeAt(o.freeAt||computeFreeAt(o.vehicleAt,o,financeForOrder(o))))}`:''}</div>`:''}
    ${contact?`<div class="contact">${contactHtml}</div>`:''}
    ${driverMaySeeContact(o)?`<div class="contact">Тел. погрузки: ${loadPh||'не указан'}</div>`:''}
    ${driverMaySeeContact(o)?`<div class="contact">Тел. выгрузки: ${unloadPh||'не указан'}</div>`:''}
    ${o.departOdometer!=null&&o.startOdometer==null?`<div class="meta">Выезд ${esc(String(o.departOdometer))} км — нужен одометр на загрузке (на «Главной»).</div>`:''}
    ${o.startOdometer!=null?`<div class="meta">Погрузка ${esc(String(o.startOdometer))} км${o.endOdometer!=null?` · выгрузка ${esc(String(o.endOdometer))} км`:''}</div>`:''}
    ${typeof driverEtrnOrderCardHtml==='function'?driverEtrnOrderCardHtml(o):''}
    ${closed?`<div class="meta">${esc(driverPayText(o))}</div>`:''}
    ${acts.length?`<div class="acts">${acts.join('')}</div>`:''}
  </div>`;
}
function wireDriverOrderCards(root){
  if(!root) return;
  root.querySelectorAll('.drv-act-continue').forEach(b=>{
    b.onclick=()=>continueDriverOrder(b.dataset.id, true);
  });
  root.querySelectorAll('.drv-etrn-sign, .drv-etrn-nep').forEach(b=>{
    b.onclick=()=>{
      if(typeof openDriverEtrnSign==='function') openDriverEtrnSign(b.dataset.id, b.dataset.etrnExt||'');
    };
  });
  root.querySelectorAll('.drv-print-tn').forEach(b=>{
    b.onclick=()=>{
      if(typeof printOrderDoc==='function') printOrderDoc(b.dataset.id,'paperTn');
    };
  });
  root.querySelectorAll('.drv-ack').forEach(b=>{
    b.onclick=()=>{
      const o=orderById(b.dataset.id);
      if(!o||typeof orderDriverAckKey!=='function') return;
      o.driverAckAt=new Date().toISOString();
      o.driverAckSig=orderDriverAckKey(o);
      if(typeof driverSessionDriverId==='function') o.driverAckBy=driverSessionDriverId()||'';
      if(typeof upsertOrder==='function') upsertOrder(o);
      if(typeof showOrders==='function') showOrders();
    };
  });
}
/** Подсказка в Заявках — по состоянию открытых заказов. */
function driverOrdersActionHint(openOrders){
  const list=openOrders||[];
  if(!list.length) return 'Закрытые заявки ниже. Новые появятся здесь.';
  const enRoute=list.some(o=>!o.onExchange&&(o.departOdometer!=null||!!o.departAt));
  const inWork=list.some(o=>!o.onExchange&&o.startOdometer!=null);
  if(enRoute||inWork) return 'Статус и одометры — в карточках. Кнопки «Выехал / загрузка / выгрузка» только на вкладке «Главная».';
  const head=typeof driverDepartQueueHead==='function'?driverDepartQueueHead():null;
  if(head) return `Первый к выезду сегодня — заказ №${head.sequentialNumber}. Кнопки «Выехал / загрузка / выгрузка» только на вкладке «Главная».`;
  return 'На сегодня к выезду заказов нет. Заказы на другие даты — в карточках.';
}
function showOrders(keepScroll){
  if(typeof syncDriverOrderCopiesFromShifts==='function') syncDriverOrderCopiesFromShifts();
  openDriverPanel('orders-panel','btn-orders');
  const mine=typeof driverPortalOrders==='function'?driverPortalOrders():allOrders().filter(o=>orderBelongsToDriver(o) && !o.onExchange);
  const cancelledMine=typeof driverCancelledOrders==='function'?driverCancelledOrders():[];
  const board=driverExchangeEnabled(DRIVER)?exchangeOrders():[];
  let html='';
  if(board.length){
    html+=`<div class="drv-section-label">Биржа</div>`;
    html+=`<div class="orders-hint">Логист ищет машину. Если вы владелец и сами за рулём — берите заказ здесь: планированием занимается логист.</div>`;
    html+=board.map(o=>`<div class="drv-order-card" style="margin-bottom:8px">
      <h3>№${o.sequentialNumber}${esc(orderDayLabelSuffix(o.dayNumber))}</h3>
      <div class="st wait">На бирже</div>
      ${driverOrderPointsHtml(o)}
      <div class="meta">${o.vehicleAt?`Подача ${esc(formatRuDateTimeAt(o.vehicleAt))}`:esc(dateTime(o.createdAt))}</div>
      <div class="acts"><button type="button" class="primary take-exchange" data-id="${o.id}">Взять заказ</button></div>
    </div>`).join('');
  } else if(driverExchangeEnabled(DRIVER)){
    html+=`<div class="orders-hint">Биржа пуста</div>`;
  }
  if(!mine.length && !board.length && !cancelledMine.length){
    $('orders-list').innerHTML=`<div class="empty">Пока нет заявок</div>`;
    syncDriverMainVisibility();
    return;
  }
  if(mine.length || cancelledMine.length){
    const open=mine.filter(o=>!looksClosedOrder(o) && !o.cancelledAt);
    const closedMine=mine.filter(o=>looksClosedOrder(o) || o.cancelledAt);
    const closed=closedMine.concat(cancelledMine.filter(c=>!closedMine.some(m=>m.id===c.id)));
    html+=`<div class="drv-section-label">Мои заявки</div>`;
    html+=`<div class="orders-hint">${esc(driverOrdersActionHint(open))}</div><div id="orders-error" class="error"></div>`;
    html+=`<div class="driver-home-orders" style="max-height:none">`;
    html+=open.map(o=>driverOrderCardHtml(o)).join('');
    html+=driverClosedOrdersHtml(closed); /* → driver-orders-closed-list.js */
    html+=`</div>`;
  }
  $('orders-list').innerHTML=html;
  document.querySelectorAll('.take-exchange').forEach(b=>b.onclick=()=>takeExchangeOrder(b.dataset.id));
  wireDriverOrderCards($('orders-list'));
  wireDriverClosedOrders($('orders-list'));
  renderDriverBanner();
  syncDriverMainVisibility();
  const scrollEl=document.querySelector('#orders-panel .orders-panel-scroll');
  if(scrollEl && keepScroll!==true) scrollEl.scrollTop=0;
}
function takeExchangeOrder(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o || !o.onExchange){ showOrdersError('Заказ уже недоступен'); return; }
  if(!driverExchangeEnabled(DRIVER)){ showOrdersError('Биржа для вас выключена'); return; }
  const shift=syncOpenShiftRuntime();
  if(!shift && !state.shift){ showOrdersError('Сначала откройте смену'); return; }
  if(!isEtoDone(shift) && !isEtoDone(state.shift)){ showOrdersError('Сначала завершите ЕТО'); return; }
  if(hasOpenOrder()){ showOrdersError(inProgressOrder()?'Сначала закройте текущий заказ':'Сначала отметьте прибытие по текущему заказу'); return; }
  o.onExchange=false;
  o.executorType='own';
  o.driverName=DRIVER;
  o.driverPercent=driverPercent(DRIVER);
  o.vehiclePlate=state.shift?.vehiclePlate || state.vehicles[0]?.plate || o.vehiclePlate;
  upsertOrder(o);
  showOrders();
  beginDepart(o.id, true);
}

