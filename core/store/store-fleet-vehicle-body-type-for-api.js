/* Хранилище (store.js): fleetVehicleBodyTypeForApi, fleetEntityCloneForApi, armadaApiSetDriverPin … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function fleetVehicleBodyTypeForApi(v){
  if(!v||typeof v!=='object') return v;
  let body=String(v.bodyTypeId||'').trim();
  if(!body&&v.catalogBenchmark&&String(v.catalogBenchmark.bodyTypeId||'').trim()){
    body=String(v.catalogBenchmark.bodyTypeId).trim();
  }
  if(!body) return v;
  if(body===v.bodyTypeId) return v;
  return Object.assign({}, v, { bodyTypeId:body });
}
function fleetEntityCloneForApi(item, kind){
  let src=item;
  if(kind==='vehicle') src=fleetVehicleBodyTypeForApi(item);
  const copy=structuredClone(src);
  delete copy._entityRev;
  if(kind==='driver') delete copy.pin;
  if(kind==='company'){
    delete copy.portalPin;
  }
  return copy;
}
async function armadaApiSetDriverPin(driverId, pin){
  if(!API_BASE||!driverId) return { ok:false, err:'no_driver' };
  const pinStr=String(pin||'').trim();
  if(pinStr.length<4) return { ok:false, err:'pin_too_short' };
  try{
    await ensureArmadaApiToken({});
    const res=await fetchArmadaApi('/auth/set-driver-pin', {
      method:'POST',
      headers:armadaApiJsonHeaders(),
      body:JSON.stringify({ driverId:String(driverId), pin:pinStr }),
    }, PATCH_TIMEOUT_MS, true);
    const data=await res.json().catch(()=>({}));
    if(res.ok) return { ok:true };
    const msg=data.message||data.error||(`HTTP ${res.status}`);
    return { ok:false, message:String(msg), err:data.error||'set_driver_pin_failed' };
  }catch(err){
    return { ok:false, message:err&&err.message?String(err.message):'Ошибка сети', err:'network' };
  }
}
/** №140: PIN портала заказчика — отдельной командой (карточка фирмы PIN на сервер не несёт). */
async function armadaApiSetCustomerPortalPin(companyId, pin){
  if(!API_BASE||!companyId) return { ok:false, err:'no_company' };
  const pinStr=String(pin||'').trim();
  if(!/^\d{4,8}$/.test(pinStr)) return { ok:false, err:'pin_bad' };
  try{
    await ensureArmadaApiToken({});
    const res=await fetchArmadaApi('/auth/set-customer-portal-pin', {
      method:'POST',
      headers:armadaApiJsonHeaders(),
      body:JSON.stringify({ companyId:String(companyId), pin:pinStr }),
    }, PATCH_TIMEOUT_MS, true);
    const data=await res.json().catch(()=>({}));
    if(res.ok) return { ok:true };
    const msg=data.message||data.error||(`HTTP ${res.status}`);
    return { ok:false, message:String(msg), err:data.error||'set_customer_pin_failed' };
  }catch(err){
    return { ok:false, message:err&&err.message?String(err.message):'Ошибка сети', err:'network' };
  }
}
async function armadaHydrateAdminTenantFromApi(spaceId){
  const sid=String(spaceId||'').trim();
  if(!API_BASE||!sid) return false;
  try{
    await ensureArmadaApiToken({});
    const headers=armadaApiJsonHeaders();
    const spRes=await fetchArmadaApi(`/spaces/${encodeURIComponent(sid)}`, { headers }, 20000, true);
    const spData=await spRes.json().catch(()=>({}));
    if(spRes.ok&&spData.space) applyTenantApiPayload(spData);
    const coRes=await fetchArmadaApi(`/spaces/${encodeURIComponent(sid)}/companies`, { headers }, 20000, true);
    const coData=await coRes.json().catch(()=>({}));
    if(coRes.ok&&Array.isArray(coData.companies)){
      const list=state.companies||(state.companies=[]);
      coData.companies.forEach(co=>{
        if(!co||!co.id) return;
        const i=list.findIndex(x=>x&&x.id===co.id);
        if(i>=0) list[i]={...list[i], ...co};
        else list.push(co);
      });
      const sp=(state.spaces||[]).find(s=>s&&s.id===sid);
      if(sp&&typeof ensureOwnCompanyForSpace==='function') ensureOwnCompanyForSpace(sp);
      persistLocalOnly();
    }
    return spRes.ok||coRes.ok;
  }catch(err){
    console.warn('hydrate admin tenant', err);
    return false;
  }
}
function armadaFleetItemSig(kind, item){
  if(!item||!item.id) return '';
  const copy=fleetEntityCloneForApi(item, kind);
  // 16.12: канонический JSON — entity API отдаёт data с другим порядком ключей, чем normalizeFleetVehicle.
  // Раньше из-за этого sig не совпадал, и каждый persist пере-PATCH-ил все машины (rev рос без правок).
  const json=typeof armadaStableJson==='function'?armadaStableJson(copy):JSON.stringify(copy);
  return `${kind}:${item.id}:${json}`;
}
function fleetNeedsPush(kind, item){
  const sig=armadaFleetItemSig(kind, item);
  if(!sig) return false;
  return armadaFleetPushedSig.get(sig.split(':')[1]+':'+kind)!==sig;
}
