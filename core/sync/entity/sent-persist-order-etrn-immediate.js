/* Функции из core/sync/sync-entity.js (persistOrderEtrnImmediate, persistShipperEtrnT1Immediate, persistPublicCustomerLeadImmediate, persistPublicTransportOrderImmediate …) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-entity.js. */

async function persistOrderEtrnImmediate(orderOrId){
  persistLocalOnly();
  const oid=orderOrId&&typeof orderOrId==='object'?orderOrId.id:orderOrId;
  const order=oid?(state.orders||[]).find(o=>o&&o.id===oid):null;
  if(!oid||!order) return { ok:false, err:'no_order' };
  if(navigator.onLine===false){
    syncStatus='local';
    if(typeof updateSyncHint==='function') updateSyncHint();
    return { ok:false, offline:true };
  }
  if(typeof currentAdmin!=='undefined'&&currentAdmin&&typeof persistAdminOrderImmediate==='function'){
    return persistAdminOrderImmediate(oid, { isNew:false });
  }
  if(typeof currentCustomer!=='undefined'&&currentCustomer&&typeof persistCustomerPortalOrderImmediate==='function'){
    return persistCustomerPortalOrderImmediate(oid);
  }
  if(typeof DRIVER!=='undefined'&&DRIVER&&typeof persistOrderAssignmentImmediate==='function'){
    return persistOrderAssignmentImmediate(oid);
  }
  return { ok:true, localOnly:true };
}

async function persistShipperEtrnT1Immediate(orderId, token){
  if(navigator.onLine===false) return { ok:false, offline:true };
  const oid=String(orderId||'').trim();
  const tok=String(token||'').trim();
  if(!oid||!tok) return { ok:false, err:'bad_args' };
  if(!API_BASE) return { ok:false, err:'no_api' };
  let lastErr=null;
  for(let attempt=0; attempt<3; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 800*attempt));
    try{
      const res=await fetchArmadaApi('/etrn/shipper-t1', {
        method:'POST',
        headers:{ Accept:'application/json', 'Content-Type':'application/json' },
        body:JSON.stringify({
          orderId:oid,
          token:tok,
          dataEpoch:Number(state.dataEpoch)||0,
        }),
      }, PATCH_TIMEOUT_MS, true);
      const data=await res.json().catch(()=>({}));
      if(!res.ok) throw new Error(data.error||`shipper_t1 ${res.status}`);
      if(data.dataEpoch!=null){
        const epoch=Number(data.dataEpoch)||0;
        if(epoch>(Number(state.dataEpoch)||0)) state.dataEpoch=epoch;
      }
      if(data.payload&&typeof applyPayload==='function'){
        applyPayload(data.payload, { remoteSeq:true, remoteWinsAuth:true });
        persistLocalOnly();
      }
      touchSyncServerOk();
      return { ok:true, data };
    }catch(err){
      lastErr=err;
      console.warn('shipper T1 push attempt', attempt+1, err);
    }
  }
  return { ok:false, err:lastErr };
}

async function persistPublicCustomerLeadImmediate(lead){
  if(typeof navigator!=='undefined'&&navigator.onLine===false){
    return { ok:false, offline:true };
  }
  if(typeof API_BASE!=='string'||!API_BASE){
    return { ok:false, err:'no_api' };
  }
  let honeypot='';
  try{
    const el=typeof document!=='undefined'?document.getElementById('order-honeypot'):null;
    honeypot=el&&el.value?String(el.value).trim():'';
  }catch(_){}
  let lastErr=null;
  for(let attempt=0; attempt<3; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 800*attempt));
    try{
      const res=await fetchWithTimeout(`${API_BASE}/public/leads`, {
        method:'POST',
        headers:{ 'Content-Type':'application/json', Accept:'application/json' },
        body:JSON.stringify({ lead, honeypot }),
      }, PATCH_TIMEOUT_MS);
      const data=await res.json().catch(()=>({}));
      if(res.status===429) throw new Error('rate_limited');
      if(!res.ok||!data.ok) throw new Error(data.error||data.message||`public_lead_${res.status}`);
      touchSyncServerOk();
      return { ok:true, id:data.id, duplicate:!!data.duplicate };
    }catch(err){
      lastErr=err;
      console.warn('public lead push attempt', attempt+1, err);
    }
  }
  return { ok:false, offline:false, error:(lastErr&&lastErr.message)||'public_lead_failed' };
}

