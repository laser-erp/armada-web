/* АРМАДА customer-portal — отрисовка кабинета заказчика (renderCustomerPortal). Фаза 7.4: деление customer-portal-part12.js, перенос без изменений. */
/* 17.12: карточка заявки в едином стиле /z (как макет Варианта 1). Данные и обработчики — прежние. */
function custOrderPhonePretty(p){
  const s=String(p||'').replace(/\D/g,'');
  if(s.length===11&&s[0]==='7') return `+7 ${s.slice(1,4)} ${s.slice(4,7)}-${s.slice(7,9)}-${s.slice(9,11)}`;
  return String(p||'');
}
function custOrderCardHtml(o){
  const st=customerOrderStatusLabel(o);
  const isCancelled=!!o.cancelledAt;
  const closed=typeof looksClosedOrder==='function'&&looksClosedOrder(o);
  const stChip=isCancelled?'red':closed?'green':(o.bookStatus==='confirmed'?'green':(o.bookStatus==='requested'?'amber':'blue'));
  const stPre=closed&&!isCancelled?'✓ ':(isCancelled?'× ':'');
  const price=isCancelled?'':(o.pricePending?'Уточнит диспетчер':(+o.priceForClient>0?`${fmt(typeof orderClientPayable==='function'?orderClientPayable(o):o.priceForClient)} ₽`:'—'));
  const created=o.createdAt&&typeof formatCustomerPortalShortAt==='function'?formatCustomerPortalShortAt(o.createdAt):'';
  const pickup=o.vehicleAt&&typeof formatCustomerPortalShortAt==='function'?formatCustomerPortalShortAt(o.vehicleAt):'';
  const own=String(o.ownCompanyName||'').trim();
  const loadAddr=String(o.loadingAddress||'').trim();
  const unloadAddr=String(o.unloadingAddress||'').trim();
  const reqParts=String(typeof orderReqText==='function'?orderReqText(o):'').split(' · ').map(x=>x.trim()).filter(Boolean);
  const docTxt=(o.customerDriverDocsConfirm&&o.customerDriverDocsConfirm.text)||{};
  let drvName=String(docTxt.driverName||o.driverName||'').trim();
  let drvPlate=String(docTxt.plate||o.vehiclePlate||'').trim();
  let drvPhone=String(docTxt.driverPhone||(typeof orderDriverPhone==='function'?orderDriverPhone(o):'')||'').trim();
  if(['Диспетчер','Биржа','—','-'].includes(drvName)) drvName='';
  if(['—','-'].includes(drvPlate)) drvPlate='';
  if(typeof waitingLogistDriver==='function'&&drvName&&waitingLogistDriver(drvName)) drvName='';
  const assigned=!!(drvName&&drvPlate);
  const bookLine=o.bookedPlate
    ?(o.bookStatus==='confirmed'?`бронь ${o.bookedPlate} подтверждена`:o.bookStatus==='rejected'?`бронь ${o.bookedPlate} отклонена`:`запрос брони ${o.bookedPlate}`)
    :'';
  const routeHtml=(loadAddr||unloadAddr)
    ?`<div class="cust-route">
        <div class="cust-rr"><span class="cust-rr-pin a" aria-hidden="true">А</span><div class="cust-rr-txt"><div class="cust-rr-cap">Загрузка</div><div class="cust-rr-addr">${esc(loadAddr||'—')}</div></div></div>
        <div class="cust-rr"><span class="cust-rr-pin b" aria-hidden="true">Б</span><div class="cust-rr-txt"><div class="cust-rr-cap">Выгрузка</div><div class="cust-rr-addr">${esc(unloadAddr||'—')}</div></div></div>
      </div>`
    :`<p class="cust-order-route-fallback">${esc(typeof routeText==='function'?routeText(o):'')}</p>`;
  const driverHtml=assigned
    ?`<div class="cust-drv-banner">
        <span class="cust-drv-ic" aria-hidden="true">✓</span>
        <div class="cust-drv-main"><div class="cust-drv-t">Водитель и ТС назначены</div><div class="cust-drv-d">${drvPhone?`${esc(drvName)} · ${typeof orderPhoneTextLinkHtml==='function'?orderPhoneTextLinkHtml(drvPhone, custOrderPhonePretty(drvPhone)):esc(custOrderPhonePretty(drvPhone))}`:esc(drvName)}</div></div>
        <span class="cust-plate">${esc(drvPlate)}</span>
      </div>`
    :'';
  const docsBlock=typeof customerDriverDocsConfirmHtml==='function'?customerDriverDocsConfirmHtml(o):'';
  const cancelBtn=(!isCancelled&&o.startOdometer==null)
    ?`<button type="button" class="cust-btn cust-btn-ghost cust-btn-danger cust-cancel-order" data-order-id="${esc(o.id)}">Отменить</button>`:'';
  const repeatBtn=customerOrderRepeatable(o)
    ?`<button type="button" class="cust-btn cust-btn-outline cust-repeat-order" data-order-id="${esc(o.id)}">Повторить</button>`:'';
  return `<article class="cust-card cust-order-card" data-order-id="${esc(o.id)}">
    <div class="cust-order-head">
      <div class="cust-order-head-l">
        <div class="cust-order-title-row"><h3 class="cust-order-title">Заявка № ${esc(o.sequentialNumber||'—')}</h3><span class="cust-chip ${stChip}">${esc(stPre+st)}</span>${bookLine?`<span class="cust-chip grey">${esc(bookLine)}</span>`:''}</div>
        <div class="cust-order-created">${created?`создана ${esc(created)}`:''}${own?`${created?' · ':''}перевозчик ${esc(own)}`:''}${o.fulfillment==='direct'?' · свой парк':''}</div>
      </div>
      <div class="cust-order-head-r">
        <div class="cust-order-price">${esc(price)}</div>
        ${pickup?`<div class="cust-order-pickup">Подача: ${esc(pickup)}</div>`:''}
      </div>
    </div>
    <div class="cust-order-body">
      ${routeHtml}
      ${reqParts.length?`<div class="cust-order-meta">${reqParts.map(x=>`<span class="cust-ometa">${esc(x)}</span>`).join('')}</div>`:''}
      ${docsBlock||driverHtml}
      ${typeof customerOrderPriceBreakdownHtml==='function'?customerOrderPriceBreakdownHtml(o):''}
      ${typeof customerOrderVehicleAtPastWarning==='function'?customerOrderVehicleAtPastWarning(o):''}
      ${typeof orderOverloadWarningHtml==='function'?orderOverloadWarningHtml(o):''}
      ${typeof customerEtrnT1CardHtml==='function'?customerEtrnT1CardHtml(o):''}
    </div>
    <div class="cust-order-foot">
      <button type="button" class="cust-foot-link cust-goto-docs">Документы → «Бух доки»</button>
      <div class="cust-order-foot-actions">${cancelBtn}${repeatBtn}</div>
    </div>
  </article>`;
}

