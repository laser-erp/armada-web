/* Функции из cabinets/customer/blocks/orders-chat/customer-chat-render.js (customerChatWireWidgets) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/customer/blocks/orders-chat/customer-chat-render.js. */
function customerChatWireWidgets(stepId){
  if(stepId==='when'){
    document.querySelectorAll('[data-chat-when]').forEach(btn=>{
      btn.onclick=()=>{
        const days=+(btn.getAttribute('data-chat-when')||1)||1;
        const parsed={date:customerChatOffsetDate(days), time:'09:00'};
        const err=$('cust-chat-error');
        if(!customerChatApplyWhenParts(parsed, err)) return;
        customerChatAdvance(customerChatWhenLabel());
      };
    });
  }
  if(stepId==='cargo'){
    const next=$('cust-chat-cargo-next');
    if(next) next.onclick=()=>{
      const items=customerChat.data.cargoItems||[];
      if(!items.length){
        const err=$('cust-chat-error');
        if(err) err.textContent='Напишите груз внизу, например: Паллеты, 3 т';
        return;
      }
      const agg=customerChatAggregateCargoItems(items);
      const wCheck=typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.validateOrderCargoWeight
        ?armadaVehiclePodbor.validateOrderCargoWeight({cargoItems:items})
        :{ok:!!(agg.cargoWeightKg>0), errors:['У каждого груза укажите вес (т или кг)']};
      if(!wCheck.ok){
        const err=$('cust-chat-error');
        if(err) err.textContent=wCheck.errors[0]||'Укажите вес груза';
        return;
      }
      const dimCheck=typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.validateOrderCargoDimsValues
        ?armadaVehiclePodbor.validateOrderCargoDimsValues(agg)
        :{ok:!!(agg.reqLengthM>0&&agg.reqWidthM>0&&agg.reqHeightM>0), errors:['У каждого груза укажите длину, ширину и высоту (м)']};
      if(!dimCheck.ok){
        const err=$('cust-chat-error');
        if(err) err.textContent=dimCheck.errors[0]||'Укажите габариты груза (м)';
        return;
      }
      const err=$('cust-chat-error');
      if(err) err.textContent='';
      customerChatApplyCargoItemsToForm(items);
      saveCustomerChatState();
      customerChatAdvance('');
    };
  }
  if(stepId==='load' || stepId==='unload'){
    const submitAddr=addr=>{
      const a=String(addr||'').trim();
      if(a.length<4){
        const err=$('cust-chat-error'); if(err) err.textContent='Укажите адрес (минимум 4 символа)';
        return;
      }
      const err=$('cust-chat-error'); if(err) err.textContent='';
      if(stepId==='load') customerChat.data.load=a;
      else customerChat.data.unload=a;
      const inp=$('cust-chat-input');
      if(inp) inp.value='';
      customerChatAdvance(a);
    };
    document.querySelectorAll('.chat-history-addr').forEach(btn=>{
      btn.onclick=()=>submitAddr(btn.getAttribute('data-chat-addr')||'');
    });
  }
  if(stepId==='loadContact' || stepId==='unloadContact'){
    const submit=(name, phone)=>{
      const n=String(name||'').trim();
      const p=formatPhone(String(phone||'').trim());
      const err=$('cust-chat-error');
      if(stepId==='loadContact' && !p){
        if(err) err.textContent='Укажите телефон контакта на погрузке';
        return;
      }
      if(stepId==='unloadContact' && !p){
        if(err) err.textContent='Укажите телефон контакта на выгрузке';
        return;
      }
      if(err) err.textContent='';
      customerChatSaveContact(stepId, n, p);
      const inp=$('cust-chat-input');
      if(inp) inp.value='';
      customerChatAdvance(customerChatContactLine(n, p));
    };
    document.querySelectorAll('.chat-history-contact').forEach(btn=>{
      btn.onclick=()=>{
        submit(btn.getAttribute('data-chat-contact-name')||'', btn.getAttribute('data-chat-contact-phone')||'');
      };
    });
    const skip=$('cust-chat-contact-skip');
    if(skip) skip.onclick=()=>{
      customerChat.data.unloadingContactName='';
      customerChat.data.unloadingContactPhone='';
      customerChatApplyToForm();
      saveCustomerChatState();
      const inp=$('cust-chat-input');
      if(inp) inp.value='';
      customerChatAdvance('Без отдельного контакта');
    };
    const same=$('cust-chat-contact-same');
    if(same) same.onclick=()=>{
      const n=customerChat.data.loadingContactName||'';
      const p=customerChat.data.loadingContactPhone||'';
      customerChatSaveContact('unloadContact', n, p);
      const inp=$('cust-chat-input');
      if(inp) inp.value='';
      customerChatAdvance(n||p?`Как на загрузке: ${customerChatContactLine(n, p)}`:'Как на загрузке');
    };
  }
  customerChatWireWidgets2(stepId); // фаза 7.4 (пачка 30): шаги shipper…summary — во второй функции
}
