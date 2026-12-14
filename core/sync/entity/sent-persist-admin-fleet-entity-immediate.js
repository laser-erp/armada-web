/* Функции из core/sync/sync-entity.js (persistAdminFleetEntityImmediate, persistCabinetSpaceImmediate, persistAdminPinImmediate, persistDriverCardImmediate …) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-entity.js. */

async function persistAdminFleetEntityImmediate(kind, itemOrId){
  persistLocalOnly();
  if(navigator.onLine===false){
    syncStatus='local';
    if(typeof updateSyncHint==='function') updateSyncHint();
    return { ok:false, offline:true };
  }
  const key=kind==='vehicle'?'vehicles':kind==='driver'?'drivers':'companies';
  let item=itemOrId;
  if(typeof item==='string'){
    item=(state[key]||[]).find(x=>x&&x.id===itemOrId)||null;
  }
  if(!item||!item.id) return { ok:false, err:'no_item' };
  // №140: PIN портала берём ДО сохранения — ответ сервера заменяет карточку в state уже без PIN
  const customerPortalPin=kind==='company'&&item.portalEnabled?String(item.portalPin||'').trim():'';
  const driverPinBefore=kind==='driver'?String(item.pin||'').trim():'';
  abortQueuedStatePush();
  if(syncPushInFlight){
    try{ await syncPushInFlight; }catch(_){}
  }
  abortQueuedStatePush();
  syncStatus='syncing';
  if(typeof updateSyncHint==='function') updateSyncHint();
  let lastErr=null;
  for(let attempt=0; attempt<3; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 400*attempt));
    try{
      const r=await upsertFleetEntityOnServer(kind, item);
      if(r&&r.fallbackLegacy){
        return pushServerState(null, { forceLegacyFleet:true });
      }
      if(r&&r.ok){
        if(kind==='driver'){
          const drv=(state.drivers||[]).find(x=>x&&x.id===item.id)||item;
          const pinStr=String(drv.pin||'').trim()||driverPinBefore;
          if(pinStr.length>=4){
            const pinRes=await armadaApiSetDriverPin(item.id, pinStr);
            if(pinRes&&!pinRes.ok){
              lastErr=new Error(pinRes.message||'Не удалось сохранить PIN водителя');
              continue;
            }
          }
        }
        if(kind==='company'){
          const pinStr=customerPortalPin;
          if(pinStr.length>=4&&typeof armadaApiSetCustomerPortalPin==='function'){
            const pinRes=await armadaApiSetCustomerPortalPin(item.id, pinStr);
            if(pinRes&&!pinRes.ok){
              lastErr=new Error(pinRes.message||'Не удалось сохранить PIN портала заказчика');
              continue;
            }
          }
        }
        abortQueuedStatePush();
        applySyncPushSuccess();
        return r;
      }
      if(r&&r.offline) return r;
      lastErr=new Error(r&&r.message?r.message:(r&&r.err)||'fleet_sync_failed');
    }catch(err){
      lastErr=err;
      console.warn('admin fleet push attempt', attempt+1, err);
    }
  }
  applySyncPushFailure(lastErr, 'admin fleet push');
  const msg=lastErr&&lastErr.message?String(lastErr.message):'Не удалось сохранить парк на сервере';
  if(typeof flashCatOk==='function'&&msg) flashCatOk(msg);
  else if(msg&&typeof alert==='function') try{ alert(msg); }catch(_){}
  return { ok:false, offline:false, err:lastErr, message:msg };
}

