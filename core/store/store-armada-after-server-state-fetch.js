/* Хранилище (store.js): armadaAfterServerStateFetch, fetchServerState, parseApiStateConflict … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function armadaAfterServerStateFetch(rec){
  if(!rec) return rec;
  if(typeof armadaClampStateToAdminTenant!=='function') return rec;
  if(armadaClampStateToAdminTenant()){
    if(typeof persistLocalOnly==='function') persistLocalOnly();
  }
  return rec;
}
async function fetchServerState(timeoutMs, opts){
  if(API_BASE){
    const authed=await ensureArmadaApiToken(opts);
    try{
      const rec=armadaAfterServerStateFetch(await fetchServerStateFromApi(timeoutMs));
      if(rec&&rec.unchanged) return rec;
      if(rec&&rec.payload) return rec;
      if(authed&&armadaPbStateFallbackAllowed()) console.warn('API state empty, fallback PB');
    }catch(err){
      const msg=String(err&&err.message||err||'');
      if(err&&(err.httpStatus===429||/rate_limit/i.test(msg))) throw err;
      const api401=/\b401\b/.test(msg);
      if(api401){
        console.warn('API state fetch 401 (без PocketBase)', err);
        return null;
      }
      if(authed&&armadaPbStateFallbackAllowed()) console.warn('API state fetch, fallback PB', err);
      else return null;
    }
  }
  if(!armadaPbStateFallbackAllowed()) return null;
  return await fetchServerStateFromPb(timeoutMs);
}
function parseApiStateConflict(data){
  const remotePayload=(data&&(data.payload||(data.record&&data.record.payload)))||null;
  const remoteEpoch=data&&data.remoteEpoch!=null?Number(data.remoteEpoch)
    :(remotePayload?Number(remotePayload.dataEpoch)||0:null);
  const recordId=data&&(data.recordId||(data.record&&data.record.id))||null;
  const stateGuardShrink=!!(data&&data.error==='state_guard_shrink');
  const shrunk=stateGuardShrink&&Array.isArray(data.shrunk)?data.shrunk:[];
  return { remotePayload, remoteEpoch, recordId, stateGuardShrink, shrunk };
}
/** После pull: не слать entity API, если локальная копия совпадает с сервером (нет правки пользователя). */
function seedAdminEntityPushBaselineAfterRemoteMerge(remote){
  if(!remote||typeof remote!=='object') return;
  const remoteOrderById=new Map((remote.orders||[]).filter(o=>o&&o.id).map(o=>[o.id, o]));
  for(const o of state.orders||[]){
    if(!o||!o.id) continue;
    const ro=remoteOrderById.get(o.id);
    if(!ro) continue;
    if(typeof adminOrderEntitySig==='function'&&adminOrderEntitySig(o)!==adminOrderEntitySig(ro)) continue;
    if(ro._entityRev!=null) o._entityRev=Number(ro._entityRev);
    if(typeof markAdminOrderPushed==='function') markAdminOrderPushed(o);
  }
  const remoteShiftById=new Map((remote.shifts||[]).filter(s=>s&&s.id).map(s=>[s.id, s]));
  for(const s of state.shifts||[]){
    if(!s||!s.id) continue;
    const rs=remoteShiftById.get(s.id);
    if(!rs) continue;
    if(typeof adminShiftEntitySig==='function'&&adminShiftEntitySig(s)!==adminShiftEntitySig(rs)) continue;
    if(rs._entityRev!=null) s._entityRev=Number(rs._entityRev);
    if(typeof markAdminShiftPushed==='function') markAdminShiftPushed(s);
  }
  function seedFleet(kind, key){
    const remoteById=new Map((remote[key]||[]).filter(x=>x&&x.id).map(x=>[x.id, x]));
    for(const item of state[key]||[]){
      if(!item||!item.id) continue;
      const r=remoteById.get(item.id);
      if(!r) continue;
      if(typeof armadaFleetItemSig==='function'&&armadaFleetItemSig(kind, item)!==armadaFleetItemSig(kind, r)) continue;
      if(r._entityRev!=null) item._entityRev=Number(r._entityRev);
      if(typeof markFleetPushed==='function') markFleetPushed(kind, item);
    }
  }
  seedFleet('vehicle', 'vehicles');
  seedFleet('driver', 'drivers');
  seedFleet('company', 'companies');
  const remoteContractById=new Map((remote.contracts||[]).filter(c=>c&&c.id).map(c=>[c.id, c]));
  for(const c of state.contracts||[]){
    if(!c||!c.id) continue;
    const rc=remoteContractById.get(c.id);
    if(!rc) continue;
    if(typeof documentsItemSig==='function'&&documentsItemSig('contract', c)!==documentsItemSig('contract', rc)) continue;
    if(rc._entityRev!=null) c._entityRev=Number(rc._entityRev);
    if(typeof armadaDocumentsPushedSig!=='undefined'){
      armadaDocumentsPushedSig.set(`contract:${c.id}`, documentsItemSig('contract', c));
    }
  }
}
/** GET /state + слияние: сервер полный, локальные новые/изменённые заказы и смены сохраняются. */
function mergeFullRemotePreservingLocal(remote){
  if(!remote||typeof remote!=='object') return false;
  const localShifts=(state.shifts||[]).map(s=>structuredClone(s));
  const localOrders=(state.orders||[]).map(o=>structuredClone(o));
  const preserve=typeof localOrdersToPreserveOnRemoteMerge==='function'
    ?localOrdersToPreserveOnRemoteMerge(localOrders, remote)
    :localOrders;
  applyPayload(remote, {keepShifts:localShifts, keepOrders:preserve, remoteSeq:true, remoteWinsAuth:true});
  if(typeof healOrphanOrdersIntoShifts==='function') healOrphanOrdersIntoShifts();
  if(typeof migrateEtoFromMessages==='function') migrateEtoFromMessages();
  if(typeof mergeRemoteOrderAssignments==='function') mergeRemoteOrderAssignments(remote);
  if(typeof pruneLocalOrdersAbsentFromRemote==='function') pruneLocalOrdersAbsentFromRemote(remote);
  if(typeof reconcileOrdersAfterSync==='function') reconcileOrdersAfterSync();
  seedAdminEntityPushBaselineAfterRemoteMerge(remote);
  return true;
}
