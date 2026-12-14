/* Функции из core/sync/sync-entity.js (persistStaffMemberImmediate, postAdminOrderPayload, applyAdminOrderApiResponse, carryOrderEtrnSignatures …) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-entity.js. */

async function persistStaffMemberImmediate(row){
  if(!API_BASE||!row) return { ok:false, error:'missing' };
  const name=String(row.name||'').trim();
  const phone=typeof formatPhone==='function'?formatPhone(row.phone):String(row.phone||'').trim();
  const pin=String(row.pin||'').trim();
  const staffRole=String(row.staffRole||'mechanic').trim().toLowerCase();
  if(!name||!phone||pin.length<4) return { ok:false, error:'fields_required' };
  try{
    await ensureArmadaApiToken({});
    if(armadaApiTokenRole()!=='admin') return { ok:false, error:'not_admin' };
    const sid=row.spaceId||(typeof currentSpaceId==='function'?currentSpaceId():null);
    const body={
      name, phone, pin, staffRole,
      id:row.id?String(row.id).trim():undefined,
      skipDriverMirror:row.skipDriverMirror!==false,
      spaceId:sid||undefined,
    };
    const res=await fetchArmadaApi('/portal/staff-members', {
      method:'POST',
      headers:armadaApiJsonHeaders(),
      body:JSON.stringify(body),
    }, 15000);
    const data=await res.json().catch(()=>({}));
    if(res.status===409&&data.error==='phone_taken') return { ok:false, error:'phone_taken', message:data.message };
    if(!res.ok) return { ok:false, error:data.error||('http_'+res.status), message:data.message };
    if(data.admin&&data.admin.id){
      state.admins=state.admins||[];
      const idx=state.admins.findIndex(a=>a&&a.id===data.admin.id);
      const merged={...(idx>=0?state.admins[idx]:{}),...data.admin, spaceId:data.admin.spaceId||sid};
      if(idx>=0) state.admins[idx]=merged;
      else state.admins.push(merged);
      if(data.dataEpoch!=null) state.dataEpoch=Math.max(Number(state.dataEpoch)||0, Number(data.dataEpoch)||0);
      persistLocalOnly();
    }
    return { ok:true, admin:data.admin, adminId:data.adminId };
  }catch(err){
    console.warn('persistStaffMemberImmediate', err);
    return { ok:false, error:'network' };
  }
}

