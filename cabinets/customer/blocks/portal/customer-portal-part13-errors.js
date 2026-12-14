/* АРМАДА customer-portal — проверки формы заказа: ошибки отправки, вес, габариты, телефоны. Фаза 7.4: деление customer-portal-part13.js, перенос без изменений. */
function customerPortalCarrierBillingGuardMessage(_guardResult){
  return CUSTOMER_PORTAL_CARRIER_UNAVAILABLE_MSG;
}
function showCustomerSubmitError(msg, opts){
  const raw=String(msg||'').trim();
  let text=raw?(typeof armadaUserFacingError==='function'?armadaUserFacingError(raw):raw):'';
  if(text&&typeof armadaLocalizeChatVisibleText==='function') text=armadaLocalizeChatVisibleText(text);
  const formErr=$('cust-form-error');
  const chatErr=$('cust-chat-error');
  const retryBtn=opts&&opts.retry&&text
    ?`<p style="margin-top:10px"><button type="button" class="primary" id="cust-submit-retry">Повторить</button></p>`
    :'';
  if(formErr){
    if(text) formErr.innerHTML=`${esc(text)}${retryBtn}`;
    else formErr.textContent='';
    const rb=$('cust-submit-retry');
    if(rb) rb.onclick=()=>submitCustomerOrder();
  }
  if(chatErr&&customerOrderMode()==='chat'){
    if(text) chatErr.innerHTML=`${esc(text)}${retryBtn}`;
    else chatErr.textContent='';
    const rb=$('cust-chat-error')&&$('cust-chat-error').querySelector('#cust-submit-retry');
    if(rb) rb.onclick=()=>submitCustomerOrder();
  }
}
function customerChatSetError(msg){
  const err=$('cust-chat-error');
  if(!err) return;
  const raw=String(msg||'').trim();
  let text=raw?(typeof armadaUserFacingError==='function'?armadaUserFacingError(raw):raw):'';
  if(text&&typeof armadaLocalizeChatVisibleText==='function') text=armadaLocalizeChatVisibleText(text);
  err.textContent=text;
}
/** Высота пола кузова по типу ТС (как на order.html: order-public.js DECK_HEIGHT). */
function customerDeckHeightM(bodyTypeId){
  const map={shalanda:1.15,manipulator:0.55,tent:1.15,dump:1.2,tral:0.85,board:0.9};
  const id=String(bodyTypeId||'').trim();
  return map[id]>0?map[id]:1;
}
function customerOrderHeightOversizeHint(){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  const h=numOrNull((($('cust-req-h')||{}).value));
  if(!(h>0)) return '';
  // 14.12 БАГИ №226: как на order.html — высота груза + пол кузова против 3,95 м (ПП РФ №2200),
  // а не только «груз > 4 м». Иначе тент + 3 м не давал предупреждения.
  const body=typeof customerSelectedBodyType==='function'?customerSelectedBodyType():'';
  const sum=Math.round((customerDeckHeightM(body)+h)*100)/100;
  if(sum>3.95) return (bh&&bh.CUSTOMER_OVERSIZE_HEIGHT_HINT)||'Негабарит по высоте — нужен спецпропуск, логист свяжется';
  return '';
}
/** 14.12 БАГИ №226: показать предупреждение о негабарите по высоте прямо в форме /z. */
function paintCustomerHeightOversizeWarn(){
  const el=$('cust-req-h-warn');
  if(!el) return;
  const text=customerOrderHeightOversizeHint();
  el.hidden=!text;
  el.textContent=text||'';
}
function customerWeightValidationError(){
  const pod=typeof armadaVehiclePodbor!=='undefined'?armadaVehiclePodbor:null;
  const items=customerChat.data&&customerChat.data.cargoItems;
  if(pod&&pod.validateOrderCargoWeight&&customerOrderMode()==='chat'&&items&&items.length){
    const r=pod.validateOrderCargoWeight({cargoItems:items});
    return r.ok?'':(r.errors[0]||'Укажите вес груза');
  }
  const raw=String(($('cust-weight-value')||{}).value||'').trim();
  const unit=(($('cust-weight-unit')||{}).value||'t').trim();
  if(pod&&pod.validateOrderCargoWeight){
    const r=pod.validateOrderCargoWeight({weightValue:raw, weightUnit:unit});
    return r.ok?'':(r.errors[0]||'Укажите вес груза');
  }
  if(!raw) return 'Укажите вес груза';
  if(/[^\d,.\s-]/.test(raw)) return 'Вес груза: укажите число, не буквы';
  const n=+raw.replace(',','.');
  if(Number.isNaN(n)||!(n>0)) return 'Укажите вес груза (больше 0)';
  return '';
}
function customerDimFieldError(id, label){
  const raw=String(($(id)||{}).value||'').trim();
  if(!raw) return '';
  if(/[^\d,.\s]/.test(raw)) return `${label}: укажите число в метрах`;
  const n=+raw.replace(',','.');
  if(Number.isNaN(n)||!(n>0)) return `${label}: укажите число больше 0`;
  return '';
}
function customerOrderCargoDimsErrors(){
  const dims={
    reqLengthM:($('cust-req-l')||{}).value,
    reqWidthM:($('cust-req-w')||{}).value,
    reqHeightM:($('cust-req-h')||{}).value
  };
  if(typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.validateOrderCargoDimsValues){
    return armadaVehiclePodbor.validateOrderCargoDimsValues(dims).errors;
  }
  const errors=[];
  if(customerDimFieldError('cust-req-l','Длина')) errors.push(customerDimFieldError('cust-req-l','Длина'));
  else if(!String(dims.reqLengthM||'').trim()) errors.push('Укажите длину груза (м)');
  if(customerDimFieldError('cust-req-w','Ширина')) errors.push(customerDimFieldError('cust-req-w','Ширина'));
  else if(!String(dims.reqWidthM||'').trim()) errors.push('Укажите ширину груза (м)');
  if(customerDimFieldError('cust-req-h','Высота')) errors.push(customerDimFieldError('cust-req-h','Высота'));
  else if(!String(dims.reqHeightM||'').trim()) errors.push('Укажите высоту груза (м)');
  return errors;
}
function customerRouteContactPhoneError(id, label){
  const ph=formatPhone((($(id)||{}).value||'').trim());
  if(!ph) return `Укажите ${label}`;
  return '';
}
function syncCustomerUnloadPhoneFromLoad(){
  const same=$('cust-unload-phone-same');
  const loadEl=$('cust-loading-contact-phone');
  const unloadEl=$('cust-unloading-contact-phone');
  if(!unloadEl) return;
  const on=!!(same&&same.checked);
  if(on){
    if(loadEl) unloadEl.value=loadEl.value;
    unloadEl.readOnly=true;
    if(unloadEl.setAttribute) unloadEl.setAttribute('aria-readonly','true');
  }else{
    unloadEl.readOnly=false;
    if(unloadEl.removeAttribute) unloadEl.removeAttribute('aria-readonly');
  }
}
