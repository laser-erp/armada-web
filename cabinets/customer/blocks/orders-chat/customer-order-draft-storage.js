/* АРМАДА customer / orders-chat — черновик заявки: ключи, сохранение (фаза 4.1c) */
function customerOrderDraftKey(){
  const id=currentCustomer&&currentCustomer.companyId;
  return id?`${CUST_ORDER_DRAFT_PREFIX}_${id}`:null;
}
function customerLastSubmitKey(){
  const id=currentCustomer&&currentCustomer.companyId;
  return id?`${CUST_LAST_SUBMIT_PREFIX}_${id}`:null;
}
function markCustomerLastSubmit(order){
  const key=customerLastSubmitKey();
  if(!key||!order) return;
  try{
    localStorage.setItem(key, JSON.stringify({
      orderId:order.id||null,
      createdAt:order.createdAt||new Date().toISOString(),
      load:String(order.loadingAddress||'').trim(),
      unload:String(order.unloadingAddress||'').trim(),
      cargo:String(order.cargoDescription||'').trim()
    }));
  }catch(_){}
}
function customerDraftMatchesLastSubmit(draft){
  const key=customerLastSubmitKey();
  if(!key||!draft) return false;
  try{
    const last=JSON.parse(localStorage.getItem(key)||'null');
    if(!last) return false;
    const f=draft.fields||{};
    const load=String(f['cust-load']||'').trim();
    const unload=String(f['cust-unload']||'').trim();
    const cargo=String(f['cust-cargo-text']||'').trim();
    const draftTs=Date.parse(draft.savedAt||0)||0;
    const submitTs=Date.parse(last.createdAt||0)||0;
    if(submitTs&&draftTs&&Math.abs(draftTs-submitTs)<600000) return true;
    if(load&&unload&&last.load===load&&last.unload===unload) return true;
    if(cargo&&load&&last.cargo===cargo&&last.load===load) return true;
    return false;
  }catch(_){ return false; }
}
function customerOrderDraftIsDefaultsOnly(d){
  if(!d||!currentCustomer) return false;
  const co=findCompanyById(currentCustomer.companyId);
  if(!co) return false;
  const f=d.fields||{};
  const load=String(f['cust-load']||'').trim();
  const unload=String(f['cust-unload']||'').trim();
  const defLoad=(co.loadingAddresses&&co.loadingAddresses[0]||'').trim();
  const defUnload=(co.unloadingAddresses&&co.unloadingAddresses[0]||'').trim();
  const contentFields=['cust-cargo-text','cust-weight-value','cust-load-note','cust-unload-note',
    'cust-loading-contact-name','cust-loading-contact-phone','cust-unloading-contact-name','cust-unloading-contact-phone',
    'cust-cargo-places','cust-cargo-volume','cust-vehicle-date','cust-vehicle-time','cust-trip-price','cust-price'];
  if(contentFields.some(id=>String(f[id]||'').trim())) return false;
  if((d.vehicleTypes||[]).length) return false;
  if((d.loadMethods||[]).length||(d.unloadMethods||[]).length) return false;
  const chat=d.chat||{};
  if((chat.messages||[]).length>1) return false;
  if(chat.data&&Object.keys(chat.data).length) return false;
  if(!load&&!unload) return false;
  return !!(defLoad&&defUnload&&load===defLoad&&unload===defUnload);
}
function customerDraftTimeLabel(iso){
  if(!iso) return '';
  if(typeof dateTime==='function') return dateTime(iso);
  try{
    const d=new Date(iso);
    if(Number.isNaN(d.getTime())) return '';
    const pad=n=>String(n).padStart(2,'0');
    return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }catch(_){ return ''; }
}
function loadCustomerOrderDraftRaw(){
  const key=customerOrderDraftKey();
  if(!key) return null;
  try{
    const raw=JSON.parse(localStorage.getItem(key)||'null');
    if(!raw||!raw.savedAt) return null;
    const age=Date.now()-new Date(raw.savedAt).getTime();
    if(!(age>=0) || age>CUST_ORDER_DRAFT_TTL_MS){
      localStorage.removeItem(key);
      return null;
    }
    if(!customerOrderDraftHasContent(raw)){
      localStorage.removeItem(key);
      return null;
    }
    return raw;
  }catch(_){ return null; }
}
function customerChatDraftIsSubmitted(chat){
  return (chat&&chat.messages||[]).some(m=>m&&m.stepId==='submitted');
}
function customerDraftLikelySubmitted(draft){
  if(!draft||!currentCustomer) return false;
  if(customerDraftMatchesLastSubmit(draft)) return true;
  const draftTs=Date.parse(draft.savedAt||0)||0;
  const f=draft.fields||{};
  const load=String(f['cust-load']||'').trim();
  const unload=String(f['cust-unload']||'').trim();
  const cargo=String(f['cust-cargo-text']||'').trim();
  return customerOrders().some(o=>{
    if(!o||o.cancelledAt) return false;
    const created=Date.parse(o.createdAt||0)||0;
    const routeMatch=load&&unload
      && String(o.loadingAddress||'').trim()===load
      && String(o.unloadingAddress||'').trim()===unload;
    const cargoMatch=cargo&&load
      && String(o.cargoDescription||'').trim()===cargo
      && String(o.loadingAddress||'').trim()===load;
    if(!routeMatch&&!cargoMatch) return false;
    if(created&&draftTs&&draftTs<created-300000) return false;
    return true;
  });
}
function customerOrderDraftHasContent(d){
  if(!d) return false;
  if(customerChatDraftIsSubmitted(d.chat)) return false;
  if(customerDraftLikelySubmitted(d)) return false;
  if(customerOrderDraftIsDefaultsOnly(d)) return false;
  const f=d.fields||{};
  const textKeys=['cust-cargo-text','cust-load','cust-unload','cust-weight-value','cust-load-note','cust-unload-note',
    'cust-loading-contact-name','cust-loading-contact-phone','cust-unloading-contact-name','cust-unloading-contact-phone',
    'cust-cargo-places','cust-cargo-volume','cust-vehicle-date','cust-vehicle-time','cust-trip-price','cust-price'];
  if(textKeys.some(id=>String(f[id]||'').trim())) return true;
  if((d.vehicleTypes||[]).length) return true;
  if((d.loadMethods||[]).length || (d.unloadMethods||[]).length) return true;
  const chat=d.chat||{};
  if((chat.messages||[]).length>1) return true;
  if(chat.data && Object.keys(chat.data).length) return true;
  return false;
}
function collectCustomerOrderDraft(){
  if(!currentCustomer) return null;
  if(customerOrderMode()==='chat') customerChatSyncFromForm();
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
  const priceEl=$('cust-price');
  const volEl=$('cust-cargo-volume');
  return {
    v:1,
    companyId:currentCustomer.companyId,
    savedAt:new Date().toISOString(),
    mode:customerOrderMode(),
    fields,
    vehicleTypes:customerSelectedVehicleTypes(),
    loadMethods:customerSelectedLoadMethods(),
    unloadMethods:customerSelectedUnloadMethods(),
    routeKm:customerRouteKm>0?customerRouteKm:null,
    bookCalFrom:customerCal.from||null,
    vehicleDateCal:{year:customerVehicleDateCal.year, month:customerVehicleDateCal.month, from:customerVehicleDateCal.from||null},
    priceAuto:priceEl&&priceEl.dataset.auto!=null?priceEl.dataset.auto:null,
    volumeManual:volEl&&volEl.dataset.manual!=null?volEl.dataset.manual:null,
    chat:{
      messages:customerChat.messages.slice(),
      stepIndex:customerChat.stepIndex,
      data:Object.assign({}, customerChat.data||{}),
      summaryReady:!!customerChat.summaryReady
    }
  };
}
function persistCustomerOrderDraft(){
  if(customerDraftApplying || !currentCustomer) return;
  if(Date.now()<customerDraftSaveMutedUntil) return;
  if(customerChatDraftIsSubmitted(customerChat)) return;
  const key=customerOrderDraftKey();
  if(!key) return;
  try{
    const draft=collectCustomerOrderDraft();
    if(!customerOrderDraftHasContent(draft)){
      localStorage.removeItem(key);
      hideCustomerDraftBanner();
      return;
    }
    localStorage.setItem(key, JSON.stringify(draft));
  }catch(_){}
}
function scheduleCustomerOrderDraftSave(){
  if(customerDraftApplying || !currentCustomer) return;
  if(Date.now()<customerDraftSaveMutedUntil) return;
  clearTimeout(customerDraftSaveTimer);
  customerDraftSaveTimer=setTimeout(persistCustomerOrderDraft, 500);
}
function clearCustomerOrderDraft(){
  clearTimeout(customerDraftSaveTimer);
  customerDraftSaveTimer=null;
  const key=customerOrderDraftKey();
  if(key){ try{ localStorage.removeItem(key); }catch(_){} }
  clearCustomerChatState();
  customerDraftPromptLoaded=null;
  hideCustomerDraftBanner();
}
