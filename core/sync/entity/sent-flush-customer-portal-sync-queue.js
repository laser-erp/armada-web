/* Функции из core/sync/sync-entity.js (flushCustomerPortalSyncQueue, shiftCloneForApi, postShiftPayload, patchShiftPayload …) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-entity.js. */

async function flushCustomerPortalSyncQueue(){
  if(!API_BASE) return { ok:true, flushed:0 };
  if(typeof ensureCustomerPortalApiToken==='function'){
    const custOk=await ensureCustomerPortalApiToken();
    if(!custOk && armadaApiTokenRole()!=='customer'){
      return { ok:false, err:'not_customer_role' };
    }
  }else if(armadaApiTokenRole()!=='customer'){
    return { ok:false, err:'not_customer_role' };
  }
  let q=loadCustomerPortalSyncQueue();
  if(!q.length) return { ok:true, flushed:0 };
  let flushed=0;
  while(q.length){
    const item=q[0];
    if(!item||!item.order){
      q=q.slice(1);
      continue;
    }
    try{
      const { res, data }=await postCustomerOrderPayload(item);
      if(res.status===409){
        const errCode=data&&data.error;
        const idempotentDup=
          errCode==='order_already_exists'||errCode==='duplicate_order';
        if(idempotentDup){
          const orderId=data.orderId||(item.order&&item.order.id)||item.orderId||null;
          await applyAdminOrderApiResponse({...data, orderId});
          touchSyncServerOk();
          q=q.slice(1);
          flushed++;
          saveCustomerPortalSyncQueue(q);
          continue;
        }
        if(data.payload&&typeof applyPayload==='function'){
          applyPayload(data.payload, {remoteSeq:true, remoteWinsAuth:true});
          persistLocalOnly();
        }
        q=q.slice(1);
        flushed++;
        saveCustomerPortalSyncQueue(q);
        continue;
      }
      if(!res.ok) throw new Error(data.error||'customer order '+res.status);
      if(data.orderNumber!=null&&item.order) item.order.sequentialNumber=data.orderNumber;
      await applyAdminOrderApiResponse(data);
      if(data.dataEpoch!=null && typeof applyPayload==='function'){
        const epoch=Number(data.dataEpoch)||0;
        if(epoch>(Number(state.dataEpoch)||0)) state.dataEpoch=epoch;
      }
      touchSyncServerOk();
      q=q.slice(1);
      flushed++;
      saveCustomerPortalSyncQueue(q);
    }catch(err){
      console.warn('customer portal sync', err);
      saveCustomerPortalSyncQueue(q);
      throw err;
    }
  }
  saveCustomerPortalSyncQueue(q);
  return { ok:true, flushed };
}

function shiftCloneForApi(shift){
  const copy=structuredClone(shift);
  delete copy._entityRev;
  return copy;
}

