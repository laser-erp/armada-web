/* АРМАДА customer / orders-chat — ядро чата: перенос в форму, контакт, подсказки маршрута и цены, шаг вперёд. Фаза 7.4: деление customer-order-chat.js, перенос без изменений. */
function customerChatApplyToForm(){
  const d=customerChatMigrateData(customerChat.data);
  if(Array.isArray(d.cargoItems)&&d.cargoItems.length){
    customerChatApplyCargoItemsToForm(d.cargoItems);
  }else{
    const cargoEl=$('cust-cargo-text');
    if(cargoEl && d.cargoText!=null) cargoEl.value=d.cargoText;
    const wEl=$('cust-weight-value');
    const wUnit=$('cust-weight-unit');
    if(wEl && d.weightValue!=null) wEl.value=String(d.weightValue);
    if(wUnit && d.weightUnit) wUnit.value=d.weightUnit;
    syncCustomerPayloadTons();
    syncCustomerCargoKind();
    const dimL=$('cust-req-l');
    const dimW=$('cust-req-w');
    const dimH=$('cust-req-h');
    if(dimL && d.reqLengthM!=null) dimL.value=d.reqLengthM>0?String(d.reqLengthM):'';
    if(dimW && d.reqWidthM!=null) dimW.value=d.reqWidthM>0?String(d.reqWidthM):'';
    if(dimH && d.reqHeightM!=null) dimH.value=d.reqHeightM>0?String(d.reqHeightM):'';
  }
  const dateEl=$('cust-vehicle-date');
  const timeEl=$('cust-vehicle-time');
  if(dateEl && d.date) dateEl.value=d.date;
  if(timeEl && d.time) timeEl.value=d.time;
  const loadEl=$('cust-load');
  const unloadEl=$('cust-unload');
  if(loadEl && d.load) loadEl.value=d.load;
  if(unloadEl && d.unload) unloadEl.value=d.unload;
  const loadNameEl=$('cust-loading-contact-name');
  const loadPhoneEl=$('cust-loading-contact-phone');
  const unloadNameEl=$('cust-unloading-contact-name');
  const unloadPhoneEl=$('cust-unloading-contact-phone');
  if(loadNameEl && d.loadingContactName!=null) loadNameEl.value=d.loadingContactName;
  if(loadPhoneEl && d.loadingContactPhone!=null) loadPhoneEl.value=d.loadingContactPhone;
  if(unloadNameEl && d.unloadingContactName!=null) unloadNameEl.value=d.unloadingContactName;
  if(unloadPhoneEl && d.unloadingContactPhone!=null) unloadPhoneEl.value=d.unloadingContactPhone;
  const shipSameEl=$('cust-shipper-same');
  if(shipSameEl) shipSameEl.checked=d.shipperSameAsCustomer!==false;
  const shipNameEl=$('cust-shipper-name');
  const shipInnEl=$('cust-shipper-inn');
  const shipPhoneEl=$('cust-shipper-phone');
  if(shipNameEl && d.shipperName!=null) shipNameEl.value=d.shipperName;
  if(shipInnEl && d.shipperInn!=null) shipInnEl.value=d.shipperInn;
  if(shipPhoneEl && d.shipperPhone!=null) shipPhoneEl.value=d.shipperPhone;
  syncCustomerShipperFields();
  if(d.bodyVtype) customerChatSetVehicleType(d.bodyVtype);
  if(Array.isArray(d.loadMethods)||Array.isArray(d.unloadMethods)){
    clearCustomerLoadUnloadMethods();
    (d.loadMethods||[]).forEach(id=>setCustomerLoadMethod(id, true));
    (d.unloadMethods||[]).forEach(id=>setCustomerUnloadMethod(id, true));
    paintCustomerLoadMethodOptions();
  }
  updateCustomerPricePreview();
  paintCustomerFleetOptions();
}
function customerChatContactLine(name, phone){
  const n=String(name||'').trim();
  const p=formatPhone(String(phone||'').trim());
  if(n&&p) return `${n}, ${p}`;
  if(p) return p;
  if(n) return n;
  return '—';
}
function customerChatContactLineHtml(name, phone){
  const n=String(name||'').trim();
  const p=formatPhone(String(phone||'').trim());
  if(!n&&!p) return '—';
  if(typeof orderPhoneContactLineHtml==='function'){
    const html=orderPhoneContactLineHtml(n, p);
    if(html) return html;
  }
  const safe=s=>String(s||'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  return n&&p?`${safe(n)}, ${safe(p)}`:safe(p||n);
}
function customerChatParseContactInput(raw){
  const s=String(raw||'').trim();
  if(!s) return {name:'', phone:''};
  const phoneMatch=s.match(/(?:\+?\d[\d\s\-()]{8,}\d|\d{10,11})/);
  if(!phoneMatch) return {name:s, phone:''};
  const phone=formatPhone(phoneMatch[0]);
  let name=s.slice(0, phoneMatch.index).replace(/[,;:\-–—]+$/,'').trim();
  if(!name) name=s.slice(phoneMatch.index+phoneMatch[0].length).replace(/^[,;:\-–—\s]+/,'').trim();
  return {name, phone};
}
function customerChatSaveContact(stepId, name, phone){
  const n=String(name||'').trim();
  const p=formatPhone(String(phone||'').trim());
  if(stepId==='loadContact'){
    customerChat.data.loadingContactName=n;
    customerChat.data.loadingContactPhone=p;
  }else{
    customerChat.data.unloadingContactName=n;
    customerChat.data.unloadingContactPhone=p;
  }
  customerChatApplyToForm();
  saveCustomerChatState();
  scheduleCustomerOrderDraftSave();
}
async function customerChatRefreshRouteHint(){
  customerChatApplyToForm();
  await refreshCustomerRouteKm();
  updateCustomerPricePreview();
}
function customerChatPriceHint(){
  const draft=buildCustomerDraftFromForm();
  const carrier=customerCarrierForForm();
  const s=typeof suggestCustomerOrderPrice==='function'?suggestCustomerOrderPrice(draft):null;
  if(!s) return null;
  const amount=typeof customerOrderClientPriceAmount==='function'
    ?customerOrderClientPriceAmount(s)
    :(typeof customerCarrierPriceAmount==='function'?customerCarrierPriceAmount(s, carrier):Math.round(s.minimumCash));
  return amount>0?Math.round(amount):null;
}
function customerChatAdvance(userText){
  const err=$('cust-chat-error'); if(err) err.textContent='';
  delete customerChat.data.cargoPendingName;
  if(userText) customerChatAddUser(userText);
  customerChatApplyToForm();
  customerChat.stepIndex++;
  saveCustomerChatState();
  const step=CUST_CHAT_STEPS[customerChat.stepIndex];
  if(!step){
    customerChatRenderAll();
    return;
  }
  if(step.id==='summary'){
    customerChatAddBot('summary');
    customerChat.summaryReady=false;
    customerChatRenderAll();
    customerChatRefreshRouteHint().then(()=>{
      customerChat.summaryReady=true;
      saveCustomerChatState();
      if(customerChatPriceHint()){
        const p=customerChatPriceHint();
        const priceEl=$('cust-price');
        if(priceEl && priceEl.dataset.auto!=='0'){
          priceEl.value=String(p);
          priceEl.dataset.auto='1';
        }
      }
      customerChatRenderAll();
    });
    return;
  }
  customerChatAddBot(step.id);
  customerChatRenderAll();
}
