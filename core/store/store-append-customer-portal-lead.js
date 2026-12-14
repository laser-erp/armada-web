/* Хранилище (store.js): appendCustomerPortalLead, markCustomerPortalLeadDone, pendingCustomerPortalLeads … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
async function appendCustomerPortalLead(raw, opts){
  opts=opts||{};
  const rollbackOnFail=!!opts.rollbackOnPersistFail;
  const rollbackJson=rollbackOnFail?JSON.stringify(snapshot()):null;
  const revert=()=>{ if(rollbackJson) revertArmadaLocalSnapshot(rollbackJson); };
  migrateCustomerPortalLeads();
  const rec=normalizeCustomerPortalLead(raw);
  if(!rec) return {ok:false, error:'Заполните компанию и телефон'};
  const dup=(state.customerPortalLeads||[]).find(l=>
    l.status==='pending' && l.phone===rec.phone && l.company.toLowerCase()===rec.company.toLowerCase()
  );
  if(dup) return {ok:true, id:dup.id, duplicate:true, orderId:dup.orderId||null};
  state.customerPortalLeads.unshift(rec);
  let order=null;
  if(rec.kind==='transport'){
    order=attachArmadaTransportLead(rec);
    if(order){
      bumpDataEpoch('armada-sx-order');
      rec.status='done';
      rec.doneAt=new Date().toISOString();
    }
  }
  bumpDataEpoch('customer-portal-lead');
  persistLocalOnly();
  if(rec.kind==='transport'&&!rec.orderId){
    revert();
    return {ok:false, error:'Не удалось создать заказ — проверьте связь с сервером и справочник ООО «Армада»'};
  }
  let pushRes=null;
  try{
    if(rec.kind==='transport'&&typeof portalPersistCustomerOrder==='function'){
      pushRes=await portalPersistCustomerOrder(rec.orderId||null);
      if(pushRes&&pushRes.ok===false){
        revert();
        throw new Error(pushRes.offline?'Нет связи с сервером — заявка не сохранена':'Не удалось сохранить на сервер');
      }
    }else if((rec.kind==='pilot'||rec.kind==='portal')&&typeof persistPublicCustomerLeadImmediate==='function'){
      pushRes=await persistPublicCustomerLeadImmediate(rec);
      if(pushRes&&pushRes.ok===false){
        revert();
        throw new Error(pushRes.offline?'Нет связи с сервером — заявка не сохранена':(pushRes.error||'Не удалось сохранить на сервер'));
      }
    }else{
      await persist();
    }
    return {
      ok:true,
      id:rec.id,
      orderId:rec.orderId||null,
      // 14.12 БАГИ №220: номер и код отслеживания — от сервера (на order.html локальный счётчик даёт «1»)
      orderNumber:(pushRes&&pushRes.orderNumber)||(order&&order.sequentialNumber)||null,
      guestTrackCode:(pushRes&&pushRes.guestTrackCode)||(order&&order.guestTrackCode)||null,
      customerId:rec.customerId||null
    };
  }catch(err){
    revert();
    console.warn('customer portal lead persist', err);
    const msg=(err&&err.message)||'';
    const offline=/Нет связи|offline|Failed to fetch|NetworkError|ERR_/i.test(msg)||(typeof navigator!=='undefined'&&navigator.onLine===false);
    const userMsg=offline?'Нет связи с сервером — заявка не сохранена':msg;
    const error=(typeof armadaUserFacingError==='function'?armadaUserFacingError(userMsg):userMsg)||'Не удалось сохранить на сервер';
    return {
      ok:false,
      error,
      id:rec.id,
      orderId:null
    };
  }
}
function markCustomerPortalLeadDone(leadId){
  migrateCustomerPortalLeads();
  const lead=(state.customerPortalLeads||[]).find(l=>l.id===leadId);
  if(!lead) return false;
  lead.status='done';
  lead.doneAt=new Date().toISOString();
  bumpDataEpoch('customer-lead-done');
  persist();
  return true;
}
function pendingCustomerPortalLeads(){
  migrateCustomerPortalLeads();
  return (state.customerPortalLeads||[]).filter(l=>l.status==='pending');
}
function pendingTransportOrders(){
  return pendingCustomerPortalLeads().filter(l=>l.kind==='transport');
}
function pendingPortalAccessLeads(){
  return pendingCustomerPortalLeads().filter(l=>l.kind==='portal');
}
function pendingPilotLeads(){
  return pendingCustomerPortalLeads().filter(l=>l.kind==='pilot');
}
function pilotRoleNorm(role){
  const r=String(role||'').trim().toLowerCase();
  if(r==='carrier'||r==='перевозчик') return 'carrier';
  if(r==='logist'||r==='логист') return 'logist';
  return r||'';
}
/** Заявки на подключение: перевозчик (pilot). */
function pendingCarrierConnectLeads(){
  return pendingCustomerPortalLeads().filter(l=>l.kind==='pilot'&&l.pilotProject!==true&&pilotRoleNorm(l.pilotRole)==='carrier');
}
/** Заявки на подключение: логист / кабинет (pilot). */
function pendingLogistConnectLeads(){
  return pendingCustomerPortalLeads().filter(l=>l.kind==='pilot'&&l.pilotProject!==true&&pilotRoleNorm(l.pilotRole)==='logist');
}
/** Саморегистрация логиста / ТК (кабинет уже создан, супер может заблокировать). */
function pendingSelfSignupLeads(){
  return pendingCustomerPortalLeads().filter(l=>l.kind==='self_signup'&&l.status!=='done');
}
function blockSelfSignupLead(leadId){
  migrateCustomerPortalLeads();
  const lead=(state.customerPortalLeads||[]).find(l=>l&&l.id===leadId&&l.kind==='self_signup');
  if(!lead||lead.status==='blocked') return false;
  const sid=lead.spaceId;
  if(sid){
    const sp=findSpaceById(sid);
    if(sp) sp.blocked=true;
    if(typeof getBillingForSpace==='function'){
      const b=getBillingForSpace(sid);
      if(b){ b.status='suspended'; }
    }
  }
  lead.status='blocked';
  lead.blockedAt=new Date().toISOString();
  bumpDataEpoch('self-signup-block');
  persist();
  return true;
}
function markSelfSignupLeadDone(leadId){
  migrateCustomerPortalLeads();
  const lead=(state.customerPortalLeads||[]).find(l=>l&&l.id===leadId&&l.kind==='self_signup');
  if(!lead) return false;
  lead.status='done';
  lead.doneAt=new Date().toISOString();
  bumpDataEpoch('self-signup-done');
  persist();
  return true;
}
function pendingPilotProjectLeads(){
  return pendingCustomerPortalLeads().filter(l=>l.kind==='pilot'&&l.pilotProject===true);
}
function pendingConnectLeadsCount(){
  return pendingPortalAccessLeads().length+pendingCarrierConnectLeads().length+pendingLogistConnectLeads().length+pendingPilotProjectLeads().length+pendingSelfSignupLeads().length;
}
