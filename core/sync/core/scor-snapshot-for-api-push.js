/* Функции из core/sync/sync-core.js (snapshotForApiPush, pushServerState, persist) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-core.js. */

function snapshotForApiPush(){
  let payload=snapshot();
  payload=snapshotStripEntityCollectionsForApi(payload);
  if(armadaApiTokenRole()!=='customer') return payload;
  const out=structuredClone(payload);
  delete out.admins;
  if(!Array.isArray(out.customers)||!out.customers.length) delete out.customers;
  if(!Array.isArray(out.drivers)||!out.drivers.length) delete out.drivers;
  else (out.drivers||[]).forEach(d=>{ if(d) delete d.pin; });
  if(!Array.isArray(out.vehicles)||!out.vehicles.length) delete out.vehicles;
  return out;
}

async function pushServerState(prevPlainPins, opts={}){
  if(typeof armadaClampStateToAdminTenant==='function') armadaClampStateToAdminTenant();
  if(API_BASE){
    if(armadaCustomerPortalActive() && typeof ensureCustomerPortalApiToken==='function'){
      await ensureCustomerPortalApiToken();
    }
    if(!armadaApiPreserveDriverJwtInCabinet()) await ensureArmadaApiToken({});
  }
  if(API_BASE&&armadaCustomerMustNotPatchState()){
    try{
      const r=await flushCustomerPortalSyncQueue();
      if(!r||!r.ok) throw new Error(r&&r.err||'customer_portal_sync');
      return {aborted:false, ok:true, customerOrderSync:true, flushed:r&&r.flushed};
    }catch(err){
      console.warn('customer portal push', err);
      throw err;
    }
  }
  if(API_BASE&&armadaApiTokenRole()==='sync'&&!armadaApiRoleTokenUsable()){
    return {aborted:false, syncReadOnly:true};
  }
  if(API_BASE&&armadaDriverMustNotPatchState()&&!opts.forceLegacyState){
    try{
      const r=await persistDriverShiftImmediate({ prevPlainPins });
      if(r&&r.skipped) return {aborted:false, ok:true, driverShiftSync:true, skipped:true};
      if(r&&r.ok) return {aborted:false, ok:true, driverShiftSync:true, rev:r.rev, dataEpoch:r.dataEpoch};
      if(r&&r.offline) return {aborted:false, ok:false, offline:true};
      throw new Error(r&&r.message?r.message:(r&&r.err)||'driver_shift_sync_failed');
    }catch(err){
      console.warn('driver shift sync', err);
      throw err;
    }
  }
  const forceLegacyOrdersShifts=!!opts.forceLegacyOrdersShifts||!!opts.forceLegacyState;
  const forceLegacyFleet=!!opts.forceLegacyFleet||!!opts.forceLegacyState;
  const forceLegacyTenant=!!opts.forceLegacyTenant||!!opts.forceLegacyState;
  const forceLegacyDocuments=!!opts.forceLegacyDocuments||!!opts.forceLegacyState;
  let ordersShiftsEntitySyncOk=false;
  if(API_BASE&&armadaAdminOrdersShiftsApiActive()&&!forceLegacyOrdersShifts&&!opts.skipOrdersShiftsSync){
    try{
      const osRes=await syncAdminOrdersAndShiftsFromState(opts.ordersShiftsSync||{});
      if(osRes&&osRes.fallbackLegacy){
        return pushServerState(prevPlainPins, { ...opts, forceLegacyOrdersShifts:true });
      }
      if(osRes&&!osRes.ok&&!osRes.skipped){
        throw new Error(osRes.message||(osRes.err)||'admin_orders_shifts_sync_failed');
      }
      if(osRes&&osRes.ok&&osRes.ordersShiftsSync) ordersShiftsEntitySyncOk=true;
    }catch(err){
      console.warn('admin orders/shifts sync', err);
      throw err;
    }
  }
  if(API_BASE&&armadaAdminFleetApiActive()&&!forceLegacyFleet&&!opts.skipFleetSync){
    try{
      const fleetRes=await syncAdminFleetEntitiesFromState(opts.fleetSync||{});
      if(fleetRes&&fleetRes.fallbackLegacy){
        return pushServerState(prevPlainPins, { forceLegacyFleet:true });
      }
      if(fleetRes&&!fleetRes.ok&&!fleetRes.skipped){
        throw new Error(fleetRes.message||(fleetRes.err)||'admin_fleet_sync_failed');
      }
    }catch(err){
      console.warn('admin fleet sync', err);
      throw err;
    }
  }
  if(API_BASE&&armadaAdminTenantApiActive()&&!forceLegacyTenant&&!opts.skipTenantSync){
    try{
      const tenantRes=await syncAdminTenantEntitiesFromState();
      if(tenantRes&&tenantRes.fallbackLegacy){
        return pushServerState(prevPlainPins, { forceLegacyTenant:true });
      }
      if(tenantRes&&!tenantRes.ok&&!tenantRes.skipped){
        throw new Error(tenantRes.message||(tenantRes.err)||'admin_tenant_sync_failed');
      }
    }catch(err){
      console.warn('admin tenant sync', err);
      throw err;
    }
  }
  if(API_BASE&&armadaAdminDocumentsApiActive()&&!forceLegacyDocuments&&!opts.skipDocumentsSync){
    try{
      const docsRes=await syncAdminDocumentsFromState();
      if(docsRes&&docsRes.fallbackLegacy){
        return pushServerState(prevPlainPins, { forceLegacyDocuments:true });
      }
      if(docsRes&&!docsRes.ok&&!docsRes.skipped){
        throw new Error(docsRes.message||(docsRes.err)||'admin_documents_sync_failed');
      }
    }catch(err){
      console.warn('admin documents sync', err);
      throw err;
    }
  }
  if(
    ordersShiftsEntitySyncOk
    &&!forceLegacyOrdersShifts
    &&!forceLegacyFleet
    &&!forceLegacyTenant
    &&!forceLegacyDocuments
    &&!opts.forceStatePush
  ){
    const probe=snapshotForApiPush();
    if(statePushPayloadIsServiceMetaOnly(probe)){
      touchSyncServerOk();
      return {aborted:false, ok:true, statePushSkipped:true};
    }
  }
  const MAX_PUSH_ATTEMPTS=3;
  for(let attempt=0; attempt<MAX_PUSH_ATTEMPTS; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 400*attempt));
    await reconcileBeforePush();
    const payload=snapshotForApiPush();
    writeLocalStorageSnapshot();
    try{
      const pushed=await patchServerStatePayload(payload, false, prevPlainPins);
      if(pushed.ok) return {aborted:false, ok:true};
      if(pushed.ignoredAuthFields&&pushed.ignoredAuthFields.length){
        return {
          aborted:false,
          ok:false,
          ignoredAuthFields:pushed.ignoredAuthFields,
          message:pushed.message,
          err:'ignored_auth_fields',
        };
      }
      if(pushed.stateGuardShrink&&attempt<MAX_PUSH_ATTEMPTS-1){
        const rec=await fetchServerState(4500);
        if(rec&&rec.unchanged) continue;
        if(rec&&rec.payload){
          pbRecordId=rec.id||pbRecordId;
          // 17.12 P0: super-срез неполный — не мержим его как полный /state (иначе dup-пространства);
          // применяем только super-merge и повторяем попытку.
          if(rec.superScope){
            const sf=state.adminOwnerFilter||'all';
            if(sf==='all'&&typeof armadaSuperMergeHub==='function') armadaSuperMergeHub(rec.payload);
            else if(sf!=='_none'&&typeof armadaSuperMergeSpace==='function') armadaSuperMergeSpace(rec.payload, sf);
            continue;
          }
          mergeFullRemotePreservingLocal(rec.payload);
          bumpDataEpoch('state-guard-shrink-merge');
          persistLocalOnly();
          continue;
        }
      }
      if(pushed.aborted){
        if(pushed.remotePayload) return mergeRemoteAheadOnPush(pushed.remotePayload);
        if(pushed.stateGuardShrink) return {aborted:true, reason:'state_guard_shrink'};
        return {aborted:true, reason:'remote_ahead'};
      }
    }catch(err){
      if(attempt>=MAX_PUSH_ATTEMPTS-1){
        console.warn('PB push', err);
        throw err;
      }
      console.warn('PB push attempt', attempt+1, err);
    }
  }
  throw new Error('Не удалось сохранить');
}

function persist(){
  persistLocalOnly();
  if(navigator.onLine===false){
    syncStatus='local';
    updateDriverNetHint();
    if(typeof updateSyncHint==='function') updateSyncHint();
    return;
  }
  clearTimeout(persistTimer);
  persistTimer=setTimeout(()=>{
    syncStatus='syncing';
    updateDriverNetHint();
    if(typeof updateSyncHint==='function') updateSyncHint();
    pushServerStateQueued()
      .then(()=>applySyncPushSuccess())
      .catch(err=>applySyncPushFailure(err, 'PB sync'));
  }, PERSIST_DEBOUNCE_MS);
}