async function postAdminOrderPayload(order, isNew, expectedRev){
  const body={ order };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const path=isNew?'/admin/orders':`/admin/orders/${encodeURIComponent(order.id)}`;
  const method=isNew?'POST':'PATCH';
  const res=await fetchArmadaApi(path, {
    method,
    headers:armadaApiJsonHeadersForWrite(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data };
}

async function applyAdminOrderApiResponse(data){
  if(data&&data.dataEpoch!=null){
    const epoch=Number(data.dataEpoch)||0;
    if(epoch>(Number(state.dataEpoch)||0)) state.dataEpoch=epoch;
  }
  const customerRole=typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()==='customer';
  if(customerRole&&data&&data.orderId){
    const oid=String(data.orderId);
    const n=data.orderNumber!=null?Number(data.orderNumber):null;
    const list=state.orders||(state.orders=[]);
    const i=list.findIndex(o=>o&&o.id===oid);
    const patch={ id:oid };
    if(Number.isFinite(n)&&n>0) patch.sequentialNumber=n;
    if(data.rev!=null) patch._entityRev=Number(data.rev);
    if(i>=0) list[i]={...list[i], ...patch};
    else if(data.payload&&Array.isArray(data.payload.orders)){
      const fromSrv=data.payload.orders.find(o=>o&&o.id===oid);
      if(fromSrv) list.unshift({...fromSrv, ...patch});
      else list.unshift(patch);
    }else list.unshift(patch);
    persistLocalOnly();
    touchSyncServerOk();
    return;
  }
  if(data&&data.orderId!=null&&data.orderNumber!=null){
    const oid=String(data.orderId);
    const n=Number(data.orderNumber);
    const list=state.orders||(state.orders=[]);
    const hit=list.find(o=>o&&o.id===oid);
    if(hit&&Number.isFinite(n)&&n>0) hit.sequentialNumber=n;
  }
  if(data&&data.orderId&&data.rev!=null){
    const rev=Number(data.rev);
    const list=state.orders||(state.orders=[]);
    const i=list.findIndex(o=>o&&o.id===data.orderId);
    if(i>=0) list[i]={...list[i], _entityRev:rev};
  }
  if(data&&data.order&&data.order.id){
    const oid=String(data.order.id);
    const list=state.orders||(state.orders=[]);
    const i=list.findIndex(o=>o&&o.id===oid);
    const patch={...data.order};
    if(data.rev!=null) patch._entityRev=Number(data.rev);
    if(i>=0) list[i]={...list[i], ...patch};
    else list.unshift(patch);
    if(typeof relinkShiftOrderRefs==='function') relinkShiftOrderRefs();
    persistLocalOnly();
    touchSyncServerOk();
    return;
  }
  try{
    const mergeRemote=(remote, recordId)=>{
      if(!remote) return false;
      if(recordId) pbRecordId=recordId;
      if(typeof mergeFullRemotePreservingLocal==='function'){
        mergeFullRemotePreservingLocal(remote);
      }else if(typeof applyPayload==='function'){
        const localShifts=(state.shifts||[]).map(s=>structuredClone(s));
        const localOrders=(state.orders||[]).map(o=>structuredClone(o));
        applyPayload(remote, {keepShifts:localShifts, keepOrders:localOrders, remoteSeq:true, remoteWinsAuth:true});
      }else return false;
      persistLocalOnly();
      return true;
    };
    if(data&&data.payload&&mergeRemote(data.payload, data.recordId)){
      touchSyncServerOk();
      return;
    }
    const rec=await fetchServerState(typeof INIT_FETCH_MS!=='undefined'?INIT_FETCH_MS:8000);
    if(rec&&rec.payload){
      mergeRemote(rec.payload, rec.id||pbRecordId);
    }
    touchSyncServerOk();
  }catch(err){
    console.warn('admin order refresh', err);
  }
}

/** Отмена, поставленная на orderRef, не теряется, если pull за время ожидания подменил заказ в state.orders серверной копией (26.10: PATCH ушёл без cancelledAt). */
/**
 * БАГИ №148 (S5 28.10 14:49, утром T2): подпись титула ЭТрН логистом терялась — пока летело прошлое сохранение,
 * его ответ заменял заявку в state серверной копией (t4=pending), и новое сохранение уходило без подписи.
 * Подписанные титулы из копии, которую подписывали, переносим в отправляемую (подпись не «отменяется»).
 */
function carryOrderEtrnSignatures(from, to){
  const ft=from&&from.etrn&&from.etrn.tituls;
  if(!ft||!to||from===to) return false;
  let moved=false;
  ['t1','t2','t3','t4'].forEach(k=>{
    if(ft[k]!=='signed') return;
    if(!to.etrn||typeof to.etrn!=='object') to.etrn=structuredClone(from.etrn);
    to.etrn.tituls=to.etrn.tituls||{};
    if(to.etrn.tituls[k]==='signed') return;
    to.etrn.tituls[k]='signed';
    ['titulsSignedAt','titulsSignedBy'].forEach(f=>{
      if(from.etrn[f]&&from.etrn[f][k]!=null){ to.etrn[f]=to.etrn[f]||{}; to.etrn[f][k]=from.etrn[f][k]; }
    });
    moved=true;
  });
  if(moved&&typeof refreshEtrnOrderStatus==='function') refreshEtrnOrderStatus(to);
  return moved;
}
function carryOrderCancellationFields(from, to){
  if(!from||!to||from===to||!from.cancelledAt||to.cancelledAt) return false;
  ['cancelledAt','cancelReason','cancelledBy','bookStatus'].forEach(k=>{
    if(from[k]!=null) to[k]=typeof from[k]==='object'?structuredClone(from[k]):from[k];
  });
  if(from.transportApp&&from.transportApp.cancelledAt&&to.transportApp&&typeof to.transportApp==='object'){
    to.transportApp.cancelledAt=from.transportApp.cancelledAt;
    if(from.transportApp.cancellationPenalty!=null) to.transportApp.cancellationPenalty=from.transportApp.cancellationPenalty;
  }
  if(from.onExchange===false) to.onExchange=false;
  if(to.cancelled) delete to.cancelled;
  return true;
}

/** Свежая копия заказа с сервера (GET /state без If-None-Match). */
async function adminOrderFreshFromServer(orderId){
  try{
    const res=await fetchArmadaApi('/state', { headers: armadaApiJsonHeaders() }, 30000);
    const body=await res.json().catch(()=>null);
    const p=body&&(body.payload||body);
    const o=p&&(p.orders||[]).find(x=>x&&x.id===orderId);
    return o?{ ...o }:null;
  }catch(_){ return null; }
}
