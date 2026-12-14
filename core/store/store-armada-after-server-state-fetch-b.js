/* Вторая половина core/store/store-armada-after-server-state-fetch.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ store-armada-after-server-state-fetch.js. */
/** Сообщение пользователю по ignoredAuthFields из PATCH /state. */
function formatIgnoredAuthFieldsUserMessage(ignored){
  if(!ignored||!ignored.length) return '';
  const labels={ phone:'телефон', loginBy:'способ входа', isSuper:'роль супер', pin:'PIN' };
  const parts=[];
  for(const row of ignored){
    const lab=labels[row.field]||row.field;
    if(row.kind==='admin') parts.push(`админ: ${lab}`);
    else if(row.kind==='driver') parts.push(`водитель: ${lab}`);
    else parts.push(lab);
  }
  const uniq=[...new Set(parts)];
  return 'Сервер не принял изменение входа ('+uniq.join(', ')+'). Данные восстановлены с сервера.';
}
function applyIgnoredAuthFieldsRollback(ignored, serverPayload, prevPlainPins){
  if(!ignored||!ignored.length||!serverPayload) return false;
  let changed=false;
  const prevPins=prevPlainPins||{};
  for(const row of ignored){
    if(row.kind==='admin'){
      const sa=(serverPayload.admins||[]).find(a=>a.id===row.id);
      const la=(state.admins||[]).find(a=>a.id===row.id);
      if(!la) continue;
      if(row.field==='phone'){
        if(sa&&sa.phone!==undefined) la.phone=sa.phone;
        else delete la.phone;
        changed=true;
      }else if(row.field==='loginBy'&&sa){
        la.loginBy=sa.loginBy||'inn';
        changed=true;
      }else if(row.field==='isSuper'&&sa){
        la.isSuper=!!sa.isSuper;
        changed=true;
      }else if(row.field==='pin'&&prevPins['admin:'+row.id]!=null){
        la.pin=prevPins['admin:'+row.id];
        changed=true;
      }
    }else if(row.kind==='driver'&&row.field==='pin'){
      const ld=(state.drivers||[]).find(d=>d.id===row.id);
      if(ld&&prevPins['driver:'+row.id]!=null){
        ld.pin=prevPins['driver:'+row.id];
        changed=true;
      }
    }
  }
  if(changed){
    persistLocalOnly();
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('ignored-auth-rollback');
  }
  return changed;
}
function pushResultFromIgnored(ignored, serverPayload, prevPlainPins){
  if(!ignored||!ignored.length) return null;
  applyIgnoredAuthFieldsRollback(ignored, serverPayload, prevPlainPins);
  return {
    ok:false,
    ignoredAuthFields:ignored,
    err:'ignored_auth_fields',
    message:formatIgnoredAuthFieldsUserMessage(ignored),
  };
}
function loadCustomerPortalSyncQueue(){
  try{
    const raw=localStorage.getItem(CUST_PORTAL_SYNC_KEY);
    const q=raw?JSON.parse(raw):[];
    return Array.isArray(q)?q:[];
  }catch(_){ return []; }
}
function saveCustomerPortalSyncQueue(q){
  try{
    localStorage.setItem(CUST_PORTAL_SYNC_KEY, JSON.stringify(q||[]));
  }catch(_){}
}
function customerPortalSyncItemForOrder(orderId){
  const oid=String(orderId||'').trim();
  if(!oid) return null;
  const order=(state.orders||[]).find(o=>o&&o.id===oid);
  if(!order) return null;
  const lead=(state.customerPortalLeads||[]).find(l=>l&&l.orderId===oid)||null;
  return { order:structuredClone(order), lead:lead?structuredClone(lead):null, orderId:oid };
}
function enqueueCustomerPortalSync(orderId){
  const item=customerPortalSyncItemForOrder(orderId);
  if(!item) return false;
  const q=loadCustomerPortalSyncQueue().filter(x=>x&&x.orderId!==item.orderId);
  q.push(item);
  saveCustomerPortalSyncQueue(q);
  return true;
}
function resolveCustomerPortalOrderId(explicitId){
  const oid=String(explicitId||'').trim();
  if(oid) return oid;
  let companyId='';
  try{
    if(typeof currentCustomer!=='undefined'&&currentCustomer) companyId=String(currentCustomer.companyId||'').trim();
  }catch(_){}
  if(!companyId) return '';
  const mine=(state.orders||[]).filter(o=>o&&String(o.customerId||'')===companyId);
  if(!mine.length) return '';
  mine.sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
  return mine[0].id||'';
}
