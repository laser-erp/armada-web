/* Хранилище (store.js): localCacheScopeSpaceIds, stripSecretsFromLocalPayload, scopedLocalCacheSnapshot … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function localCacheScopeSpaceIds(){
  const ids=new Set();
  try{
    const jwtSid=decodeArmadaJwtPayload(armadaApiToken());
    if(jwtSid&&jwtSid.spaceId) ids.add(jwtSid.spaceId);
  }catch(_){}
  try{
    if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.spaceId) ids.add(currentAdmin.spaceId);
    if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.isSuper){
      (state.spaces||[]).forEach(s=>{ if(s&&s.id) ids.add(s.id); });
    }
  }catch(_){}
  try{
    const dSid=driverSessionScopeSpaceId();
    if(dSid) ids.add(dSid);
  }catch(_){}
  if(state.shift&&state.shift.spaceId) ids.add(state.shift.spaceId);
  return ids;
}
function stripSecretsFromLocalPayload(p){
  if(!p||typeof p!=='object') return p;
  const out=structuredClone(p);
  (out.admins||[]).forEach(a=>{ if(a) delete a.pin; });
  (out.drivers||[]).forEach(d=>{ if(d) delete d.pin; });
  if(out.settings&&typeof out.settings==='object'){
    const s={...out.settings};
    ['dadataToken','fnsToken','yandexMapsKey','smsApiKey','maxBotToken'].forEach(k=>{ if(s[k]) s[k]=''; });
    out.settings=s;
  }
  delete out.tenantMeta;
  return out;
}
function scopedLocalCacheSnapshot(){
  const full=snapshot();
  if(!armadaLocalCacheActive()) return full;
  const scopeIds=localCacheScopeSpaceIds();
  const scoped=stripSecretsFromLocalPayload(full);
  scoped.cacheVersion=1;
  scoped.cacheScope=[...scopeIds];
  if(scopeIds.size){
    const inScopeSid=(id)=>!!(id&&scopeIds.has(id));
    scoped.orders=(scoped.orders||[]).filter(o=>inScopeSid(o&&o.spaceId)||inScopeSid(o&&o.partnerSpaceId));
    scoped.shifts=(scoped.shifts||[]).filter(s=>inScopeSid(s&&s.spaceId));
    scoped.vehicles=(scoped.vehicles||[]).filter(v=>inScopeSid(v&&v.spaceId));
    scoped.drivers=(scoped.drivers||[]).filter(d=>inScopeSid(d&&d.spaceId));
    scoped.companies=(scoped.companies||[]).filter(c=>inScopeSid(c&&c.spaceId));
    scoped.contracts=(scoped.contracts||[]).filter(c=>inScopeSid(c&&c.spaceId));
    scoped.invoices=(scoped.invoices||[]).filter(i=>inScopeSid(i&&i.spaceId));
    if(scoped.docTemplates&&scoped.docTemplates.spaces){
      const sp={};
      scopeIds.forEach(sid=>{ if(scoped.docTemplates.spaces[sid]) sp[sid]=scoped.docTemplates.spaces[sid]; });
      scoped.docTemplates=Object.assign({}, scoped.docTemplates, { spaces:sp });
    }
    if(scoped.epdBySpace){
      const ep={};
      scopeIds.forEach(sid=>{ if(scoped.epdBySpace[sid]) ep[sid]=scoped.epdBySpace[sid]; });
      scoped.epdBySpace=ep;
    }
    if(!(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.isSuper)){
      scoped.spaces=(scoped.spaces||[]).filter(s=>inScopeSid(s&&s.id));
      scoped.admins=(scoped.admins||[]).filter(a=>inScopeSid(a&&a.spaceId));
      delete scoped.settings;
      delete scoped.finance;
      delete scoped.opsLog;
      delete scoped.marketingMax;
      delete scoped.marketingSocial;
    }
  }
  return scoped;
}
function writeLocalStorageSnapshot(){
  if(armadaLocalCacheActive()){
    armadaLocalStorageSetJson(LOCAL_CACHE_KEY, ()=>scopedLocalCacheSnapshot());
    try{ localStorage.removeItem(KEY); localStorage.removeItem(OLD_KEY); }catch(_){}
  }else{
    writeLocalStorageSnapshot();
  }
}
/** Запись JSON в localStorage с уплотнением при QuotaExceeded. */
function armadaLocalStorageSetJson(key, valueOrFactory){
  const build=typeof valueOrFactory==='function'?valueOrFactory:()=>valueOrFactory;
  let compactLevel=0;
  for(let attempt=0; attempt<5; attempt++){
    let data=build();
    if(compactLevel>0) data=compactPayloadForLocalStorage(data, {openShiftId:state.shift&&state.shift.id, level:compactLevel});
    const json=JSON.stringify(data);
    try{
      localStorage.setItem(key, json);
      if(compactLevel>0) console.warn('localStorage compact level', compactLevel, 'key', key);
      return {ok:true, compactLevel};
    }catch(err){
      if(!isQuotaExceededError(err)||attempt>=4){
        console.warn('localStorage set failed', key, err);
        return {ok:false, compactLevel, err};
      }
      compactLevel++;
      if(compactLevel===1){
        try{ localStorage.removeItem(OLD_KEY); }catch(_){}
      }
    }
  }
  return {ok:false, compactLevel};
}
function persistLocalOnly(){
  try{
    writeLocalStorageSnapshot();
    if(currentAdmin) saveAdminSession();
    if(typeof armadaSyncBroadcast==='function') armadaSyncBroadcast('local_save');
  }catch(err){ console.warn('local persist', err); }
}
