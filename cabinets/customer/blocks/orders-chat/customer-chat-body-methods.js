/* АРМАДА customer / orders-chat — кузов и способы погрузки (фаза 4.1c) */
function customerChatBodyLabel(vtype){
  const hit=CUST_CHAT_BODY_CHIPS.find(c=>c.vtype===vtype);
  if(hit) return hit.label;
  const meta=typeof custVehicleTypeMeta==='function'?custVehicleTypeMeta(vtype):null;
  if(meta) return typeof custVehicleTypeDisplayLabel==='function'?custVehicleTypeDisplayLabel(meta):(meta.label||meta.ati||vtype);
  return typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(vtype):vtype;
}
function customerChatFilterVtypeSuggest(raw){
  const list=$('cust-chat-vtype-suggest');
  if(!list) return [];
  const matches=customerChatVtypeMatches(raw);
  list.innerHTML='';
  if(!matches.length){
    list.hidden=true;
    return matches;
  }
  matches.forEach((t,i)=>{
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='addr-suggest-item chat-vtype-suggest-item';
    btn.setAttribute('role','option');
    btn.dataset.vtype=t.id;
    btn.dataset.idx=String(i);
    btn.textContent=typeof custVehicleTypeDisplayLabel==='function'?custVehicleTypeDisplayLabel(t):(t.label||t.ati||t.id);
    const pickLabel=typeof custVehicleTypeDisplayLabel==='function'?custVehicleTypeDisplayLabel(t):(t.label||t.ati||t.id);
    const pick=()=>customerChatSelectBody(t.id, pickLabel, false);
    btn.onmousedown=e=>{ e.preventDefault(); pick(); };
    btn.onpointerdown=e=>{ e.preventDefault(); pick(); };
    list.appendChild(btn);
  });
  list.hidden=false;
  customerChatPaintVtypeSuggest(customerChat.data.bodyVtype);
  return matches;
}
function customerChatLoadMethodOptions(vtype){
  const ids=typeof custLoadMethodsForBodyType==='function'?custLoadMethodsForBodyType(vtype):[];
  return ids.map(id=>{
    const hit=typeof CUST_LOAD_METHODS!=='undefined'?CUST_LOAD_METHODS.find(x=>x.id===id):null;
    return {id, label:hit?hit.label:(typeof custLoadMethodLabel==='function'?custLoadMethodLabel(id):id)};
  });
}
function customerChatUnloadMethodOptions(vtype){
  const ids=typeof custUnloadMethodsForBodyType==='function'?custUnloadMethodsForBodyType(vtype):[];
  return ids.map(id=>{
    const hit=typeof CUST_LOAD_METHODS!=='undefined'?CUST_LOAD_METHODS.find(x=>x.id===id):null;
    return {id, label:hit?hit.label:(typeof custUnloadMethodLabel==='function'?custUnloadMethodLabel(id):id)};
  });
}
function customerChatMethodsLabel(ids){
  return customerLoadMethodsLabel(ids);
}
function customerChatSelectLoadMethods(ids, label){
  customerChat.data.loadMethods=(ids||[]).slice();
  customerChatApplyToForm();
  saveCustomerChatState();
  scheduleCustomerOrderDraftSave();
  customerChatAdvance(label||customerChatMethodsLabel(ids));
}
function customerChatSelectUnloadMethods(ids, label){
  customerChat.data.unloadMethods=(ids||[]).slice();
  customerChatApplyToForm();
  saveCustomerChatState();
  scheduleCustomerOrderDraftSave();
  customerChatAdvance(label||customerChatMethodsLabel(ids));
}
function customerChatConfirmMethods(stepId, ids, label){
  if(stepId==='loadMethod') customerChatSelectLoadMethods(ids, label);
  else customerChatSelectUnloadMethods(ids, label);
}
function customerChatPaintMethodChips(thread, attr, selected){
  if(!thread) return;
  thread.querySelectorAll(`[${attr}]`).forEach(btn=>{
    const id=btn.getAttribute(attr);
    const on=selected.has(id);
    btn.classList.toggle('is-selected', on);
    btn.classList.toggle('primary', on && btn.classList.contains('chat-chip'));
    btn.classList.toggle('muted', !on && btn.classList.contains('chat-chip'));
    const check=btn.querySelector('.chat-method-check');
    if(check) check.textContent=on?'✓':'';
  });
}
function customerChatPaintSingleChip(root, attr, selectedId){
  if(!root) return;
  root.querySelectorAll(`[${attr}]`).forEach(btn=>{
    const on=btn.getAttribute(attr)===selectedId;
    btn.classList.toggle('is-selected', on);
    btn.classList.toggle('muted', !on);
    btn.classList.toggle('primary', false);
  });
}
function customerChatPaintBodyChips(selectedVtype){
  const root=$('cust-chat-body-chips');
  if(!root) return;
  root.querySelectorAll('[data-chat-body]').forEach(btn=>{
    const chip=CUST_CHAT_BODY_CHIPS.find(c=>c.id===btn.getAttribute('data-chat-body'));
    const on=!!(chip&&chip.vtype&&chip.vtype===selectedVtype);
    btn.classList.toggle('is-selected', on);
    btn.classList.toggle('muted', !on);
  });
}
function customerChatPaintVtypeSuggest(selectedVtype){
  const list=$('cust-chat-vtype-suggest');
  if(!list) return;
  list.querySelectorAll('.chat-vtype-suggest-item').forEach(btn=>{
    btn.classList.toggle('is-selected', btn.dataset.vtype===selectedVtype);
  });
}
function customerChatUpdateMethodNextBtn(ok, count){
  if(!ok) return;
  ok.disabled=count<1;
  ok.textContent=count>0?`Далее → (${count})`:'Далее →';
}
function customerChatSelectBody(vtype, label, advance){
  if(!vtype) return;
  customerChat.data.bodyVtype=vtype;
  customerChat.data.pendingBodyLabel=label||customerChatBodyLabel(vtype);
  customerChat.data.loadMethods=[];
  customerChat.data.unloadMethods=[];
  customerChatApplyToForm();
  saveCustomerChatState();
  scheduleCustomerOrderDraftSave();
  customerChatPaintBodyChips(vtype);
  customerChatPaintVtypeSuggest(vtype);
  const search=$('cust-chat-vtype-search');
  if(search) search.value=label||customerChatBodyLabel(vtype);
  const err=$('cust-chat-error');
  if(err) err.textContent='';
  const ok=$('cust-chat-body-ok');
  if(ok) ok.disabled=false;
  if(advance!==false){
    customerChatAdvance(label||customerChatBodyLabel(vtype));
  }
}
function customerChatOpenFormTransport(){
  saveCustomerChatState();
  setCustomerOrderMode('form');
  customerChatApplyToForm();
  const block=document.querySelector('.cust-form-block[data-cust-step="transport"]');
  if(block) block.scrollIntoView({behavior:'smooth', block:'start'});
}
