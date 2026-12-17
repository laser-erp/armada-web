/* Вторая половина core/store/store-fleet-vehicle-body-type-for-api.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ store-fleet-vehicle-body-type-for-api.js. */
function markFleetPushed(kind, item){
  const sig=armadaFleetItemSig(kind, item);
  if(!sig) return;
  armadaFleetPushedSig.set(`${item.id}:${kind}`, sig);
}
async function postFleetEntityPayload(kind, spaceId, item, expectedRev){
  const bodyKey=kind==='vehicle'?'vehicle':kind==='driver'?'driver':'company';
  const body={ [bodyKey]:fleetEntityCloneForApi(item, kind) };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const path=`/spaces/${encodeURIComponent(spaceId)}/${kind==='vehicle'?'vehicles':kind==='driver'?'drivers':'companies'}`;
  const res=await fetchArmadaApi(path, {
    method:'POST',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data, bodyKey };
}
async function patchFleetEntityPayload(kind, item, expectedRev){
  const bodyKey=kind==='vehicle'?'vehicle':kind==='driver'?'driver':'company';
  const body={ [bodyKey]:fleetEntityCloneForApi(item, kind) };
  if(expectedRev!=null&&!Number.isNaN(Number(expectedRev))) body.expectedRev=Number(expectedRev);
  const idPath=kind==='vehicle'?'vehicles':kind==='driver'?'drivers':'companies';
  const path=`/${idPath}/${encodeURIComponent(item.id)}`;
  const res=await fetchArmadaApi(path, {
    method:'PATCH',
    headers:armadaApiJsonHeaders(),
    body:JSON.stringify(body),
  }, PATCH_TIMEOUT_MS, true);
  const data=await res.json().catch(()=>({}));
  return { res, data, bodyKey };
}
function applyFleetEntityToState(kind, saved, rev){
  if(!saved||!saved.id) return;
  const withRev={...saved};
  if(rev) withRev._entityRev=rev;
  const key=kind==='vehicle'?'vehicles':kind==='driver'?'drivers':'companies';
  const list=state[key]||(state[key]=[]);
  const i=list.findIndex(x=>x&&x.id===saved.id);
  if(i>=0) list[i]={...list[i], ...withRev};
  else list.unshift(withRev);
}
async function applyFleetApiResponse(kind, data){
  if(data&&data.dataEpoch!=null){
    const epoch=Number(data.dataEpoch)||0;
    if(epoch>(Number(state.dataEpoch)||0)) state.dataEpoch=epoch;
  }
  const bodyKey=kind==='vehicle'?'vehicle':kind==='driver'?'driver':'company';
  const saved=data&&data[bodyKey];
  const rev=data&&data.rev!=null?Number(data.rev):null;
  if(saved) applyFleetEntityToState(kind, saved, rev);
  try{
    if(data&&data.payload&&typeof mergeFullRemotePreservingLocal==='function'){
      mergeFullRemotePreservingLocal(data.payload);
    }
  }catch(err){
    console.warn('fleet api payload merge', err);
  }
  if(saved){
    // 16.12: помечаем ТЕКУЩИЙ объект в state (после merge payload он может быть новым/нормализованным).
    // Иначе sig «уже отправлено» не совпадал, и каждый persist заново PATCH-ил все машины.
    const key=kind==='vehicle'?'vehicles':kind==='driver'?'drivers':'companies';
    const cur=(state[key]||[]).find(x=>x&&x.id===saved.id);
    markFleetPushed(kind, cur||saved);
  }
  // 16.12: ответ по нашей машине подтвердил сохранённую версию — снимаем pending (если новее правки нет).
  if(kind==='vehicle'&&saved&&typeof pendingLocalVehicleIds!=='undefined'&&pendingLocalVehicleIds.has(String(saved.id))){
    const local=(state.vehicles||[]).find(x=>x&&String(x.id)===String(saved.id));
    if(local&&typeof armadaFleetItemSig==='function'&&armadaFleetItemSig('vehicle', local)===armadaFleetItemSig('vehicle', saved)){
      pendingLocalVehicleIds.delete(String(saved.id));
    }
  }
  persistLocalOnly();
  touchSyncServerOk();
}
async function upsertFleetEntityOnServer(kind, item){
  if(!item||!item.id) return { ok:false, err:'no_item' };
  if(kind==='vehicle') item=fleetVehicleBodyTypeForApi(item);
  bindFleetItemToAdminSpace(item);
  const spaceId=String(item.spaceId||'').trim();
  if(!spaceId) return { ok:false, err:'no_space_id', message:'Нет spaceId у записи парка' };
  const disabledErr=kind==='vehicle'?'vehicles_entity_disabled':kind==='driver'?'drivers_entity_disabled':'companies_entity_disabled';
  let expectedRev=item._entityRev!=null?Number(item._entityRev):null;
  const hasRev=expectedRev!=null&&!Number.isNaN(expectedRev);
  for(let attempt=0; attempt<4; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 350*attempt));
    let res, data, bodyKey;
    ({ res, data, bodyKey }=await patchFleetEntityPayload(kind, item, hasRev?expectedRev:null));
    if(res.status===404){
      ({ res, data, bodyKey }=await postFleetEntityPayload(kind, spaceId, item, null));
    }else if(res.status===409&&data&&data.error==='already_exists'){
      const rev=data.rev!=null?Number(data.rev):expectedRev;
      ({ res, data, bodyKey }=await patchFleetEntityPayload(kind, item, rev));
    }
    if(res.status===409&&data&&data.error==='rev_conflict'&&data.rev!=null){
      item._entityRev=Number(data.rev);
      expectedRev=item._entityRev;
      continue;
    }
    if(res.status===503&&data&&data.error===disabledErr){
      return { ok:false, fallbackLegacy:true, err:disabledErr };
    }
    if(!res.ok){
      if(res.status===403&&data.error==='space_mismatch'){
        return { ok:false, err:'space_mismatch', status:res.status, message:fleetSpaceMismatchUserMessage() };
      }
      const msg=data.message||data.error||(`HTTP ${res.status}`);
      return { ok:false, err:data.error||'fleet_failed', status:res.status, message:String(msg) };
    }
    await applyFleetApiResponse(kind, data);
    return { ok:true, rev:data.rev, dataEpoch:data.dataEpoch };
  }
  return { ok:false, err:'fleet_conflict', message:'Конфликт версии парка — обновите страницу' };
}
