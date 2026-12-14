/* АРМАДА owner-driver-cabinet — контрагент: форма и сохранение; списки биржи и своих заказов. Фаза 7.4: деление owner-driver-cabinet-part05.js, перенос без изменений. */
function renderOwnerDriverCounterpartyForm(companyId){
  const el=$('owner-driver-view');
  if(!el) return;
  const sid=ownerDriverSpaceId();
  let c=companyId&&typeof findCompanyById==='function'?findCompanyById(companyId):null;
  if(c&&!ownerDriverCanManageCounterparty(c)) c=null;
  if(!c){
    c={id:typeof uuid==='function'?uuid():String(Date.now()), name:'', inn:'', note:'', roles:['customer'], spaceId:sid};
  }
  const phone=(c.contacts&&c.contacts[0]&&c.contacts[0].phones&&c.contacts[0].phones[0])?c.contacts[0].phones[0].number:'';
  el.classList.add('owner-driver-narrow');
  el.innerHTML=`
    <h2 class="owner-driver-h2">${companyId?'Контрагент':'Новый контрагент'}</h2>
    <form id="owner-driver-cp-form" class="owner-driver-form">
      <label class="fld"><span>Название</span><input id="od-cp-name" value="${esc(c.name||'')}" required /></label>
      <label class="fld"><span>ИНН</span><input id="od-cp-inn" inputmode="numeric" value="${esc(c.inn||'')}" /></label>
      <label class="fld"><span>Телефон</span><input id="od-cp-phone" inputmode="tel" value="${esc(typeof formatPhone==='function'?formatPhone(phone):phone)}" /></label>
      <label class="fld"><span>Примечание</span><input id="od-cp-note" value="${esc(c.note||'')}" /></label>
      <div id="od-cp-error" class="error" aria-live="polite"></div>
      <button type="submit" class="primary">Сохранить</button>
      <button type="button" class="secondary" id="od-cp-cancel">Отмена</button>
    </form>`;
  $('od-cp-cancel').onclick=()=>ownerDriverShowView('counterparties');
  $('owner-driver-cp-form').onsubmit=e=>{
    e.preventDefault();
    ownerDriverSaveCounterparty(c.id);
  };
}

function ownerDriverSaveCounterparty(prevId){
  const err=$('od-cp-error');
  const setErr=m=>{ if(err) err.textContent=m||''; };
  const sid=ownerDriverSpaceId();
  if(!sid){ setErr('Не определён кабинет'); return; }
  const name=String(($('od-cp-name')||{}).value||'').trim();
  if(!name){ setErr('Укажите название'); return; }
  const existing=prevId&&typeof findCompanyById==='function'?findCompanyById(prevId):null;
  if(existing&&!ownerDriverCanManageCounterparty(existing)){ setErr('Нельзя менять чужую фирму'); return; }
  const phone=typeof formatPhone==='function'?formatPhone(($('od-cp-phone')||{}).value||''):'';
  const contacts=phone?[{id:typeof uuid==='function'?uuid():'1', name:'', title:'', phones:[{id:typeof uuid==='function'?uuid():'1', number:phone, label:''}], isPrimary:true}]:[];
  const saved=typeof upsertCompany==='function'?upsertCompany({
    id:prevId||undefined,
    name,
    inn:String(($('od-cp-inn')||{}).value||'').replace(/\D/g,''),
    note:String(($('od-cp-note')||{}).value||'').trim(),
    roles:['customer'],
    spaceId:sid,
    contacts
  }):null;
  if(saved&&saved.spaceId!==sid){ setErr('Сохранение отклонено: другой кабинет'); return; }
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-driver-cp');
  ownerDriverPersistDirectoryLocalOnly();
  setErr('');
  ownerDriverEditCounterpartyId=null;
  ownerDriverShowView('counterparties');
}

function ownerDriverOpenExchangeOrders(){
  if(typeof exchangeOrders!=='function') return [];
  const sid=ownerDriverSpaceId();
  return exchangeOrders().filter(o=>!ownerDriverIsMyFirmOrder(o));
}

function ownerDriverMyOrdersOnExchange(){
  return (state.orders||[]).filter(o=>{
    if(!o||!o.onExchange||o.closedAt||o.startOdometer!=null) return false;
    return ownerDriverIsMyFirmOrder(o);
  });
}

function ownerDriverPublishableOrders(){
  const sid=ownerDriverSpaceId();
  return (state.orders||[]).filter(o=>{
    if(!o||o.onExchange||o.closedAt||o.startOdometer!=null||o.cancelledAt) return false;
    if(!ownerDriverIsMyFirmOrder(o)) return false;
    if(sid&&o.spaceId&&o.spaceId!==sid) return false;
    return true;
  });
}

