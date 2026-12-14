/* Хранилище (store.js): migrateArmadaApiTokenStorage, armadaApiRoleToken, armadaJwtSuperElevatedPayload … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function migrateArmadaApiTokenStorage(){
  if(armadaApiTokenStorageMigrated) return;
  armadaApiTokenStorageMigrated=true;
  try{
    const legacy=localStorage.getItem(ARMADA_API_TOKEN_KEY)||'';
    if(!legacy) return;
    const role=String((decodeArmadaJwtPayload(legacy)||{}).role||'').trim();
    if(role==='sync'){
      if(!localStorage.getItem(ARMADA_API_SYNC_TOKEN_KEY)) localStorage.setItem(ARMADA_API_SYNC_TOKEN_KEY, legacy);
    }else if(role){
      if(!localStorage.getItem(ARMADA_API_ROLE_TOKEN_KEY)) localStorage.setItem(ARMADA_API_ROLE_TOKEN_KEY, legacy);
    }
    localStorage.removeItem(ARMADA_API_TOKEN_KEY);
  }catch(_){}
}
/* №187 (Евгений 09.11 «ок»): вход — отдельно для каждого кабинета (/a /v /o /z). Раньше одна запись на весь сайт:
   вкладка логиста /a подменяла вход водителя во вкладке /v, и закрытие смены не уходило на сервер.
   Общая запись (ARMADA_API_ROLE_TOKEN_KEY) остаётся для регистрации/главной; кабинет берёт её, только если роль его. */