async function persistCabinetSpaceImmediate(spaceId){
  const sid=String(spaceId||'').trim();
  if(!sid) return { ok:false, err:'no_space' };
  persistLocalOnly();
  if(typeof API_BASE!=='string'||!API_BASE){
    return { ok:true, offline:true };
  }
  try{
    await ensureArmadaApiToken({});
  }catch(err){
    return { ok:false, message:err&&err.message?String(err.message):'auth', err:'auth' };
  }
  const list=state.spaces||(state.spaces=[]);
  let sp=list.find(s=>s&&s.id===sid);
  if(!sp){
    return { ok:false, err:'space_not_in_state', message:'Кабинет не в данных. Обновите страницу (F5).' };
  }
  if(armadaAdminTenantApiActive()){
    const expectedRev=sp._entityRev!=null?Number(sp._entityRev):null;
    const { res, data }=await patchSpacePayload(sp, expectedRev);
    if(res.ok){
      await applyTenantApiPayload(data);
      const fresh=list.find(s=>s&&s.id===sid)||sp;
      armadaTenantPushedSig.set(`space:${sid}`, tenantItemSig('space', fresh));
      return { ok:true, entity:true, rev:data.rev };
    }
    if(res.status===503&&data&&data.error==='spaces_entity_disabled'){
      /* legacy ниже */
    }else{
      return {
        ok:false,
        err:data.error||'space_failed',
        message:data.message||data.error||`HTTP ${res.status}`,
      };
    }
  }
  clearTimeout(persistTimer);
  persistTimer=null;
  try{
    const pushRes=await pushServerState(null, { skipTenantSync:!!armadaAdminTenantApiActive() });
    if(!isPushServerStateSuccess(pushRes)){
      return { ok:false, message:pushServerStateFailureMessage(pushRes), err:'state_push' };
    }
    applySyncPushSuccess();
    return { ok:true, legacy:true };
  }catch(err){
    applySyncPushFailure(err, 'cabinet space theme');
    return { ok:false, message:err&&err.message?String(err.message):'save_failed', err:'state_push' };
  }
}

async function persistAdminPinImmediate(prevPlainPins){
  persistLocalOnly();
  if(navigator.onLine===false){
    syncStatus='local';
    if(typeof updateDriverNetHint==='function') updateDriverNetHint();
    if(typeof updateSyncHint==='function') updateSyncHint();
    return { ok:false, offline:true };
  }
  clearTimeout(persistTimer);
  persistTimer=null;
  syncStatus='syncing';
  if(typeof updateDriverNetHint==='function') updateDriverNetHint();
  if(typeof updateSyncHint==='function') updateSyncHint();
  let lastErr=null;
  for(let attempt=0; attempt<3; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 800*attempt));
    try{
      const pushRes=await pushServerState(prevPlainPins);
      if(pushRes&&pushRes.ignoredAuthFields&&pushRes.ignoredAuthFields.length){
        applySyncPushFailure(new Error(pushRes.message||'ignored'), 'ignored auth');
        return {
          ok:false,
          err:'ignored_auth_fields',
          message:pushRes.message,
          ignoredAuthFields:pushRes.ignoredAuthFields,
        };
      }
      if(!isPushServerStateSuccess(pushRes)){
        lastErr=new Error(pushServerStateFailureMessage(pushRes));
        if(pushRes&&pushRes.reason) lastErr.pushReason=pushRes.reason;
        console.warn('admin pin push attempt', attempt+1, lastErr);
        continue;
      }
      applySyncPushSuccess();
      return { ok:true };
    }catch(err){
      lastErr=err;
      console.warn('admin pin push attempt', attempt+1, err);
    }
  }
  const failMsg=pushServerStateFailureMessage(null, lastErr);
  applySyncPushFailure(lastErr||new Error(failMsg), 'admin pin push');
  return { ok:false, offline:false, err:lastErr, message:failMsg };
}

async function persistDriverCardImmediate(prevPlainPins){
  return persistAdminPinImmediate(prevPlainPins);
}

async function persistCompanyImmediate(companyId){
  if(armadaAdminFleetApiActive()&&typeof persistAdminFleetEntityImmediate==='function'&&companyId){
    const r=await persistAdminFleetEntityImmediate('company', companyId);
    if(r&&(r.ok||r.offline)) return r;
    if(r&&!r.fallbackLegacy) return r;
  }
  return persistAdminPinImmediate();
}

async function persistOrderAssignmentImmediate(orderId){
  if(typeof currentAdmin!=='undefined'&&currentAdmin&&orderId){
    return persistAdminOrderImmediate(orderId, { isNew:false });
  }
  return persistAdminPinImmediate();
}