function renderCustomerPortal(){
  if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
  const co=resolveCustomerPortalCompany();
  // 16.12: обновить справочник ГО/ГП и авто-поля ГП при каждом рендере портала (после входа/синка состояния)
  if(typeof custPartyRefreshList==='function'){ custPartyRefreshList('shipper'); custPartyRefreshList('consignee'); }
  if(typeof syncCustomerConsigneeUi==='function') syncCustomerConsigneeUi();
  const carrier=customerCarrierForForm();
  const head=$('cust-portal-head');
  if(head) head.textContent=co?co.name:'Заказчик';
  const sub=$('cust-portal-sub');
  if(sub) sub.textContent=carrier?`Перевозчик: ${carrier.name}`:'';
  if(typeof syncCustomerCarrierTexts==='function') syncCustomerCarrierTexts();
  loadCustomerOrderDraftRaw();
  maybePromptCustomerOrderDraft();
  const loadEl=$('cust-load');
  const unloadEl=$('cust-unload');
  const pendingDraft=loadCustomerOrderDraftRaw();
  const hasPendingDraft=pendingDraft&&customerOrderDraftHasContent(pendingDraft);
  if(loadEl && !hasPendingDraft && co&&co.loadingAddresses&&co.loadingAddresses[0] && !loadEl.value) loadEl.value=co.loadingAddresses[0];
  if(unloadEl && !hasPendingDraft && co&&co.unloadingAddresses&&co.unloadingAddresses[0] && !unloadEl.value) unloadEl.value=co.unloadingAddresses[0];
  syncCustomerVehicleTypeUi();
  applyCustomerPortalUrlParams();
  syncCustomerVehicleDateCalVisibility();
  syncCustomerTempField();
  if(typeof wireVehicleAtHint==='function') wireVehicleAtHint('cust', ()=>{
    if(customerDateCalEnabled()) paintCustomerVehicleDateCal();
    paintCustomerFleetOptions();
  });
  wireCustomerTimePresets();
  const whenEl=$('cust-when-needed');
  if(whenEl&&!whenEl.dataset.wired){
    whenEl.dataset.wired='1';
    whenEl.onchange=()=>{
      updateCustomerPricePreview();
      paintCustomerFleetOptions();
      scheduleCustomerOrderDraftSave();
    };
  }
  if((loadEl&&loadEl.value) && (unloadEl&&unloadEl.value)) refreshCustomerRouteKm();
  else updateCustomerTripModeDisplay(carrier?financeForCompanyId(carrier.id):normalizeFinance(state.finance));
  paintCustomerFleetOptions();
  paintCustomerBookingCal();
  const list=$('cust-orders-list');
  if(list){
    const orders=customerOrders().slice(0,20);
    const day=customerCal.from;
    const shown=day?orders.filter(o=>{
      const k=typeof orderServiceDayKey==='function'?orderServiceDayKey(o):(typeof dayKeyFromIso==='function'?dayKeyFromIso(o.vehicleAt||o.createdAt):'');
      return k===day;
    }):orders;
    const dayHint=$('cust-orders-day-hint');
    if(dayHint){
      if(day){
        dayHint.hidden=false;
        const lbl=typeof driverHistDayLabel==='function'?driverHistDayLabel(day):day;
        dayHint.textContent=`Показаны заявки на ${lbl}. Сбросить фильтр — в «Календарь броней».`;
      }else dayHint.hidden=true;
    }
    list.innerHTML=shown.length?shown.map(o=>custOrderCardHtml(o)).join(''):(day?'<div class="cust-empty-line">На эту дату заявок нет</div>':'<div class="cust-empty-line">Заявок ещё нет</div>');
    list.querySelectorAll('.cust-goto-docs').forEach(btn=>{
      btn.onclick=()=>setCustomerPortalTab('docs');
    });
    list.querySelectorAll('.cust-repeat-order').forEach(btn=>{
      if(btn.dataset.wired) return;
      btn.dataset.wired='1';
      btn.onclick=async (e)=>{
        e.preventDefault();
        await customerRepeatOrderById(btn.getAttribute('data-order-id')||'');
      };
    });
    list.querySelectorAll('.cust-cancel-order').forEach(btn=>{
      if(btn.dataset.wired) return;
      btn.dataset.wired='1';
      btn.onclick=async (e)=>{
        e.preventDefault();
        const oid=btn.getAttribute('data-order-id')||'';
        const ok=typeof armadaConfirm==='function'
          ?await armadaConfirm({title:'Отменить заявку?',message:'Заявка будет снята с диспетчера.',okLabel:'Отменить заявку',cancelLabel:'Назад'})
          :confirm('Отменить заявку?');
        if(!ok) return;
        if(typeof cancelOrderForCustomer==='function' && cancelOrderForCustomer(oid,'Отмена заказчиком')){
          renderCustomerPortal();
        }
      };
    });
    if(typeof wireCustomerEtrnT1==='function') wireCustomerEtrnT1(list);
  }
  renderCustomerDocsAlerts(co, carrier);
  renderCustomerGlobalAlerts();
  updateCustomerPricePreview();
  const notifyBtn=$('cust-notify-toggle');
  if(notifyBtn){
    const nOn=customerNotifyActive();
    const nTxt=nOn?'Уведомления: вкл':'Уведомления: выкл';
    const nLbl=notifyBtn.querySelector('.cust-notify-txt');
    if(nLbl) nLbl.textContent=nTxt; else notifyBtn.textContent=nTxt;
    notifyBtn.setAttribute('aria-label', nTxt);
    notifyBtn.title=nTxt;
    notifyBtn.classList.toggle('on', nOn);
  }
  maybeNotifyCustomerOrderUpdates();
  paintCustomerFormChecklist();
  renderCustomerInvoicesList();
  if(typeof renderCustomerRequisites==='function') renderCustomerRequisites();
  if(typeof refreshCustomerPortalInvoices==='function'){
    refreshCustomerPortalInvoices().then(()=>{
      if(document.querySelector('#customer-portal.show')) renderCustomerInvoicesList();
    });
  }
  renderCustomerDocsByOrder();
  syncCustomerPortalTabUi();
  syncCustomerDocsTabBadge();
  syncCustomerOrdersTabBadge();
  if(typeof syncCustomerCabinetExtras==='function') syncCustomerCabinetExtras();
  if(typeof armadaApplyMobileEnterKeyHints==='function') armadaApplyMobileEnterKeyHints($('customer-portal'));
  const chatInp=$('cust-chat-input');
  if(chatInp){ chatInp.setAttribute('enterkeyhint','enter'); chatInp.setAttribute('lang','ru'); }
  syncCustomerChatRepeatQuickAction();
  if(typeof customerPrefillRouteFromLastOrder==='function') customerPrefillRouteFromLastOrder();  // 16.12: пустые адреса/контакты — из прошлой заявки заказчика
}