const ARMADA_ROLE_TOKEN_SCOPE_ROLES={ a:['admin','owner_driver'], v:['driver'], o:['owner_driver'], z:['customer'] };
function armadaRoleTokenCabinetScope(){
  try{
    const m=String((typeof location!=='undefined'&&location.pathname)||'').match(/^\/(a|v|o|z)(\/|$)/);
    return m?m[1]:'';
  }catch(_){ return ''; }
}
function armadaRoleTokenFitsScope(token, scope){
  const role=String((decodeArmadaJwtPayload(token)||{}).role||'').trim();
  return !!role&&(ARMADA_ROLE_TOKEN_SCOPE_ROLES[scope]||[]).includes(role);
}
function armadaApiRoleToken(){
  migrateArmadaApiTokenStorage();
  try{
    const scope=armadaRoleTokenCabinetScope();
    if(!scope) return localStorage.getItem(ARMADA_API_ROLE_TOKEN_KEY)||'';
    const own=localStorage.getItem(ARMADA_API_ROLE_TOKEN_KEY+':'+scope)||'';
    if(own) return own;
    const shared=localStorage.getItem(ARMADA_API_ROLE_TOKEN_KEY)||'';
    if(shared&&armadaRoleTokenFitsScope(shared, scope)){
      localStorage.setItem(ARMADA_API_ROLE_TOKEN_KEY+':'+scope, shared);
      return shared;
    }
    return '';
  }catch(_){ return ''; }
}
function armadaJwtSuperElevatedPayload(p){
  if(!p||String(p.role||'').trim()!=='admin'||!p.isSuper) return false;
  const until=Number(p.superUntil||0);
  const now=Math.floor(Date.now()/1000);
  if(until>0) return until>now;
  if(p.superCapable===undefined) return true;
  return false;
}
function armadaJwtAdminPrincipal(p){
  if(!p||String(p.role||'').trim()!=='admin') return null;
  return {
    adminId:String(p.adminId||p.sub||'').trim(),
    isSuper:armadaJwtSuperElevatedPayload(p),
    superCapable:!!p.superCapable,
    superUntil:p.superUntil!=null?Number(p.superUntil):null,
  };
}
/** JWT admin должен совпадать с currentAdmin — иначе GET /state отдаёт чужой кабинет. */
function armadaAdminJwtMatchesSession(){
  try{
    if(typeof currentAdmin==='undefined'||!currentAdmin||!currentAdmin.id) return true;
    const t=armadaApiRoleToken();
    if(!t||armadaApiTokenExpiredOrSoon(t)) return false;
    const pr=armadaJwtAdminPrincipal(decodeArmadaJwtPayload(t));
    if(!pr||!pr.adminId) return false;
    if(typeof armadaRolePreviewJwtSessionOk==='function'){
      if(!armadaRolePreviewJwtSessionOk()) return false;
    }else{
      if(pr.adminId!==currentAdmin.id) return false;
      if(!!currentAdmin.isSuper!==!!pr.isSuper) return false;
    }
    return true;
  }catch(_){ return true; }
}
function armadaAdminCabinetSessionActive(){
  try{
    if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id) return true;
    if(typeof document!=='undefined'&&document.querySelector&&document.querySelector('#admin.show')) return true;
  }catch(_){}
  return false;
}
function setArmadaApiRoleToken(token){
  migrateArmadaApiTokenStorage();
  try{
    const prev=armadaApiRoleToken();
    if(token){
      const prevA=armadaJwtAdminPrincipal(decodeArmadaJwtPayload(prev));
      const nextA=armadaJwtAdminPrincipal(decodeArmadaJwtPayload(token));
      if(prevA&&nextA&&(prevA.adminId!==nextA.adminId||prevA.isSuper!==nextA.isSuper||decodeArmadaJwtPayload(prev)?.spaceId!==decodeArmadaJwtPayload(token)?.spaceId)) armadaStateEtagClear();
      const scope=armadaRoleTokenCabinetScope();
      if(scope) localStorage.setItem(ARMADA_API_ROLE_TOKEN_KEY+':'+scope, token);
      localStorage.setItem(ARMADA_API_ROLE_TOKEN_KEY, token); // общая — для регистрации/главной (guest-landing-redirect)
    }else{
      const scope=armadaRoleTokenCabinetScope();
      if(scope){
        localStorage.removeItem(ARMADA_API_ROLE_TOKEN_KEY+':'+scope);
        // общую убрать, только если там вход этого кабинета — выход водителя не выкидывает логиста в другой вкладке
        const shared=localStorage.getItem(ARMADA_API_ROLE_TOKEN_KEY)||'';
        if(!shared||armadaRoleTokenFitsScope(shared, scope)) localStorage.removeItem(ARMADA_API_ROLE_TOKEN_KEY);
      }else localStorage.removeItem(ARMADA_API_ROLE_TOKEN_KEY);
      armadaStateEtagClear();
    }
  }catch(_){}
}
function armadaApiSyncToken(){
  migrateArmadaApiTokenStorage();
  try{ return localStorage.getItem(ARMADA_API_SYNC_TOKEN_KEY)||''; }catch(_){ return ''; }
}
function setArmadaApiSyncToken(token){
  migrateArmadaApiTokenStorage();
  try{
    if(token) localStorage.setItem(ARMADA_API_SYNC_TOKEN_KEY, token);
    else localStorage.removeItem(ARMADA_API_SYNC_TOKEN_KEY);
  }catch(_){}
}
function armadaApiRoleTokenRole(){
  const t=armadaApiRoleToken();
  if(!t||armadaApiTokenExpiredOrSoon(t)) return '';
  const p=decodeArmadaJwtPayload(t);
  return p&&String(p.role||'').trim()||'';
}
function armadaApiRoleTokenUsable(){
  const t=armadaApiRoleToken();
  return !!t&&!armadaApiTokenExpiredOrSoon(t);
}
function armadaApiSyncTokenUsable(){
  const t=armadaApiSyncToken();
  return !!t&&!armadaApiTokenExpiredOrSoon(t);
}
/** Bearer для API: JWT роли (запись), иначе sync (только чтение). */
function armadaApiToken(){
  migrateArmadaApiTokenStorage();
  const roleTok=armadaApiRoleToken();
  const roleUsable=roleTok&&!armadaApiTokenExpiredOrSoon(roleTok);
  const adminCab=armadaAdminCabinetSessionActive();
  if(roleUsable){
    if(!adminCab||armadaAdminJwtMatchesSession()) return roleTok;
  }
  if(adminCab) return '';
  const syncTok=armadaApiSyncToken();
  if(syncTok&&!armadaApiTokenExpiredOrSoon(syncTok)) return syncTok;
  return roleTok||syncTok||'';
}
function setArmadaApiToken(token){
  migrateArmadaApiTokenStorage();
  if(!token){
    setArmadaApiRoleToken('');
    armadaStateEtagClear();
    return;
  }
  const role=String((decodeArmadaJwtPayload(token)||{}).role||'').trim();
  if(role==='sync') setArmadaApiSyncToken(token);
  else setArmadaApiRoleToken(token);
}
function armadaApiJsonHeaders(){
  const h={ Accept:'application/json', 'Content-Type':'application/json' };
  const t=armadaApiToken();
  if(t) h.Authorization='Bearer '+t;
  return h;
}
/** PATCH /state и прочая запись — Bearer как у armadaApiToken (не sync при кабинете логиста). */
function armadaApiJsonHeadersForWrite(){
  const h={ Accept:'application/json', 'Content-Type':'application/json' };
  const t=armadaApiToken();
  if(t) h.Authorization='Bearer '+t;
  return h;
}
