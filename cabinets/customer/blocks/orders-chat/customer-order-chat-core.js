/* АРМАДА customer / orders-chat — ядро чата: сброс, имя, подсказки бота, прогресс, тип ТС. Фаза 7.4: деление customer-order-chat.js, перенос без изменений. */
function resetCustomerChat(){
  customerChat={messages:[], stepIndex:0, data:{cargoItems:[]}, summaryReady:false};
  clearCustomerChatState();
}
function customerChatContactPerson(){
  if(!currentCustomer) return null;
  const co=findCompanyById(currentCustomer.companyId);
  if(!co) return null;
  const phone=formatPhone(currentCustomer.phone||'');
  let matched=null;
  if(phone && (co.contacts||[]).length){
    for(const ct of co.contacts){
      const ph=typeof contactPhone==='function'?contactPhone(ct):'';
      if(ph && formatPhone(ph)===phone){
        matched=ct;
        break;
      }
    }
  }
  const usable=n=>{
    const nm=String(n||'').trim();
    return nm && !CUST_CHAT_GENERIC_NAME_RE.test(nm) && !/^контакт/i.test(nm);
  };
  if(matched && usable(matched.name)) return matched;
  const primary=typeof primaryContact==='function'?primaryContact(co):null;
  if(primary && usable(primary.name)) return primary;
  for(const ct of co.contacts||[]){
    if(usable(ct.name)) return ct;
  }
  return matched||primary||null;
}
function customerChatFirstNameFromFull(full){
  const parts=String(full||'').trim().split(/\s+/).filter(Boolean);
  if(!parts.length) return '';
  if(parts.length===1) return parts[0];
  const patronymicRe=/^(.*)(ович|евич|ич|овна|евна|ична)$/i;
  const surnameRe=/(?:ов|ев|ин|ын|ский|ская|ко|юк|чук)$/i;
  if(parts.length>=3 && patronymicRe.test(parts[2])) return parts[1];
  if(parts.length===2 && patronymicRe.test(parts[1])) return parts[0];
  if(parts.length>=2 && surnameRe.test(parts[0]) && !surnameRe.test(parts[1])) return parts[1];
  return parts[0];
}
function customerChatFirstName(){
  const person=customerChatContactPerson();
  return customerChatFirstNameFromFull(person&&person.name);
}
function customerChatUsableFirstName(){
  const name=String(customerChatFirstName()||'').trim();
  if(!name || CUST_CHAT_GENERIC_NAME_RE.test(name)) return '';
  if(/^контакт/i.test(name)) return '';
  return name;
}
function customerChatRefreshStoredBotPrompts(){
  customerChat.messages.forEach(m=>{
    if(m.role!=='bot'||!m.stepId||m.stepId==='submitted'||m.stepId==='summary') return;
    if(typeof customerChatBotPrompt==='function') m.html=customerChatBotPrompt(m.stepId);
  });
}
function customerChatNamePrefix(){
  const name=customerChatUsableFirstName();
  return name?`${esc(name)}, `:'';
}
function customerChatBotPrompt(stepId){
  const who=customerChatNamePrefix();
  if(stepId==='cargo'){
    if(who) return `${who}здравствуйте! Оформим заявку. <strong>Что перевозим?</strong> Напишите ниже, например: <strong>Паллеты, 3 т</strong>. Можно несколько грузов.`;
    return 'Здравствуйте! Оформим заявку. <strong>Что перевозим?</strong> Напишите ниже, например: <strong>Паллеты, 3 т</strong>. Можно несколько грузов.';
  }
  if(stepId==='when'){
    if(who) return `${who}<strong>когда подать машину?</strong> Нажмите «Завтра» или напишите дату внизу.`;
    return '<strong>Когда подать машину?</strong> Нажмите «Завтра» или напишите дату внизу.';
  }
  if(stepId==='load') return '<strong>Откуда забираем груз?</strong> Введите адрес внизу или выберите из недавних.';
  if(stepId==='unload') return '<strong>Куда везём?</strong> Введите адрес внизу или выберите из недавних.';
  if(stepId==='loadContact') return '<strong>Контакт на погрузке?</strong> Имя и телефон — введите внизу или выберите из недавних.';
  if(stepId==='shipper') return '<strong>Вы грузоотправитель?</strong> T1 в ЭТрН на погрузке — с КЭП. Заказчик перевозки может быть другим. Без КЭП — бумажная накладная на погрузке, не ссылка в приложении.';
  if(stepId==='unloadContact') return '<strong>Контакт на выгрузке?</strong> Введите внизу, выберите из недавних или «пропустить».';
  if(stepId==='body') return '<strong>Какой кузов?</strong> Нажмите тип ниже или напишите внизу: тент, реф…';
  if(stepId==='loadMethod'){
    if(who) return `${who}<strong>как будем грузить?</strong> Выберите подходящие варианты.`;
    return '<strong>Как будем грузить?</strong> Выберите подходящие варианты.';
  }
  if(stepId==='unloadMethod'){
    if(who) return `${who}<strong>как выгружаем?</strong>`;
    return '<strong>Как выгружаем?</strong>';
  }
  if(stepId==='summary'){
    if(who) return `${who}проверьте заявку перед отправкой:`;
    return 'Проверьте заявку перед отправкой:';
  }
  return '';
}
function customerChatAddBot(stepId){
  customerChat.messages.push({role:'bot', html:customerChatBotPrompt(stepId), stepId});
}
function customerChatAddUser(text){
  customerChat.messages.push({role:'user', text:String(text||'').trim()});
}
function customerChatStepMeta(){
  const total=CUST_CHAT_STEPS.length;
  const cur=Math.min(customerChat.stepIndex+1, total);
  const step=CUST_CHAT_STEPS[customerChat.stepIndex]||CUST_CHAT_STEPS[total-1];
  return {cur, total, title:step&&step.title||''};
}
function customerChatUpdateProgress(){
  const meta=customerChatStepMeta();
  const pct=Math.round((meta.cur/meta.total)*100);
  const fill=$('cust-chat-progress');
  const hint=$('cust-chat-step-hint');
  if(fill) fill.style.width=pct+'%';
  if(hint) hint.textContent=`Шаг ${meta.cur} из ${meta.total} · ${meta.title}`;
}
function customerChatScrollBottom(){
  const thread=$('cust-chat-thread');
  if(!thread) return;
  requestAnimationFrame(()=>{ thread.scrollTop=thread.scrollHeight; });
}
function customerChatTrayRoot(){
  return $('cust-chat-tray');
}
function customerChatFocus(el){
  if(!el||typeof el.focus!=='function') return;
  try{ el.focus({preventScroll:true}); }catch(_){ try{ el.focus(); }catch(__){} }
  customerChatScrollBottom();
}
function customerChatSetVehicleType(vtype){
  resetCustomerVehicleTypes();
  initCustomerVtypeExtraList();
  const el=document.querySelector(`#cust-vehicle-types [data-vtype="${vtype}"]`);
  if(el){
    el.checked=true;
    if(CUST_REAR_AUTO_VTYPE_IDS.has(vtype)) applyRearOnlyVehicleTypeRules();
    if(CUST_MASTER_VTYPE_IDS.includes(vtype)||vtype===CUST_ISOTHERM_VTYPE_ID) syncCustomerClosedAllCheckbox();
    if(CUST_REFR_VTYPE_IDS.includes(vtype)||vtype===CUST_ISOTHERM_VTYPE_ID) syncCustomerRefrAllCheckbox();
    if(CUST_OPEN_VTYPE_IDS.includes(vtype)) syncCustomerOpenAllCheckbox();
    syncCustomerVehicleTypeUi();
    paintCustomerLoadMethodOptions();
  }
}
