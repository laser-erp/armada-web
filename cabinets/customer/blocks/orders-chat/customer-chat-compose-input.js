/* АРМАДА customer / orders-chat — compose: показ, проверки, когда/грузоотправитель/тело, подключение ввода. Фаза 7.4: деление customer-chat-compose.js, перенос без изменений. */
function customerChatShowCompose(step){
  if(!step||customerChat.summaryReady) return false;
  if(customerChat.messages.some(m=>m.stepId==='submitted')) return false;
  if(['cargo','load','unload','loadContact','unloadContact','when','body'].includes(step.id)) return true;
  if(step.id==='shipper'&&customerChat.data.shipperAwaitingOther) return true;
  return false;
}
function customerChatComposeTextTrimmed(){
  const inp=$('cust-chat-input');
  return inp?String(inp.value||'').trim():'';
}
function customerChatCanSendNow(){
  const step=CUST_CHAT_STEPS[customerChat.stepIndex];
  if(!step || !customerChatShowCompose(step)) return false;
  return !!customerChatComposeTextTrimmed();
}
function customerChatEnterSubmitAllowed(){
  if(customerChatCanSendNow()) return true;
  const step=CUST_CHAT_STEPS[customerChat.stepIndex];
  if(step&&step.id==='cargo'){
    const items=customerChat.data.cargoItems||[];
    if(!customerChatComposeTextTrimmed()&&items.length) return true;
  }
  return false;
}
function customerChatUpdateSendButton(){
  const send=$('cust-chat-send');
  if(!send) return;
  const can=customerChatCanSendNow();
  send.disabled=!can;
  send.setAttribute('aria-disabled', can?'false':'true');
}
function customerChatParseWhenInput(raw){
  let s=String(raw||'').trim();
  if(!s) return null;
  let date='', time='09:00';
  const tm=s.match(/(\d{1,2}:\d{2})/);
  if(tm){
    time=typeof formatTimeHmInput==='function'?formatTimeHmInput(tm[1]):tm[1];
    s=s.replace(tm[0],' ').trim();
  }
  const dm=s.match(/(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4})/);
  if(!dm) return null;
  date=typeof formatRuDateInput==='function'?formatRuDateInput(dm[1]):dm[1];
  if(!date||typeof parseRuDate==='function'&&!parseRuDate(date)) return null;
  if(typeof normalizeTimeHmInput==='function') time=normalizeTimeHmInput(time)||'09:00';
  return {date, time};
}
function customerChatWhenPartsToIso(parsed){
  if(!parsed||!parsed.date) return null;
  if(typeof fromRuDateTimeParts==='function') return fromRuDateTimeParts(parsed.date, parsed.time||'09:00');
  return null;
}
function customerChatApplyWhenParts(parsed, errEl){
  if(typeof validateVehicleAtNotPast==='function'){
    const chk=validateVehicleAtNotPast(customerChatWhenPartsToIso(parsed));
    if(!chk.ok){
      if(errEl) errEl.textContent=chk.msg;
      return false;
    }
  }
  customerChat.data.date=parsed.date;
  customerChat.data.time=parsed.time||'09:00';
  delete customerChat.data.pendingWhen;
  if(errEl) errEl.textContent='';
  return true;
}
function customerChatHandleWhenCompose(raw){
  const err=$('cust-chat-error');
  const inp=$('cust-chat-input');
  if(!raw) return;
  const parsed=customerChatParseWhenInput(raw);
  if(!parsed){
    if(err) err.textContent='Дата: ДД.ММ.ГГГГ, 9:00 — или кнопка «Завтра»';
    return;
  }
  if(!customerChatApplyWhenParts(parsed, err)) return;
  if(inp) inp.value='';
  customerChatAdvance(customerChatWhenLabel());
}
function customerChatHandleShipperCompose(raw){
  const err=$('cust-chat-error');
  const inp=$('cust-chat-input');
  const parsed=customerChatParseContactInput(raw);
  const name=(parsed.name||String(raw||'').replace(/\+?\d[\d\s\-()]{8,}/g,'').trim());
  const phone=formatPhone(parsed.phone||'');
  if(!name){ if(err) err.textContent='Укажите организацию или ФИО'; return; }
  if(!phone){ if(err) err.textContent='Укажите телефон'; return; }
  if(err) err.textContent='';
  customerChat.data.shipperSameAsCustomer=false;
  customerChat.data.shipperName=name;
  customerChat.data.shipperPhone=phone;
  delete customerChat.data.shipperAwaitingOther;
  if(inp) inp.value='';
  customerChatApplyToForm();
  saveCustomerChatState();
  customerChatAdvance(customerChatContactLine(name, phone));
}
function customerChatHandleBodyCompose(raw){
  const err=$('cust-chat-error');
  const inp=$('cust-chat-input');
  if(!raw) return;
  const matches=customerChatVtypeMatches(raw);
  if(matches.length===1){
    if(inp) inp.value='';
    customerChatSelectBody(matches[0].id, typeof custVehicleTypeDisplayLabel==='function'?custVehicleTypeDisplayLabel(matches[0]):(matches[0].label||matches[0].ati), true);
    return;
  }
  if(matches.length>1){
    if(err) err.textContent='Уточните: '+matches.slice(0,3).map(m=>typeof custVehicleTypeDisplayLabel==='function'?custVehicleTypeDisplayLabel(m):(m.label||m.ati)).join(', ');
    return;
  }
  if(err) err.textContent='Тип не найден — нажмите чип или «тент», «реф»';
}
function customerChatWireComposeInput(step){
  const inp=$('cust-chat-input');
  if(!inp) return;
  if(typeof wireAddressAutocomplete==='function' && !inp.dataset.addrSuggestWired){
    wireAddressAutocomplete(inp, {
      onSelect:()=>{ if(typeof customerRouteBump==='function') customerRouteBump(); },
      onBlur:()=>{ if(typeof customerRouteBump==='function') customerRouteBump(); }
    });
  }
  if(step && step.id==='cargo' && !inp.dataset.cargoSyncWired){
    inp.dataset.cargoSyncWired='1';
  }
  const textSteps=['cargo','load','unload','loadContact','unloadContact','when','body'];
  if(step && (textSteps.includes(step.id)||(step.id==='shipper'&&customerChat.data.shipperAwaitingOther))){
    setTimeout(()=>customerChatFocus(inp), 80);
  }
}