async function postShiftPayload(shift, expectedRev){
  const body={ shift:shiftCloneForApi(shift) };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const res=await fetchArmadaApi('/shifts', {
    method:'POST',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data };
}

async function patchShiftPayload(shift, expectedRev){
  const body={ shift:shiftCloneForApi(shift) };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const path=`/shifts/${encodeURIComponent(shift.id)}`;
  const res=await fetchArmadaApi(path, {
    method:'PATCH',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  // 27.10 22:15: смена водителя уходит по кругу со старой версией (409 rev 30 → сервер 31) — кто шлёт. Только при конфликте.
  if(res.status===409){
    try{ console.warn('shift-409', String(shift.id||'').slice(0,8), 'sent', body.expectedRev, 'server', data&&data.rev, String(new Error().stack||'').split('\n').slice(2,6).map(x=>x.trim()).join(' | ')); }catch(_){}
  }
  return { res, data };
}

/** Закрытую «забытую» смену (вчерашнюю) — в таблицу смен. Без версии: сервер накладывает на актуальную, поля допуска водителю не перезаписать (restoreShiftComplianceFields). */
async function pushSealedShiftToEntity(s){
  if(!s||!s.id||!s.endedAt||!s.spaceId) return;
  if(typeof patchShiftPayload!=='function'||!(typeof API_BASE==='string'&&API_BASE)) return;
  try{
    if(typeof ensureArmadaApiToken==='function') await ensureArmadaApiToken({});
    const { res, data }=await patchShiftPayload(s, null);
    if(res.ok&&data&&data.rev!=null) s._entityRev=Number(data.rev);
    else if(!res.ok) console.warn('sealed shift push', res.status, data&&data.error);
  }catch(err){ console.warn('sealed shift push', err); }
}
/** Ход рейса водителя → таблица заявок (PATCH /driver/orders/:id). БАГИ №123: раньше только общая запись — новые заявки (только в app_orders) не обновлялись. */
async function persistDriverOrderTripImmediate(order){
  if(!order||!order.id||typeof API_BASE!=='string'||!API_BASE) return { ok:false, err:'no_api' };
  const body={};
  DRIVER_TRIP_KEYS_CLIENT.forEach(k=>{ if(order[k]!==undefined) body[k]=order[k]; });
  try{
    if(typeof ensureArmadaApiToken==='function') await ensureArmadaApiToken({});
    const res=await fetchArmadaApi(`/driver/orders/${encodeURIComponent(order.id)}`, {
      method:'PATCH', headers:armadaApiJsonHeaders(), body:JSON.stringify({ order:body }),
    }, PATCH_TIMEOUT_MS, true);
    const data=await res.json().catch(()=>({}));
    if(res.ok){
      if(data&&data.rev!=null) order._entityRev=Number(data.rev);
      driverTripPendingIds.delete(order.id);
      return { ok:true, status:res.status };
    }
    // 4xx — отказ по правилам (чужая/отменённая): повтор не поможет, показываем
    if(res.status>=400&&res.status<500&&res.status!==429){
      driverTripPendingIds.delete(order.id);
      if(typeof applySyncPushFailure==='function') applySyncPushFailure(new Error(data&&data.error||('HTTP '+res.status)), 'driver order trip');
      return { ok:false, status:res.status, err:data&&data.error };
    }
    throw new Error(data&&data.error||('HTTP '+res.status));
  }catch(err){
    // Сеть/5xx — в очередь, повтор каждые 30 с; на экране «не сохранено» (не глушим — сверка Пети 01:29 (г))
    driverTripPendingIds.add(order.id);
    if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'driver order trip');
    console.warn('driver order trip push', err);
    return { ok:false, err, queued:true };
  }
}
/** Повтор неотправленного хода рейса (очередь водителя). */
async function flushDriverTripPending(){
  if(!driverTripPendingIds.size) return;
  for(const id of [...driverTripPendingIds]){
    const o=(state.orders||[]).find(x=>x&&x.id===id);
    // после F5 заказы ещё не загружены — не выбрасывать из очереди, ждать следующего круга
    if(!o){ if((state.orders||[]).length) driverTripPendingIds.delete(id); continue; }
    await persistDriverOrderTripImmediate(o);
  }
}

async function driverRefreshShiftAfterRevConflict(shiftId){
  if(!shiftId) return null;
  try{
    const rec=typeof fetchServerState==='function'?await fetchServerState():null;
    if(!rec||!rec.payload) return null;
    const remote=rec.payload;
    if(typeof mergeRemoteShiftClosures==='function') mergeRemoteShiftClosures(remote);
    if(typeof pruneLocalShiftsAbsentFromRemote==='function') pruneLocalShiftsAbsentFromRemote(remote);
    const rs=(remote.shifts||[]).find(s=>s&&s.id===shiftId);
    if(rs){
      const rev=rs._entityRev!=null?Number(rs._entityRev):null;
      await applyShiftApiResponse({ shift: rs, rev, dataEpoch: remote.dataEpoch, payload: remote });
      return (state.shifts||[]).find(s=>s&&s.id===shiftId)||null;
    }
    const local=(state.shifts||[]).find(s=>s&&s.id===shiftId);
    if(local&&!local.endedAt){
      local.endedAt=new Date().toISOString();
      local.abandoned=true;
      if(state.shift&&state.shift.id===shiftId) state.shift=null;
      if(typeof persistLocalOnly==='function') persistLocalOnly();
    }
    return local||null;
  }catch(err){
    console.warn('driverRefreshShiftAfterRevConflict', err);
    return null;
  }
}

/** Подпись полей смены, которые водитель меняет сам (машина, ЕТО, закрытие) — для повторной отправки (№144). */
function shiftResendSig(s){
  if(!s) return '';
  try{ return JSON.stringify([SHIFT_KEEP_LOCAL_IF_SERVER_EMPTY.map(k=>s[k]??null), s.endedAt||null, s.parkingOdometer??null]); }catch(_){ return ''; }
}
