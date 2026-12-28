/* Хранилище (store.js): armadaStateEtagGet, armadaStateEtagSet, armadaStateEtagClear … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
/* БАГИ №181: ETag привязан к режиму входа (суперадмин / кабинет) и к пользователю. Сменился режим (щит вкл/выкл)
   или пользователь — старый ETag не шлём: иначе сервер отвечает 304, а в памяти данные другого режима → «Пока нет заявок». */
function armadaStateEtagScope(){
  try{
    const sup=typeof armadaAdminIsSuperSession==='function'&&armadaAdminIsSuperSession();
    const who=(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id)||(typeof DRIVER!=='undefined'&&DRIVER)||'';
    return `${sup?'super':'tenant'}:${who}`;
  }catch(_){ return ''; }
}
function armadaStateEtagGet(){
  try{
    const scope=localStorage.getItem(ARMADA_STATE_ETAG_KEY+':scope')||'';
    if(scope!==armadaStateEtagScope()) return '';
    return localStorage.getItem(ARMADA_STATE_ETAG_KEY)||'';
  }catch(_){ return ''; }
}
function armadaStateEtagSet(v){
  try{
    if(v){
      localStorage.setItem(ARMADA_STATE_ETAG_KEY,String(v));
      localStorage.setItem(ARMADA_STATE_ETAG_KEY+':scope',armadaStateEtagScope());
    } else {
      localStorage.removeItem(ARMADA_STATE_ETAG_KEY);
      localStorage.removeItem(ARMADA_STATE_ETAG_KEY+':scope');
    }
  }catch(_){}
}
function armadaStateEtagClear(){
  armadaStateEtagSet('');
}
function armadaLocalStateHasData(){
  if(!state||typeof state!=='object') return false;
  if(Number(state.dataEpoch)>0) return true;
  return ['spaces','admins','orders','companies','drivers','vehicles','shifts'].some(
    k=>Array.isArray(state[k])&&state[k].length>0
  );
}
/** /v: у водителя нет в локальном state его компании (space) — не шлём If-None-Match,
 * чтобы сервер отдал полный /state со своим space/modules, а не 304 со старым кэшем. */
function armadaDriverOwnSpaceMissing(){
  try{
    if(typeof dedicatedEntryMode==='function'&&dedicatedEntryMode()!=='driver') return false;
    let sid='';
    if(typeof state!=='undefined'&&state&&state.shift&&state.shift.spaceId) sid=String(state.shift.spaceId);
    if(!sid&&typeof decodeArmadaJwtPayload==='function'){
      const tok=typeof armadaApiToken==='function'?armadaApiToken():'';
      const p=tok?decodeArmadaJwtPayload(tok):null;
      if(p&&p.spaceId) sid=String(p.spaceId);
    }
    if(!sid) return false;
    const list=(typeof state!=='undefined'&&state&&Array.isArray(state.spaces))?state.spaces:[];
    return !list.some(s=>s&&String(s.id)===sid);
  }catch(_){ return false; }
}
function armadaMaySendStateIfNoneMatch(){
  if(armadaDriverOwnSpaceMissing()) return false;
  if(typeof armadaAdminIsSuperSession==='function'&&armadaAdminIsSuperSession()) return false;
  if(armadaAdminCabinetSessionActive()&&!armadaAdminJwtMatchesSession()) return false;
  return !!(pbRecordId && armadaLocalStateHasData());
}
function armadaCaptureStateEtagFromResponse(res){
  if(!res||typeof res.headers?.get!=='function') return;
  const etag=res.headers.get('ETag');
  if(etag) armadaStateEtagSet(etag);
}
async function fetchServerStateFromApi(timeoutMs){
  if(typeof armadaTryFetchSuperScopedState==='function'){
    try{
      const superRec=await armadaTryFetchSuperScopedState(timeoutMs);
      if(superRec!==undefined) return superRec;
    }catch(err){
      console.warn('super scoped state', err);
    }
  }
  const headers=armadaApiJsonHeaders();
  if(armadaMaySendStateIfNoneMatch()){
    const cachedEtag=armadaStateEtagGet();
    if(cachedEtag) headers['If-None-Match']=cachedEtag;
  }
  const res=await fetchArmadaApi('/state', { headers }, timeoutMs);
  if(res.status===429){
    let retryAfterMs=0;
    try{
      const ra=res.headers.get('Retry-After');
      const n=ra?Number(ra):0;
      if(Number.isFinite(n)&&n>0) retryAfterMs=Math.round(n*1000);
    }catch(_){}
    const err=new Error('rate_limited');
    err.httpStatus=429;
    err.retryAfterMs=retryAfterMs;
    throw err;
  }
  if(res.status===304){
    armadaCaptureStateEtagFromResponse(res);
    touchSyncServerOk();
    return { id:pbRecordId, unchanged:true, viaApi:true };
  }
  const data=await res.json().catch(()=>({}));
  // №182: 401 — срок входа истёк; показать, что делать (иначе кабинет молча живёт на старых данных)
  if(res.status===401&&typeof armadaHandleSessionExpired==='function') armadaHandleSessionExpired();
  if(!res.ok) throw new Error(data.error||data.message||'API state '+res.status);
  if(typeof armadaHideSessionExpiredNotice==='function') armadaHideSessionExpiredNotice();
  armadaCaptureStateEtagFromResponse(res);
  const rec=data.record;
  const payload=(rec&&rec.payload!=null)?rec.payload:data.payload;
  const id=(rec&&rec.id!=null)?rec.id:(data.recordId||null);
  if(!payload) return null;
  touchSyncServerOk();
  // 17.12 P0: супер-режим может прийти и обычным /state (fallback, если /admin/super/hub недоступен):
  // сервер помечает X-State-Scope: super-hub и отдаёт hub-срез. Помечаем superScope, чтобы
  // initCloudSync/pullRemoteUpdates/reconcileBeforePush не применяли его как полный state.
  let stateScope='';
  try{ stateScope=String(res.headers?.get?.('X-State-Scope')||''); }catch(_){}
  const superScoped=/^super-/.test(stateScope)||!!(payload&&payload.superHub&&payload.superHub.mode);
  return { id, payload, viaApi:true, ...(superScoped?{superScope:true}:{}) };
}
async function fetchServerStateFromPb(timeoutMs){
  const filter=encodeURIComponent("key='main'");
  const res=await fetchWithTimeout(`${PB_BASE}/api/collections/app_state/records?filter=${filter}&perPage=1`, {}, timeoutMs);
  if(!res.ok) throw new Error('Не удалось загрузить базу ('+res.status+')');
  const data=await res.json();
  return (data.items&&data.items[0])||null;
}
function armadaCustomerPortalActive(){
  try{
    if(globalThis.ARMADA_CUSTOMER_PORTAL_ACTIVE) return true;
    if(typeof document!=='undefined' && document.querySelector('#customer-portal.show')) return true;
    const p=(location.pathname||'').toLowerCase();
    if(/\/(z)(\/|$)/.test(p)) return true;
  }catch(_){}
  return false;
}
/** Кабинет /o/ (JWT owner_driver) — не ходить в PocketBase при сбое API (403). */
function armadaOwnerDriverCabinetActive(){
  try{
    if(typeof isOwnerDriverCabinetActive==='function' && isOwnerDriverCabinetActive()) return true;
    const p=(location.pathname||'').toLowerCase();
    if(/^\/o(?:\/|$)/.test(p)) return true;
    if(typeof armadaApiTokenRole==='function' && armadaApiTokenRole()==='owner_driver') return true;
  }catch(_){}
  return false;
}
