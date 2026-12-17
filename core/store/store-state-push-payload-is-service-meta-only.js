/* Хранилище (store.js): statePushPayloadIsServiceMetaOnly, snapshotStripEntityCollectionsForApi, patchServerStatePayload … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function statePushPayloadIsServiceMetaOnly(payload){
  if(!payload||typeof payload!=='object') return false;
  const keys=Object.keys(payload);
  if(!keys.length) return true;
  return keys.every(k=>STATE_SERVICE_PATCH_KEYS.has(k));
}
function snapshotStripEntityCollectionsForApi(payload){
  if(!payload||typeof payload!=='object') return payload;
  let out=snapshotStripOrdersShiftsForEntityApi(payload);
  out=snapshotStripFleetForEntityApi(out);
  out=snapshotStripDocumentsForEntityApi(out);
  if(!armadaAdminTenantApiActive()) return out;
  if(out===payload) out=structuredClone(payload);
  delete out.spaces;
  delete out.admins;
  if(armadaAdminIsSuperSession()){
    delete out.settings;
    delete out.finance;
  }
  return out;
}
async function patchServerStatePayload(payload, _retry401, prevPlainPins){
  if(API_BASE){
    try{
      if(armadaCustomerPortalActive() && typeof ensureCustomerPortalApiToken==='function'){
        await ensureCustomerPortalApiToken();
      }
      await ensureArmadaApiToken({});
      if(armadaApiTokenRole()==='sync'&&!armadaApiRoleTokenUsable()){
        return { ok:false, aborted:true, reason:'sync_read_only' };
      }
      if(armadaCustomerMustNotPatchState()){
        return { ok:false, aborted:true, reason:'customer_read_only' };
      }
      if(armadaDriverMustNotPatchState()){
        return { ok:false, aborted:true, reason:'driver_use_shifts_api' };
      }
      payload=snapshotStripEntityCollectionsForApi(payload);
      if(!prevPlainPins&&typeof statePushIsDuplicate==='function'&&statePushIsDuplicate(payload)){ touchSyncServerOk(); return { ok:true, aborted:false, viaApi:true, skipped:'duplicate' }; } // №196
      const res=await fetchArmadaApi('/state', {
        method:'PATCH',
        headers:armadaApiJsonHeadersForWrite(),
        body:JSON.stringify({ payload })
      }, PATCH_TIMEOUT_MS, !!_retry401);
      const data=await res.json().catch(()=>({}));
      if(res.status===409){
        const c=parseApiStateConflict(data);
        if(c.recordId) pbRecordId=c.recordId;
        if(c.stateGuardShrink){
          return {
            ok:false, aborted:true, stateGuardShrink:true, shrunk:c.shrunk,
            viaApi:true,
          };
        }
        return { ok:false, aborted:true, remotePayload:c.remotePayload, remoteEpoch:c.remoteEpoch, viaApi:true };
      }
      if(!res.ok){
        const msg=data.message||data.error||('API patch '+res.status);
        const err=new Error(msg);
        err.apiError=data.error;
        err.httpStatus=res.status;
        throw err;
      }
      armadaCaptureStateEtagFromResponse(res);
      if(data.ownerSubscriptionWarning){
        syncOwnerSubscriptionWarning=String(data.ownerSubscriptionWarning);
      }else{
        syncOwnerSubscriptionWarning='';
      }
      if(data.recordId) pbRecordId=data.recordId;
      if(data.id) pbRecordId=data.id;
      syncPullDegraded=false;
      touchSyncServerOk();
      const ignored=Array.isArray(data.ignoredAuthFields)?data.ignoredAuthFields:[];
      if(ignored.length){
        const ign=pushResultFromIgnored(ignored, data.payload, prevPlainPins);
        return { ok:false, aborted:false, viaApi:true, ...ign };
      }
      if(typeof rememberStatePushed==='function') rememberStatePushed(payload); // №196
      return { ok:true, aborted:false, viaApi:true, ownerSubscriptionWarning:data.ownerSubscriptionWarning||null };
    }catch(err){
      console.warn('API patch', err);
      throw err;
    }
  }
  const body={ key:'main', payload };
  if(pbRecordId){
    const res=await fetchWithTimeout(`${PB_BASE}/api/collections/app_state/records/${pbRecordId}`,{
      method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
    });
    if(!res.ok) throw new Error('Не удалось сохранить ('+res.status+')');
    return { ok:true, aborted:false };
  }
  const res=await fetchWithTimeout(`${PB_BASE}/api/collections/app_state/records`,{
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  if(res.ok){
    const rec=await res.json();
    pbRecordId=rec.id;
    return { ok:true, aborted:false };
  }
  const existing=await fetchServerStateFromPb();
  if(!existing) throw new Error('Не удалось создать запись базы');
  pbRecordId=existing.id;
  const res2=await fetchWithTimeout(`${PB_BASE}/api/collections/app_state/records/${pbRecordId}`,{
    method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  if(!res2.ok) throw new Error('Не удалось сохранить ('+res2.status+')');
  return { ok:true, aborted:false };
}
async function mergeRemoteAheadOnPush(remote){
  if(!remote||typeof remote!=='object') return {aborted:true, reason:'remote_ahead'};
  unionDeletedOrderIds(remote.deletedOrderIds||[]);
  state.orders=stripCancelledFromOrders(state.orders);
  (state.shifts||[]).forEach(s=>{ if(Array.isArray(s.orders)) s.orders=stripCancelledFromOrders(s.orders); });
  const remoteEpoch=Number(remote.dataEpoch)||0;
  const localEpoch=Number(state.dataEpoch)||0;
  if(remoteEpoch<=localEpoch) return {aborted:false};
  const localShifts=(state.shifts||[]).map(s=>structuredClone(s));
  const localOrders=(state.orders||[]).map(o=>structuredClone(o));
  const localInvoices=(state.invoices||[]).map(i=>structuredClone(i));
  const liveShift=state.shift && !state.shift.endedAt ? structuredClone(state.shift) : null;
  applyPayload(remote, {remoteSeq:true, remoteWinsAuth:true});
  if(typeof seedAdminEntityPushBaselineAfterRemoteMerge==='function') seedAdminEntityPushBaselineAfterRemoteMerge(remote);
  let merged=false;
  if(mergeLocalShifts(localShifts)) merged=true;
  if(liveShift && mergeLocalShifts([liveShift])) merged=true;
  if(mergeLocalOrders(localOrders)) merged=true;
  if(typeof mergeLocalInvoices==='function'&&mergeLocalInvoices(localInvoices)) merged=true;
  if(typeof pruneLocalOrdersAbsentFromRemote==='function'&&pruneLocalOrdersAbsentFromRemote(remote)) merged=true;
  if(typeof pruneLocalShiftsAbsentFromRemote==='function'&&pruneLocalShiftsAbsentFromRemote(remote)) merged=true;
  if(typeof reconcileOrdersAfterSync==='function'&&reconcileOrdersAfterSync()) merged=true;
  else if(typeof healOrphanOrdersIntoShifts==='function'&&healOrphanOrdersIntoShifts()) merged=true;
  if(migrateEtoFromMessages()) merged=true;
  if(merged){
    bumpDataEpoch('merge-local-remote-ahead');
    writeLocalStorageSnapshot();
    try{
      await patchServerStatePayload(snapshot());
      touchSyncServerOk();
      console.warn('push merged local into remote epoch', remoteEpoch);
      return {aborted:false, merged:true};
    }catch(e){ console.warn('merge push', e); }
  } else {
    writeLocalStorageSnapshot();
  }
  console.warn('PB push aborted: remote epoch ahead', remoteEpoch, '>', localEpoch);
  return {aborted:true, reason:'remote_ahead'};
}
/** Перед push: не затереть на сервере назначение логиста локальной «Диспетчер». */
async function reconcileBeforePush(){
  if(!navigator.onLine||typeof fetchServerState!=='function') return false;
  try{
    const rec=await fetchServerState(4500);
    if(!rec) return false;
    if(rec.unchanged) return false;
    if(!rec.payload) return false;
    // 17.12 P0 (инцидент staging 00:18): в супер-режиме fetchServerState отдаёт ЧАСТИЧНЫЙ срез
    // (/admin/super/hub | /admin/super/spaces/:id/state): slim spaces/orders, пустые компании/парк.
    // Его нельзя мержить как полный /state (applyPayload сузит spaces и запустит dup-migrateSpaces)
    // и нельзя прунить по нему локальные заказы. Полный state уже в памяти — push идёт своим путём.
    if(rec.superScope) return false;
    const remote=rec.payload;
    pbRecordId=rec.id||pbRecordId;
    const remoteEpoch=Number(remote.dataEpoch)||0;
    const localEpoch=Number(state.dataEpoch)||0;
    const sigBefore=typeof armadaStateComparableSig==='function'?armadaStateComparableSig():'';
    let shiftClose=false;
    if(typeof mergeRemoteShiftClosures==='function'&&mergeRemoteShiftClosures(remote)) shiftClose=true;
    if(localEpoch<remoteEpoch){
      mergeFullRemotePreservingLocal(remote);
      if(shiftClose) bumpDataEpoch('pre-push-remote-shift-close');
      else bumpDataEpoch('pre-push-remote-ahead-merge');
      persistLocalOnly();
      return true;
    }
    if(typeof mergeRemoteOrderAssignments==='function') mergeRemoteOrderAssignments(remote);
    if(typeof pruneLocalOrdersAbsentFromRemote==='function') pruneLocalOrdersAbsentFromRemote(remote);
    if(typeof reconcileOrdersAfterSync==='function') reconcileOrdersAfterSync();
    const sigAfter=typeof armadaStateComparableSig==='function'?armadaStateComparableSig():'';
    if(sigBefore!==sigAfter){
      if(typeof bumpDataEpochAuto==='function') bumpDataEpochAuto('pre-push-reconcile');
      else bumpDataEpoch('pre-push-reconcile');
      persistLocalOnly();
      return true;
    }
    return false;
  }catch(err){
    console.warn('pre-push reconcile', err);
    return false;
  }
}
