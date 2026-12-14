/* АРМАДА customer / orders-chat — грузы в чате: подписи, черновик позиции, проверка, разбор и добавление. Фаза 7.4: деление customer-chat-cargo.js, перенос без изменений. */
function customerChatCargoItemWeightLabel(it){
  const w=customerChatNum(it.weightValue);
  if(!w) return '';
  return it.weightUnit==='kg'?formatCargoWeightKgRu(w):formatCargoWeightTonsRu(w);
}
function customerChatCargoItemDimsLabel(it){
  const l=customerChatNum(it.reqLengthM);
  const w=customerChatNum(it.reqWidthM);
  const h=customerChatNum(it.reqHeightM);
  if(!l&&!w&&!h) return '';
  const parts=[l,w,h].filter(Boolean).map(x=>String(x).replace('.', ','));
  return parts.join('×')+' м';
}
function customerChatCargoItemMeta(it){
  const bits=[];
  const wt=customerChatCargoItemWeightLabel(it);
  if(wt) bits.push(wt);
  const dims=customerChatCargoItemDimsLabel(it);
  if(dims) bits.push(dims);
  const places=customerChatNum(it.places);
  if(places) bits.push(places+' мест');
  const vol=customerChatNum(it.volume);
  if(vol) bits.push(customerFormatVolumeLabel(vol));
  return bits.join(' · ')||'—';
}
function customerChatCargoListHtml(items){
  if(!items||!items.length){
    return '<p class="chat-cargo-empty">Добавьте хотя бы один груз</p>';
  }
  return `<div class="chat-cargo-list">${items.map(it=>`
    <div class="chat-cargo-item" data-cargo-id="${esc(it.id)}">
      <div class="chat-cargo-item-main">
        <strong>${esc(it.text||'—')}</strong>
        <span class="chat-cargo-item-meta">${esc(customerChatCargoItemMeta(it))}</span>
      </div>
      <button type="button" class="chat-cargo-remove" data-cargo-remove="${esc(it.id)}" aria-label="Удалить">×</button>
    </div>`).join('')}</div>`;
}
function customerChatReadCargoDraft(){
  return {
    text:String(($('cust-chat-cargo-text')||{}).value||'').trim(),
    weightValue:String(($('cust-chat-cargo-weight')||{}).value||'').replace(',','.').trim(),
    weightUnit:(($('cust-chat-cargo-weight-unit')||{}).value||'t').trim()||'t',
    reqLengthM:String(($('cust-chat-cargo-dim-l')||{}).value||'').replace(',','.').trim(),
    reqWidthM:String(($('cust-chat-cargo-dim-w')||{}).value||'').replace(',','.').trim(),
    reqHeightM:String(($('cust-chat-cargo-dim-h')||{}).value||'').replace(',','.').trim(),
    places:String(($('cust-chat-cargo-places')||{}).value||'').trim(),
    volume:String(($('cust-chat-cargo-volume')||{}).value||'').replace(',','.').trim(),
  };
}
function customerChatClearCargoDraftFields(){
  ['cust-chat-cargo-text','cust-chat-cargo-weight','cust-chat-cargo-dim-l','cust-chat-cargo-dim-w','cust-chat-cargo-dim-h','cust-chat-cargo-places','cust-chat-cargo-volume'].forEach(id=>{
    const el=$(id); if(el) el.value='';
  });
  const u=$('cust-chat-cargo-weight-unit'); if(u) u.value='t';
}
function customerChatValidateCargoDraft(draft){
  const err=$('cust-chat-error');
  if(!draft.text){
    if(err) err.textContent='Укажите наименование груза';
    return false;
  }
  if(!customerChatNum(draft.weightValue)){
    if(err) err.textContent='Укажите вес, например: 3 т';
    return false;
  }
  const dimCheck=typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.validateOrderCargoDimsValues
    ?armadaVehiclePodbor.validateOrderCargoDimsValues(draft)
    :{ok:!!(customerChatNum(draft.reqLengthM)&&customerChatNum(draft.reqWidthM)&&customerChatNum(draft.reqHeightM)), errors:['Укажите габариты груза Д×Ш×В (м)']};
  if(!dimCheck.ok){
    if(err) err.textContent=dimCheck.errors[0]||'Укажите габариты груза (м)';
    return false;
  }
  if(err) err.textContent='';
  return true;
}
function customerChatParseCargoInput(raw){
  let s=String(raw||'').trim();
  const out={
    text:'', weightValue:'', weightUnit:'t',
    reqLengthM:'', reqWidthM:'', reqHeightM:'',
    places:'', volume:''
  };
  if(!s) return out;
  // 14.12 БАГИ №230: захватываем и единицу «м» после габаритов, иначе в тексте оставалось «, , м»
  const dimM=s.match(/(\d+[.,]?\d*)\s*[x×Xх*]\s*(\d+[.,]?\d*)\s*[x×Xх*]\s*(\d+[.,]?\d*)(?:\s*(?:м|m)(?![а-яёa-z]))?/i);
  if(dimM){
    out.reqLengthM=dimM[1].replace(',','.');
    out.reqWidthM=dimM[2].replace(',','.');
    out.reqHeightM=dimM[3].replace(',','.');
    s=s.replace(dimM[0],' ').trim();
  }
  const wKg=s.match(/(\d+[.,]?\d*)\s*(?:кг|kg)(?![а-яёa-z])/i); // 14.12 №230: \b не работает после кириллицы
  if(wKg){
    out.weightValue=wKg[1].replace(',','.');
    out.weightUnit='kg';
    s=s.replace(wKg[0],' ').trim();
  }else{
    const wT=s.match(/(\d+[.,]?\d*)\s*(?:тонн(?:ы|а)?|т(?=\s|$|,|\.))/i);
    if(wT){
      out.weightValue=wT[1].replace(',','.');
      out.weightUnit='t';
      s=s.replace(wT[0],' ').trim();
    }
  }
  const pl=s.match(/(\d+)\s*(?:мест(?:а|о)?|шт(?:\.|ук)?)(?![а-яёa-z])/i);
  if(pl){
    out.places=pl[1];
    s=s.replace(pl[0],' ').trim();
  }
  const vol=s.match(/(\d+[.,]?\d*)\s*(?:м³|м3|m3|куб\.?\s*м)/i);
  if(vol){
    out.volume=vol[1].replace(',','.');
    s=s.replace(vol[0],' ').trim();
  }
  // 14.12 БАГИ №230: пустые куски после вырезания габаритов/веса не тащим в название («Стройматериалы, , м» → «Стройматериалы»)
  out.text=s.split(/[,;]+/).map(x=>x.replace(/\s+/g,' ').trim()).filter(x=>x&&!/^(м|m|кг|kg|т|t|тонн[аы]?)$/i.test(x)).join(', ');
  return out;
}
function customerChatAddCargoItemFromObject(draft){
  if(!customerChatValidateCargoDraft(draft)) return false;
  if(!Array.isArray(customerChat.data.cargoItems)) customerChat.data.cargoItems=[];
  customerChat.data.cargoItems.push(customerChatNormalizeCargoItem(draft));
  customerChatApplyCargoItemsToForm(customerChat.data.cargoItems);
  saveCustomerChatState();
  scheduleCustomerOrderDraftSave();
  return true;
}
function customerChatNormalizeCargoItem(draft){
  return {
    id:typeof uuid==='function'?uuid():'c'+Date.now(),
    text:draft.text,
    weightValue:customerChatNum(draft.weightValue),
    weightUnit:draft.weightUnit==='kg'?'kg':'t',
    reqLengthM:customerChatNum(draft.reqLengthM),
    reqWidthM:customerChatNum(draft.reqWidthM),
    reqHeightM:customerChatNum(draft.reqHeightM),
    places:customerChatNum(draft.places)?Math.round(customerChatNum(draft.places)):null,
    volume:customerChatNum(draft.volume),
  };
}
function customerChatAddCargoItemFromDraft(){
  const draft=customerChatReadCargoDraft();
  if(!customerChatValidateCargoDraft(draft)) return false;
  if(!Array.isArray(customerChat.data.cargoItems)) customerChat.data.cargoItems=[];
  customerChat.data.cargoItems.push(customerChatNormalizeCargoItem(draft));
  customerChatClearCargoDraftFields();
  customerChatApplyCargoItemsToForm(customerChat.data.cargoItems);
  saveCustomerChatState();
  scheduleCustomerOrderDraftSave();
  return true;
}
