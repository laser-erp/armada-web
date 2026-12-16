/* АРМАДА customer / orders-chat — черновик заявки: сброс формы, баннер, применение и предложение черновика. Фаза 7.4: деление customer-order-draft-ui.js, перенос без изменений. */
function resetCustomerOrderForm(){
  resetCustomerChat();
  clearCustomerChatState();
  resetCustomerOrderFormFields();
  const okBox=$('cust-submit-success');
  if(okBox) okBox.hidden=true;
  if(typeof syncCustomerOrderModeUi==='function') syncCustomerOrderModeUi(); // 14.12 №241: вернуть чек-лист для новой заявки
}
function discardCustomerOrderDraft(){
  resetCustomerOrderForm();
  clearCustomerOrderDraft();
}
function hideCustomerDraftBanner(){
  const box=$('cust-draft-banner');
  if(box) box.hidden=true;
}
function showCustomerDraftBanner(draft){
  const box=$('cust-draft-banner');
  const text=$('cust-draft-banner-text');
  if(!box||!text||!draft) return;
  text.textContent=`Есть черновик заявки от ${customerDraftTimeLabel(draft.savedAt)}. Восстановить?`;
  box.hidden=false;
}
function applyCustomerOrderDraft(draft){
  if(!draft) return;
  customerDraftApplying=true;
  try{
    const f=draft.fields||{};
    CUST_ORDER_DRAFT_FIELD_IDS.forEach(id=>{
      const el=$(id);
      if(!el || f[id]==null) return;
      el.value=String(f[id]);
    });
    CUST_ORDER_DRAFT_CHECK_IDS.forEach(id=>{
      const el=$(id);
      if(!el || f[id]==null) return;
      el.checked=!!f[id];
    });
    resetCustomerVehicleTypes();
    (draft.vehicleTypes||[]).forEach(vtype=>{
      const el=document.querySelector(`#cust-vehicle-types [data-vtype="${vtype}"]`);
      if(el) el.checked=true;
    });
    clearCustomerLoadUnloadMethods();
    (draft.loadMethods||[]).forEach(id=>setCustomerLoadMethod(id, true));
    (draft.unloadMethods||[]).forEach(id=>setCustomerUnloadMethod(id, true));
    syncCustomerClosedAllCheckbox();
    syncCustomerRefrAllCheckbox();
    syncCustomerOpenAllCheckbox();
    syncCustomerVehicleTypeUi();
    syncCustomerPayloadTons();
    syncCustomerCargoKind();
    syncCustomerTempField();
    syncCustomerVehicleDateCalVisibility();
    syncCustomerShipperFields();
    if(typeof syncCustomerConsigneeUi==='function') syncCustomerConsigneeUi();
    if(draft.vehicleDateCal){
      customerVehicleDateCal.year=+draft.vehicleDateCal.year||customerVehicleDateCal.year;
      customerVehicleDateCal.month=+draft.vehicleDateCal.month||customerVehicleDateCal.month;
      customerVehicleDateCal.from=draft.vehicleDateCal.from||null;
      if(customerDateCalEnabled()) paintCustomerVehicleDateCal();
    }
    customerCal.from=draft.bookCalFrom||null;
    customerRouteKm=draft.routeKm>0?draft.routeKm:null;
    customerRouteGeometry=null;
    const priceEl=$('cust-price');
    if(priceEl && draft.priceAuto!=null) priceEl.dataset.auto=String(draft.priceAuto);
    const volEl=$('cust-cargo-volume');
    if(volEl && draft.volumeManual!=null) volEl.dataset.manual=String(draft.volumeManual);
    const chat=draft.chat||{};
    if(chat.messages&&chat.messages.length){
      customerChat={
        messages:chat.messages.slice(),
        stepIndex:+chat.stepIndex||0,
        data:customerChatMigrateData(Object.assign({}, chat.data||{})),
        summaryReady:!!chat.summaryReady
      };
      saveCustomerChatState();
    }else{
      resetCustomerChat();
    }
    const mode=draft.mode==='chat'?'chat':'form';
    setCustomerOrderMode(mode);
    if(mode==='chat') initCustomerChatWizard(false);
    const load=(($('cust-load')||{}).value||'').trim();
    const unload=(($('cust-unload')||{}).value||'').trim();
    if(load&&unload) refreshCustomerRouteKm();
    else updateCustomerPricePreview();
    paintCustomerFleetOptions();
    paintCustomerBookingCal();
    paintCustomerFormChecklist();
    hideCustomerDraftBanner();
    customerDraftPromptLoaded=draft.savedAt;
  }finally{
    customerDraftApplying=false;
  }
}
function customerPortalFormIsEmpty(){
  const fields={};
  CUST_ORDER_DRAFT_FIELD_IDS.forEach(id=>{
    const el=$(id);
    if(!el) return;
    fields[id]=el.value;
  });
  CUST_ORDER_DRAFT_CHECK_IDS.forEach(id=>{
    const el=$(id);
    if(!el) return;
    fields[id]=!!el.checked;
  });
  return !customerOrderDraftHasContent({
    fields,
    vehicleTypes:customerSelectedVehicleTypes(),
    loadMethods:customerSelectedLoadMethods(),
    unloadMethods:customerSelectedUnloadMethods(),
    chat:customerChat
  });
}
function maybePromptCustomerOrderDraft(){
  if(!currentCustomer) return;
  const draft=loadCustomerOrderDraftRaw();
  if(!draft || !customerOrderDraftHasContent(draft)){
    hideCustomerDraftBanner();
    return;
  }
  if(customerDraftPromptLoaded && customerDraftPromptLoaded===draft.savedAt) return;
  showCustomerDraftBanner(draft);
}
