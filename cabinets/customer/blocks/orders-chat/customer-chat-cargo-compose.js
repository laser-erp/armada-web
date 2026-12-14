/* АРМАДА customer / orders-chat — грузы в чате: сводка, перенос в форму, обработка ввода в compose. Фаза 7.4: деление customer-chat-cargo.js, перенос без изменений. */
function customerChatAggregateCargoItems(items){
  items=Array.isArray(items)?items:[];
  const texts=items.map((it,i)=>items.length>1?`${i+1}. ${it.text}`:it.text).filter(Boolean);
  let totalKg=0;
  items.forEach(it=>{
    const w=customerChatNum(it.weightValue);
    if(w) totalKg+=it.weightUnit==='kg'?w:w*1000;
  });
  let maxL=0,maxW=0,maxH=0,totalPlaces=0,totalVol=0;
  items.forEach(it=>{
    const l=customerChatNum(it.reqLengthM);
    const w=customerChatNum(it.reqWidthM);
    const h=customerChatNum(it.reqHeightM);
    if(l) maxL=Math.max(maxL,l);
    if(w) maxW=Math.max(maxW,w);
    if(h) maxH=Math.max(maxH,h);
    const p=customerChatNum(it.places);
    if(p) totalPlaces+=Math.round(p);
    const v=customerChatNum(it.volume);
    if(v) totalVol+=v;
  });
  return {
    cargoItems:items,
    cargoDescription:texts.join('; '),
    cargoWeightKg:totalKg>0?Math.round(totalKg):null,
    reqPayloadTons:totalKg>0?totalKg/1000:null,
    reqLengthM:maxL||null,
    reqWidthM:maxW||null,
    reqHeightM:maxH||null,
    cargoPlaces:totalPlaces||null,
    cargoVolumeM3:totalVol>0?Math.round(totalVol*10)/10:null,
  };
}
function customerChatApplyCargoItemsToForm(items){
  const agg=customerChatAggregateCargoItems(items);
  const cargoEl=$('cust-cargo-text');
  if(cargoEl) cargoEl.value=agg.cargoDescription||'';
  const wEl=$('cust-weight-value');
  const wUnit=$('cust-weight-unit');
  if(wEl && agg.cargoWeightKg){
    if(agg.cargoWeightKg>=1000){
      wEl.value=String(Math.round(agg.cargoWeightKg/100)/10);
      if(wUnit) wUnit.value='t';
    }else{
      wEl.value=String(agg.cargoWeightKg);
      if(wUnit) wUnit.value='kg';
    }
  }
  const dimL=$('cust-req-l'), dimW=$('cust-req-w'), dimH=$('cust-req-h');
  if(dimL) dimL.value=agg.reqLengthM?String(agg.reqLengthM):'';
  if(dimW) dimW.value=agg.reqWidthM?String(agg.reqWidthM):'';
  if(dimH) dimH.value=agg.reqHeightM?String(agg.reqHeightM):'';
  const placesEl=$('cust-cargo-places');
  if(placesEl && agg.cargoPlaces!=null && agg.cargoPlaces>0) placesEl.value=String(agg.cargoPlaces);
  const volEl=$('cust-cargo-volume');
  if(volEl && agg.cargoVolumeM3) volEl.value=String(agg.cargoVolumeM3);
  syncCustomerPayloadTons();
  syncCustomerCargoKind();
}
function customerChatCargoItemUserLabel(it){
  if(!it) return '';
  const meta=customerChatCargoItemMeta(it);
  return meta?`${it.text} · ${meta}`:it.text;
}
function customerChatSyncCargoTextFromCompose(){
  const inp=$('cust-chat-input');
  const hidden=$('cust-chat-cargo-text');
  if(inp && hidden) hidden.value=inp.value;
}
function customerChatPushCargoUserBubble(item){
  if(!item) return;
  customerChatAddUser(customerChatCargoItemUserLabel(item));
  saveCustomerChatState();
}
function customerChatTryAddCargoFromParsed(parsed){
  const draft={
    text:String(parsed.text||'').trim(),
    weightValue:String(parsed.weightValue||'').replace(',','.').trim(),
    weightUnit:parsed.weightUnit==='kg'?'kg':'t',
    reqLengthM:parsed.reqLengthM||'',
    reqWidthM:parsed.reqWidthM||'',
    reqHeightM:parsed.reqHeightM||'',
    places:parsed.places||'',
    volume:parsed.volume||'',
  };
  if(!customerChatAddCargoItemFromObject(draft)) return false;
  const items=customerChat.data.cargoItems||[];
  customerChatPushCargoUserBubble(items[items.length-1]);
  const inp=$('cust-chat-input');
  if(inp) inp.value='';
  delete customerChat.data.cargoPendingName;
  customerChatRenderAll();
  return true;
}
function customerChatHandleCargoCompose(raw){
  const err=$('cust-chat-error');
  const inp=$('cust-chat-input');
  const items=customerChat.data.cargoItems||[];
  if(!raw){
    if(items.length){
      if(err) err.textContent='';
      customerChatApplyCargoItemsToForm(items);
      saveCustomerChatState();
      customerChatAdvance('');
    }
    return;
  }
  let parsed;
  const pending=customerChat.data.cargoPendingName||'';
  if(pending){
    parsed=customerChatParseCargoInput(`${pending} ${raw}`);
    delete customerChat.data.cargoPendingName;
  }else{
    parsed=customerChatParseCargoInput(raw);
  }
  if(!parsed.text){
    if(err) err.textContent='Укажите название груза';
    return;
  }
  if(!customerChatNum(parsed.weightValue)){
    customerChat.data.cargoPendingName=parsed.text;
    if(err) err.textContent='';
    if(inp) inp.value='';
    customerChatUpdateCompose();
    return;
  }
  customerChatTryAddCargoFromParsed(parsed);
}
function customerChatCargoAdvanceLabel(items){
  items=items||[];
  if(!items.length) return '';
  if(items.length===1) return `${items[0].text} · ${customerChatCargoItemMeta(items[0])}`;
  return `${items.length} груза: ${items.map(it=>it.text).join(', ')}`;
}
function customerChatCargoSummaryVal(d){
  const items=d.cargoItems||[];
  if(!items.length) return esc(d.cargoText||'—');
  return items.map((it,i)=>`${i+1}. ${esc(it.text)} — ${esc(customerChatCargoItemMeta(it))}`).join('<br>');
}
function customerChatRefreshCargoListUi(){
  const list=$('cust-chat-cargo-list-wrap');
  const items=customerChat.data.cargoItems||[];
  if(list) list.innerHTML=customerChatCargoListHtml(items);
  const next=$('cust-chat-cargo-next');
  if(next){
    next.disabled=!items.length;
    next.textContent=items.length?`Далее → (${items.length})`:'Далее →';
  }
}
