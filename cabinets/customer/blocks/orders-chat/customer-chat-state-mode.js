/* АРМАДА customer / orders-chat — сессия чата и режим форма/чат (фаза 4.1c) */
function saveCustomerChatState(){
  try{
    if(!customerChat.messages.length) return;
    sessionStorage.setItem(CUST_CHAT_STATE_KEY, JSON.stringify({
      messages:customerChat.messages, stepIndex:customerChat.stepIndex,
      data:customerChat.data, summaryReady:customerChat.summaryReady
    }));
    if(!customerChatDraftIsSubmitted(customerChat)) scheduleCustomerOrderDraftSave();
  }catch(_){}
}
function restoreCustomerChatState(){
  try{
    const raw=JSON.parse(sessionStorage.getItem(CUST_CHAT_STATE_KEY)||'null');
    if(!raw||!Array.isArray(raw.messages)||!raw.messages.length) return false;
    if(customerChatDraftIsSubmitted(raw)){
      clearCustomerChatState();
      return false;
    }
    customerChat={messages:raw.messages, stepIndex:+raw.stepIndex||0, data:customerChatMigrateData(raw.data||{}), summaryReady:!!raw.summaryReady};
    return true;
  }catch(_){ return false; }
}
function clearCustomerChatState(){
  try{ sessionStorage.removeItem(CUST_CHAT_STATE_KEY); }catch(_){}
}
function customerChatSyncFromForm(){
  if(!customerChat.messages.length&&!Object.keys(customerChat.data).length) return;
  const d=customerChat.data;
  const cargo=(($('cust-cargo-text')||{}).value||'').trim();
  if(cargo) d.cargoText=cargo;
  const wRaw=(($('cust-weight-value')||{}).value||'').replace(',','.');
  const w=+wRaw;
  if(w>0){
    d.weightValue=w;
    d.weightUnit=(($('cust-weight-unit')||{}).value||'t').trim()||'t';
  }
  const date=(($('cust-vehicle-date')||{}).value||'').trim();
  const time=(($('cust-vehicle-time')||{}).value||'').trim();
  if(date) d.date=date;
  if(time) d.time=time;
  const load=(($('cust-load')||{}).value||'').trim();
  const unload=(($('cust-unload')||{}).value||'').trim();
  if(load) d.load=load;
  if(unload) d.unload=unload;
  const types=customerSelectedVehicleTypes();
  if(types.length) d.bodyVtype=types[0];
  const chatStep=CUST_CHAT_STEPS[customerChat.stepIndex];
  const onMethodStep=chatStep&&(chatStep.id==='loadMethod'||chatStep.id==='unloadMethod');
  if(!onMethodStep){
    d.loadMethods=customerSelectedLoadMethods();
    d.unloadMethods=customerSelectedUnloadMethods();
  }
  const loadName=(($('cust-loading-contact-name')||{}).value||'').trim();
  const loadPhone=formatPhone((($('cust-loading-contact-phone')||{}).value||'').trim());
  const unloadName=(($('cust-unloading-contact-name')||{}).value||'').trim();
  const unloadPhone=formatPhone((($('cust-unloading-contact-phone')||{}).value||'').trim());
  if(loadName) d.loadingContactName=loadName;
  if(loadPhone) d.loadingContactPhone=loadPhone;
  if(unloadName) d.unloadingContactName=unloadName;
  if(unloadPhone) d.unloadingContactPhone=unloadPhone;
  const dimL=(($('cust-req-l')||{}).value||'').replace(',','.');
  const dimW=(($('cust-req-w')||{}).value||'').replace(',','.');
  const dimH=(($('cust-req-h')||{}).value||'').replace(',','.');
  if(+dimL>0) d.reqLengthM=+dimL;
  if(+dimW>0) d.reqWidthM=+dimW;
  if(+dimH>0) d.reqHeightM=+dimH;
  saveCustomerChatState();
}

function customerOrderMode(){
  try{ return localStorage.getItem(CUST_CHAT_MODE_KEY)==='chat'?'chat':'form'; }catch(_){ return 'form'; }
}
function setCustomerOrderMode(mode){
  try{ localStorage.setItem(CUST_CHAT_MODE_KEY, mode==='chat'?'chat':'form'); }catch(_){}
  syncCustomerOrderModeUi();
  scheduleCustomerOrderDraftSave();
}
function syncCustomerOrderModeUi(){
  const mode=customerOrderMode();
  const formPanel=$('cust-form-panel');
  const chatPanel=$('cust-chat-panel');
  document.querySelectorAll('.cust-order-mode-tab').forEach(btn=>{
    const on=btn.dataset.custMode===mode;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-selected', on?'true':'false');
  });
  if(formPanel) formPanel.hidden=mode==='chat';
  const checklist=$('cust-form-checklist');
  // 14.12 БАГИ №241: после отправки заявки форма очищается — чек-лист не должен показывать «не заполнено»
  const okBox=$('cust-submit-success');
  if(checklist) checklist.hidden=mode==='chat'||!!(okBox&&!okBox.hidden);
  const vtypeSearchWrap=$('cust-vtype-search-wrap');
  if(vtypeSearchWrap) vtypeSearchWrap.hidden=mode==='chat';
  const portal=$('customer-portal');
  const onNewTab=typeof custPortalTab!=='undefined'?custPortalTab==='new':true;
  if(portal) portal.classList.toggle('cust-order-chat-mode', mode==='chat'&&onNewTab);
  if(chatPanel){
    if(mode==='chat') chatPanel.removeAttribute('hidden');
    else chatPanel.hidden=true;
  }
  if(mode==='form' && customerChat.data && Object.keys(customerChat.data).length) customerChatApplyToForm();
  if(mode==='chat'){
    customerChatSyncFromForm();
    initCustomerChatWizard(false);
  }
}
