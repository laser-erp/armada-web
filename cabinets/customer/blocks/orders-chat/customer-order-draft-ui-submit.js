/* АРМАДА customer / orders-chat — после отправки заявки: сообщение, ссылки на счёт, сброс полей формы. Фаза 7.4: деление customer-order-draft-ui.js, перенос без изменений. */
function customerSubmitSuccessMessage(invoice, order){
  const name=customerChatUsableFirstName();
  const who=name?`С вами, ${name}, `:''; 
  let html=`${who}приятно иметь дело. Документы по заявке:`;
  html+=`<ul class="cust-doc-submit-list">`;
  html+=`<li><strong>Счёт</strong> — ${invoice?'сформирован, откройте ниже':'после назначения водителя и договор‑заявки (вкладка «Бух доки»)'}</li>`;
  const co=currentCustomer&&findCompanyById(currentCustomer.companyId);
  const fcSt=typeof customerFrameworkContractStatus==='function'?customerFrameworkContractStatus(co):'none';
  html+=`<li><strong>Договор</strong> — ${fcSt==='signed'?'подписан':fcSt==='pending'?'ожидает подписания (вкладка «Бух доки»)':'будет подготовлен'}</li>`;
  html+=`<li><strong>Заявка на перевозку</strong> — после назначения ТС и водителя</li>`;
  html+=`<li><strong>Акт</strong> — после закрытия заказа</li>`;
  html+=`<li><strong>ЭТрН</strong> — T1 грузоотправитель до выезда с грузом (КЭП); T2 перевозчик на погрузке; T3 грузополучатель; T4 перевозчик на выгрузке. Выезд со стоянки без T1. Без КЭП — бумажная ТН</li>`;
  html+=`</ul>`;
  if(invoice){
    html+=`<button type="button" class="chat-invoice-link cust-invoice-link" data-invoice-id="${esc(invoice.id)}" data-order-id="${esc(order&&order.id||'')}">Открыть счёт №${esc(invoice.number)}</button>`;
  }
  if(order&&customerContactEmail(order)){
    html+=`<button type="button" class="secondary cust-doc-email-all" data-order-id="${esc(order.id)}" style="margin-top:6px">Отправить документы на email</button>`;
  }
  if(order&&typeof customerOrderDocumentsHtml==='function'){
    html+=`<details class="cust-order-docs-wrap" style="margin-top:8px"><summary>Документы по заявке №${esc(order.sequentialNumber)}</summary>${customerOrderDocumentsHtml(order)}</details>`;
  }
  return html;
}
function customerOpenInvoiceFromEl(btn){
  if(!btn) return;
  const id=btn.getAttribute('data-invoice-id');
  const orderId=btn.getAttribute('data-order-id');
  if(typeof openCustomerInvoice==='function'){ openCustomerInvoice(id, orderId); return; }
  if(id&&typeof downloadCustomerInvoice==='function'){ downloadCustomerInvoice(id); return; }
  alert('Не удалось открыть счёт — обновите страницу (кнопка «Обновить» в шапке).');
}
function customerWireInvoiceLinks(_root){
  /* клики по .cust-invoice-link — делегирование в wireCustomerPortal */
}
function customerChatAfterOrderSubmit(order, invoice){
  customerChat.messages.push({
    role:'bot',
    html:`<strong>Заявка №${esc(order.sequentialNumber)} отправлена.</strong><br>${customerSubmitSuccessMessage(invoice, order)}`,
    stepId:'submitted'
  });
  customerChat.stepIndex=CUST_CHAT_STEPS.length;
  customerChat.summaryReady=false;
  customerChat.data={cargoItems:[]};
  markCustomerLastSubmit(order);
  customerDraftSaveMutedUntil=Date.now()+10000;
  clearCustomerOrderDraft();
  saveCustomerChatState();
  customerChatRenderAll();
  customerWireInvoiceLinks($('cust-chat-thread'));
  if(typeof wireCustomerOrderDocuments==='function') wireCustomerOrderDocuments($('cust-chat-thread'));
}
function customerFormAfterOrderSubmit(order, invoice){
  const box=$('cust-submit-success');
  if(box){
    box.hidden=false;
    const heightHint=order.cargoHeightOversizeLegal&&typeof armadaFleetBodyHeight!=='undefined'
      ?`<p class="warn" style="margin-top:8px">${esc(armadaFleetBodyHeight.CUSTOMER_OVERSIZE_HEIGHT_HINT)}</p>`:'';
    const num=order&&order.sequentialNumber!=null?order.sequentialNumber:'—';
    box.innerHTML=`<strong>Заявка №${esc(num)} отправлена.</strong><br>${customerSubmitSuccessMessage(invoice, order)}${heightHint}`;
    customerWireInvoiceLinks(box);
    if(typeof wireCustomerOrderDocuments==='function') wireCustomerOrderDocuments(box);
  }
  markCustomerLastSubmit(order);
  customerDraftSaveMutedUntil=Date.now()+10000;
  clearCustomerOrderDraft();
}
function resetCustomerOrderFormFields(){
  customerDraftApplying=true;
  try{
    clearTimeout(customerDraftSaveTimer);
    customerDraftSaveTimer=null;
    const defaultFields={
      'cust-cargo-kind':'general',
      'cust-trip-mode':'auto',
      'cust-body-type':'tent',
      'cust-weight-unit':'t',
      'cust-fulfillment':'logist'
    };
    CUST_ORDER_DRAFT_FIELD_IDS.forEach(id=>{
      const el=$(id);
      if(!el) return;
      el.value=defaultFields[id]!=null?defaultFields[id]:'';
    });
    CUST_ORDER_DRAFT_CHECK_IDS.forEach(id=>{
      const el=$(id);
      if(!el) return;
      el.checked=id==='cust-shipper-same';
    });
    syncCustomerShipperFields();
    if(typeof resetCustomerPartyState==='function') resetCustomerPartyState();
    if(typeof syncCustomerConsigneeUi==='function') syncCustomerConsigneeUi();
    const priceEl=$('cust-price');
    if(priceEl) delete priceEl.dataset.auto;
    const volEl=$('cust-cargo-volume');
    if(volEl) volEl.dataset.manual='0';
    resetCustomerVehicleTypes();
    customerRouteKm=null;
    customerRouteGeometry=null;
    if(typeof renderCustomerRouteMap==='function') renderCustomerRouteMap(null);
    customerVehicleDateCal.from=null;
    customerCal.from=null;
    syncCustomerPayloadTons();
    syncCustomerCargoKind();
    syncCustomerTempField();
    syncCustomerVehicleDateCalVisibility();
    const chatInp=$('cust-chat-input');
    if(chatInp) chatInp.value='';
    const chatSearch=$('cust-chat-vtype-search');
    if(chatSearch) chatSearch.value='';
    const chatSuggest=$('cust-chat-vtype-suggest');
    if(chatSuggest){ chatSuggest.innerHTML=''; chatSuggest.hidden=true; }
    if(customerOrderMode()==='chat' && !customerChat.messages.some(m=>m.stepId==='submitted')){
      initCustomerChatWizard(true);
    }else if(customerOrderMode()==='chat'){
      customerChatRenderAll();
    }
    updateCustomerPricePreview();
    paintCustomerFleetOptions();
    paintCustomerBookingCal();
    paintCustomerFormChecklist();
    const err=$('cust-form-error');
    if(err) err.textContent='';
  }finally{
    customerDraftApplying=false;
  }
}
