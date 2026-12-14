/* АРМАДА customer / orders-chat — compose: обновление строки ввода, шаги чата, ввод текста. Фаза 7.4: деление customer-chat-compose.js, перенос без изменений. */
function customerChatUpdateCompose(){
  const compose=$('cust-chat-compose');
  const step=CUST_CHAT_STEPS[customerChat.stepIndex];
  const show=customerChatShowCompose(step);
  const inp=$('cust-chat-input');
  if(inp && step){
    if(step.id==='cargo'){
      const pending=customerChat.data.cargoPendingName||'';
      const n=(customerChat.data.cargoItems||[]).length;
      if(pending) inp.placeholder=`Вес для «${pending}»: 3 т`;
      else if(n) inp.placeholder='Ещё груз: паллеты, 3 т';
      else inp.placeholder='Паллеты, 3 т';
    }else if(step.id==='when'){
      inp.placeholder='29.08.2026, 9:00';
      if(!inp.matches(':focus')) inp.value='';
    }else if(step.id==='load'){
      inp.placeholder='Город, улица, дом…';
      if(!inp.matches(':focus')) inp.value=customerChat.data.load||'';
    }else if(step.id==='unload'){
      inp.placeholder='Город, улица, дом…';
      if(!inp.matches(':focus')) inp.value=customerChat.data.unload||'';
    }else if(step.id==='loadContact'){
      inp.placeholder='Иван +79001234567';
      if(!inp.matches(':focus')) inp.value='';
    }else if(step.id==='unloadContact'){
      inp.placeholder='Имя и телефон или «пропустить»';
      if(!inp.matches(':focus')) inp.value='';
    }else if(step.id==='body'){
      inp.placeholder='тент, реф, трал…';
      if(!inp.matches(':focus')) inp.value='';
    }else if(step.id==='shipper'&&customerChat.data.shipperAwaitingOther){
      inp.placeholder='ООО Компания +79001234567';
      if(!inp.matches(':focus')) inp.value='';
    }
  }
  if(compose) compose.classList.toggle('is-visible', !!show);
  if(show) customerChatWireComposeInput(step);
  customerChatUpdateSendButton();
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
function customerChatHandleTextInput(){
  const inp=$('cust-chat-input');
  const raw=(inp&&inp.value||'').trim();
  const step=CUST_CHAT_STEPS[customerChat.stepIndex];
  if(!step) return;
  if(step.id==='cargo'){
    customerChatHandleCargoCompose(raw);
    return;
  }
  if(step.id==='when'){
    customerChatHandleWhenCompose(raw);
    return;
  }
  if(step.id==='shipper'&&customerChat.data.shipperAwaitingOther){
    customerChatHandleShipperCompose(raw);
    return;
  }
  if(step.id==='body'){
    customerChatHandleBodyCompose(raw);
    return;
  }
  if(!raw) return;
  const err=$('cust-chat-error');
  if(step.id==='load' || step.id==='unload'){
    if(raw.length<4){
      if(err) err.textContent='Укажите адрес (минимум 4 символа)';
      return;
    }
    if(err) err.textContent='';
    if(step.id==='load') customerChat.data.load=raw;
    else customerChat.data.unload=raw;
    if(inp) inp.value='';
    customerChatAdvance(raw);
    return;
  }
  if(step.id==='loadContact' || step.id==='unloadContact'){
    if(/^пропуст/i.test(raw) && step.id==='unloadContact'){
      customerChat.data.unloadingContactName='';
      customerChat.data.unloadingContactPhone='';
      customerChatApplyToForm();
      if(inp) inp.value='';
      saveCustomerChatState();
      customerChatAdvance('Без отдельного контакта');
      return;
    }
    if(/^как на/i.test(raw) && step.id==='unloadContact'){
      const n=customerChat.data.loadingContactName||'';
      const p=customerChat.data.loadingContactPhone||'';
      customerChatSaveContact('unloadContact', n, p);
      if(inp) inp.value='';
      customerChatAdvance(n||p?`Как на загрузке: ${customerChatContactLine(n, p)}`:'Как на загрузке');
      return;
    }
    const parsed=customerChatParseContactInput(raw);
    if(step.id==='loadContact' && !parsed.phone){
      if(err) err.textContent='Укажите телефон, например: Иван +79001234567';
      return;
    }
    if(step.id==='unloadContact' && !parsed.phone && !parsed.name){
      customerChat.data.unloadingContactName='';
      customerChat.data.unloadingContactPhone='';
      customerChatApplyToForm();
      if(inp) inp.value='';
      saveCustomerChatState();
      customerChatAdvance('Без отдельного контакта');
      return;
    }
    customerChatSaveContact(step.id, parsed.name, parsed.phone);
    if(inp) inp.value='';
    customerChatAdvance(customerChatContactLine(parsed.name, parsed.phone));
    return;
  }
}