async function persistPublicTransportOrderImmediate(orderId){
  persistLocalOnly();
  if(typeof navigator!=='undefined'&&navigator.onLine===false){
    return { ok:false, offline:true };
  }
  const item=customerPortalSyncItemForOrder(orderId);
  if(!item||!item.order) return { ok:false, err:'no_order' };
  let honeypot='';
  try{
    const el=typeof document!=='undefined'?document.getElementById('order-honeypot'):null;
    honeypot=el&&el.value?String(el.value).trim():'';
  }catch(_){}
  if(honeypot){
    return { ok:false, err:'spam_rejected' };
  }
  let lastErr=null;
  for(let attempt=0; attempt<3; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 800*attempt));
    try{
      const res=await fetchArmadaApi('/public/transport-orders', {
        method:'POST',
        headers:{ 'Content-Type':'application/json', Accept:'application/json' },
        body:JSON.stringify({
          order:item.order,
          customerPortalLead:item.lead,
          honeypot,
        }),
      }, PATCH_TIMEOUT_MS, true);
      const data=await res.json().catch(()=>({}));
      if(res.status===429) throw new Error('rate_limited');
      if(!res.ok) throw new Error(data.error||data.message||`public_order_${res.status}`);
      if(data.guestTrackCode&&item.order) item.order.guestTrackCode=data.guestTrackCode;
      if(data.orderNumber!=null&&item.order) item.order.sequentialNumber=data.orderNumber;
      if(data.payload&&typeof applyPayload==='function'){
        applyPayload(data.payload, { remoteSeq:true, remoteWinsAuth:true });
        persistLocalOnly();
      }else if(data.dataEpoch!=null){
        const epoch=Number(data.dataEpoch)||0;
        if(epoch>(Number(state.dataEpoch)||0)) state.dataEpoch=epoch;
      }
      touchSyncServerOk();
      applySyncPushSuccess();
      return {
        ok:true,
        orderId:data.orderId||item.order.id,
        orderNumber:data.orderNumber||item.order.sequentialNumber||null,
        guestTrackCode:data.guestTrackCode||item.order.guestTrackCode||null,
      };
    }catch(err){
      lastErr=err;
      console.warn('public transport order push attempt', attempt+1, err);
    }
  }
  applySyncPushFailure(lastErr, 'public transport order push');
  return { ok:false, offline:false, err:lastErr };
}

async function persistCustomerPortalOrderImmediate(orderId){
  if(typeof window!=='undefined'&&window.ARMADA_PUBLIC_ORDER_STANDALONE){
    return persistPublicTransportOrderImmediate(orderId);
  }
  persistLocalOnly();
  if(navigator.onLine===false){
    const oid=resolveCustomerPortalOrderId(orderId);
    if(oid) enqueueCustomerPortalSync(oid);
    syncStatus='local';
    if(typeof updateSyncHint==='function') updateSyncHint();
    return { ok:false, offline:true };
  }
  const oid=resolveCustomerPortalOrderId(orderId);
  if(!oid) return { ok:false, err:'no_order' };
  enqueueCustomerPortalSync(oid);
  syncStatus='syncing';
  if(typeof updateSyncHint==='function') updateSyncHint();
  let lastErr=null;
  for(let attempt=0; attempt<3; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 800*attempt));
    try{
      const r=await flushCustomerPortalSyncQueue();
      if(!r||!r.ok){
        lastErr=new Error(r&&r.err||'customer_portal_sync');
        console.warn('customer order push attempt', attempt+1, lastErr);
        continue;
      }
      applySyncPushSuccess();
      return { ok:true, flushed:r.flushed };
    }catch(err){
      lastErr=err;
      console.warn('customer order push attempt', attempt+1, err);
    }
  }
  applySyncPushFailure(lastErr, 'customer order push');
  return { ok:false, offline:false, err:lastErr };
}
