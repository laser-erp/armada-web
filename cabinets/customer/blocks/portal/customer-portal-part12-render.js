/* АРМАДА customer-portal — отрисовка кабинета заказчика (renderCustomerPortal). Фаза 7.4: деление customer-portal-part12.js, перенос без изменений. */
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
      const k=typeof dayKeyFromIso==='function'?dayKeyFromIso(o.vehicleAt||o.createdAt):'';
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
    list.innerHTML=shown.length?shown.map(o=>{
      const st=customerOrderStatusLabel(o);
      const awaitAssign=typeof portalOrderAwaitingAssignment==='function'&&portalOrderAwaitingAssignment(o);
      const stCls=o.cancelledAt?'closed':looksClosedOrder(o)?'closed':o.bookStatus==='confirmed'?'closed':o.bookStatus==='requested'?'inbox':o.onExchange?'exchange':awaitAssign?'inbox':(o.startOdometer!=null?'progress':(typeof waitingLogistDriver==='function'&&waitingLogistDriver(o.driverName)?'inbox':''));
      const bookLine=o.bookedPlate
        ?(o.bookStatus==='confirmed'
          ?`бронь ${o.bookedPlate} подтверждена`
          :o.bookStatus==='rejected'
            ?`бронь ${o.bookedPlate} отклонена`
            :`запрос бронi ${o.bookedPlate}`)
        :'';
      const driverMeta=customerOrderDriverMeta(o);
      return `<div class="card" style="margin-bottom:8px">
        <h3>№ ${esc(o.sequentialNumber||'—')} · <span class="order-status ${stCls}">${esc(st)}</span></h3>
        <p class="meta">${esc(routeText(o))}</p>
        <p class="meta">${esc(o.ownCompanyName||'Диспетчер')}${bookLine?` · ${esc(bookLine)}`:''}${o.fulfillment==='direct'?' · свой парк':''}</p>
        <p class="meta">${driverMeta?`${esc(driverMeta)} · `:''}${esc(customerOrderCardMetaLine(o))}</p>
        ${typeof customerOrderPriceBreakdownHtml==='function'?customerOrderPriceBreakdownHtml(o):''}
        ${customerOrderVehicleAtPastWarning(o)}
        ${typeof orderOverloadWarningHtml==='function'?orderOverloadWarningHtml(o):''}
        ${orderReqText(o)?`<p class="meta">${esc(orderReqText(o))}</p>`:''}
        ${typeof customerDriverDocsConfirmHtml==='function'?customerDriverDocsConfirmHtml(o):''}
        ${typeof customerEtrnT1CardHtml==='function'?customerEtrnT1CardHtml(o):''}
        <p class="meta"><button type="button" class="hint cust-goto-docs" style="border:0;background:transparent;cursor:pointer;padding:0;font-size:inherit">Документы → «Бух доки»</button></p>
        ${customerOrderRepeatable(o)?`<p class="cust-order-card-actions"><button type="button" class="secondary cust-repeat-order" data-order-id="${esc(o.id)}">Повторить</button></p>`:''}
        ${(!o.cancelledAt&&o.startOdometer==null)?`<p class="cust-order-card-actions"><button type="button" class="secondary cust-cancel-order" data-order-id="${esc(o.id)}">Отменить</button></p>`:''}
      </div>`;
    }).join(''):(day?'<div class="empty">На эту дату заявок нет</div>':'<div class="empty">Заявок ещё нет</div>');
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
  if(notifyBtn) notifyBtn.textContent=customerNotifyActive()?'Уведомления: вкл':'Уведомления: выкл';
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
  if(typeof armadaApplyMobileEnterKeyHints==='function') armadaApplyMobileEnterKeyHints($('customer-portal'));
  const chatInp=$('cust-chat-input');
  if(chatInp){ chatInp.setAttribute('enterkeyhint','enter'); chatInp.setAttribute('lang','ru'); }
  syncCustomerChatRepeatQuickAction();
  if(typeof customerPrefillRouteFromLastOrder==='function') customerPrefillRouteFromLastOrder();  // 16.12: пустые адреса/контакты — из прошлой заявки заказчика
}

