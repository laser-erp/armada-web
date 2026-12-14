/* Хранилище (store.js): rememberArmadaApiAuthOpts, decodeArmadaJwtPayload, armadaApiTokenExpiredOrSoon … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function rememberArmadaApiAuthOpts(opts){
  const o=opts||{};
  if(o.pin!=null) armadaApiAuthRetryOpts.pin=o.pin;
  if(o.meta!=null) armadaApiAuthRetryOpts.meta=o.meta;
}
function decodeArmadaJwtPayload(token){
  try{
    const parts=String(token||'').split('.');
    if(parts.length!==3) return null;
    let b64=parts[1].replace(/-/g,'+').replace(/_/g,'/');
    const pad=b64.length%4;
    if(pad) b64+='='.repeat(4-pad);
    if(typeof atob!=='function') return null;
    const json=atob(b64);
    return JSON.parse(json);
  }catch(_){ return null; }
}
function armadaApiTokenExpiredOrSoon(token, skewSec){
  const sk=skewSec==null?60:Number(skewSec)||0;
  const p=decodeArmadaJwtPayload(token);
  if(!p||p.exp==null) return false;
  const now=Math.floor(Date.now()/1000);
  return now>=(Number(p.exp)-sk);
}
function armadaApiTokenUsable(){
  const t=armadaApiToken();
  if(!t) return false;
  if(armadaApiTokenExpiredOrSoon(t)) return false;
  return true;
}
function armadaApiTokenRole(){
  const roleFromJwt=armadaApiRoleTokenRole();
  if(armadaAdminCabinetSessionActive()){
    if(roleFromJwt==='owner_driver') return 'owner_driver';
    if(roleFromJwt==='admin'&&armadaAdminJwtMatchesSession()) return 'admin';
    return 'admin';
  }
  if(roleFromJwt && roleFromJwt!=='sync') return roleFromJwt;
  const syncTok=armadaApiSyncToken();
  if(syncTok&&!armadaApiTokenExpiredOrSoon(syncTok)){
    const p=decodeArmadaJwtPayload(syncTok);
    return p&&String(p.role||'').trim()||'';
  }
  return roleFromJwt||'';
}
function armadaApiOptsWantSync(o){
  if(!o||typeof o!=='object') return false;
  const role=String((o.meta&&o.meta.role)||'').trim();
  if(role==='sync') return true;
  if(String(o.pin||'').trim()==='sync'&&!role) return true;
  return false;
}
/** ФИО водителя: driver.js пишет globalThis.DRIVER, в store.js — отдельный let DRIVER. */
function armadaDriverSessionName(){
  try{
    const g=typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:null);
    const fromGlobal=g&&String(g.DRIVER||'').trim();
    if(fromGlobal) return fromGlobal;
    if(typeof DRIVER!=='undefined'&&String(DRIVER||'').trim()) return String(DRIVER).trim();
  }catch(_){}
  return '';
}
/** Водительский кабинет: PATCH /state недоступен с sync-токеном. */
/** F5 на /v/: JWT водителя и localStorage сессии есть, UI ещё не восстановлен. */
function armadaDriverPendingSessionRestore(){
  if(typeof dedicatedEntryMode==='function'&&dedicatedEntryMode()!=='driver') return false;
  try{
    const raw=localStorage.getItem(DRIVER_SESSION_KEY);
    if(!raw) return false;
    const p=JSON.parse(raw);
    return !!(p&&(p.name||p.id));
  }catch(_){ return false; }
}
function armadaDriverWriteSessionActive(){
  if(armadaDriverSessionName()) return true;
  if(armadaDriverPendingSessionRestore()) return true;
  if(state.shift&&!state.shift.endedAt) return true;
  try{
    if(typeof document!=='undefined'&&document.querySelector&&document.querySelector('#driver.show')) return true;
  }catch(_){}
  return false;
}
function armadaApiKeepDriverTokenOverSync(opts){
  if(!armadaApiOptsWantSync(opts||{})) return false;
  return armadaApiPreserveDriverJwtInCabinet();
}
/** JWT водителя/админа в кабинете /v — не сбрасывать на sync (push ЕТО, 401-retry). */
function armadaApiPreserveDriverJwtInCabinet(){
  if(!armadaDriverWriteSessionActive()) return false;
  if(!armadaApiRoleTokenUsable()) return false;
  const role=armadaApiRoleTokenRole();
  return role==='driver'||role==='admin'||role==='owner_driver';
}
/** Ответ GET /state по sync-токену (только epoch/seq, без orders/shifts). */
function armadaRemotePayloadIsLoginBootstrap(p){
  if(!p||typeof p!=='object') return false;
  if(Object.prototype.hasOwnProperty.call(p,'orders')) return false;
  if(Array.isArray(p.shifts)&&p.shifts.length) return false;
  if(p.finance!=null) return false;
  return true;
}
function armadaInitAuthorization(init){
  const prev=(init&&init.headers)||{};
  if(typeof prev.get==='function') return String(prev.get('Authorization')||prev.get('authorization')||'');
  return String(prev.Authorization||prev.authorization||'');
}
function armadaBearerUsesToken(bearer, token){
  if(!bearer||!token) return false;
  const t=String(token).trim();
  const b=String(bearer).trim();
  return b===`Bearer ${t}`||b.endsWith(t);
}
/** Запрос к API_BASE с однократным перелогином при 401. */
async function fetchArmadaApi(path, init, timeoutMs, _did401Retry){
  if(!API_BASE) throw new Error('API не настроен');
  const url=path.startsWith('http')?path:`${API_BASE}${path.startsWith('/')?path:'/'+path}`;
  const res=await fetchWithTimeout(url, init, timeoutMs);
  if(res.status!==401||_did401Retry) return res;
  const bearer=armadaInitAuthorization(init);
  const roleTok=armadaApiRoleToken();
  const role=armadaApiRoleTokenRole();
  const method=String((init&&init.method)||'GET').toUpperCase();
  if(method==='PATCH'&&roleTok&&role==='driver'&&armadaBearerUsesToken(bearer, roleTok)){
    setArmadaApiRoleToken('');
    try{
      if(typeof clearDriverSession==='function') clearDriverSession();
      if(typeof show==='function') show('driver-login');
    }catch(_){}
    return res;
  }
  if(armadaApiPreserveDriverJwtInCabinet()) return res;
  if(armadaApiRoleTokenUsable()){
    const rr=armadaApiRoleTokenRole();
    if(rr==='driver'||rr==='admin') return res;
  }
  setArmadaApiSyncToken('');
  const ro=armadaApiAuthRetryOpts||{ pin:'sync', meta:{ role:'sync' } };
  const ok=await ensureArmadaApiToken({ pin:ro.pin||'sync', meta:ro.meta||{ role:'sync' } });
  if(!ok) return res;
  const h=armadaApiJsonHeaders();
  const prev=(init&&init.headers)||{};
  if(prev['Content-Type']) h['Content-Type']=prev['Content-Type'];
  if(prev.Accept) h.Accept=prev.Accept;
  const init2={ ...init, headers:h };
  return fetchWithTimeout(url, init2, timeoutMs);
}
function armadaPathIsDriverEntry(){
  try{
    const p=(location.pathname||'').toLowerCase();
    return /^\/v(?:\/|$)/.test(p)||/\/invite\.html$/i.test(p);
  }catch(_){ return false; }
}
function armadaAdminTenantSpaceId(){
  try{
    const jwtPr=typeof armadaVerifiedAdminJwtPrincipal==='function'?armadaVerifiedAdminJwtPrincipal():null;
    if(jwtPr&&!jwtPr.isSuper&&jwtPr.spaceId) return String(jwtPr.spaceId).trim();
    if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.spaceId&&!currentAdmin.isSuper){
      return String(currentAdmin.spaceId).trim();
    }
    const t=armadaApiRoleToken();
    if(t){
      const pr=decodeArmadaJwtPayload(t);
      if(pr&&String(pr.role||'')==='admin'&&!pr.isSuper&&pr.spaceId) return String(pr.spaceId).trim();
    }
  }catch(_){}
  return '';
}
