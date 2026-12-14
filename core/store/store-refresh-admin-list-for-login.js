/* Хранилище (store.js): refreshAdminListForLogin, refreshAuthFromServer, adminArmadaApiLoginCandidates … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
async function refreshAdminListForLogin(){
  if(typeof API_BASE!=='string'||!API_BASE) return true;
  if(!refreshAdminListForLoginInflight){
    refreshAdminListForLoginInflight=(async ()=>{
      if(typeof ensureArmadaApiToken==='function'){
        await ensureArmadaApiToken({ pin:'sync', meta:{ role:'sync' } }).catch(()=>false);
      }
      return true;
    })().finally(()=>{ refreshAdminListForLoginInflight=null; });
  }
  await refreshAdminListForLoginInflight;
  return true;
}
async function refreshAuthFromServer(opts){
  if(navigator.onLine===false || typeof fetchServerState!=='function') return false;
  const o=opts&&typeof opts==='object'?opts:{pin:'sync', meta:{role:'sync'}};
  const timeoutMs=o.timeoutMs!=null?Number(o.timeoutMs):3500;
  const fetchOpts={pin:o.pin||'sync', meta:o.meta||{role:'sync'}};
  try{
    const rec=await fetchServerState(timeoutMs, fetchOpts);
    if(!rec) return false;
    if(rec.unchanged) return armadaLocalStateHasData();
    if(!rec.payload) return false;
    pbRecordId=rec.id;
    mergeLoginCatalogFromRemote(rec.payload);
    if(typeof mergeAdminAuthFromRemote==='function'){
      mergeAdminAuthFromRemote(rec.payload, {remoteWinsAuth:true});
    }
    if(typeof migrateSpaces==='function') migrateSpaces();
    if(typeof migrateDriverPins==='function') migrateDriverPins();
    if(typeof migrateAdmins==='function') migrateAdmins();
    persistLocalOnly();
    return true;
  }catch(_){
    return false;
  }
}
/** Логины для verify-admin: телефон, ИНН space/фирмы (на staging диспетчер Армады часто входит по ИНН). */
function adminArmadaApiLoginCandidates(admRec){
  const out=[];
  const pushUnique=(v)=>{
    const s=String(v||'').trim();
    if(!s) return;
    if(!out.some((x)=>x===s)) out.push(s);
  };
  if(!admRec) return out;
  const loginBy=String(admRec.loginBy||'').toLowerCase();
  const inn=admRec.inn!=null?String(admRec.inn).replace(/\D/g,''):'';
  if(loginBy==='inn'&&inn) pushUnique(inn);
  if(admRec.phone){
    if(typeof formatPhone==='function') pushUnique(formatPhone(admRec.phone));
    else pushUnique(String(admRec.phone).replace(/\D/g,'').slice(-10));
  }
  if(inn) pushUnique(inn);
  try{
    const co=typeof findArmadaLogistCompany==='function'?findArmadaLogistCompany():null;
    if(co&&co.inn) pushUnique(String(co.inn).replace(/\D/g,''));
    const spId=co&&co.spaceId||admRec.spaceId;
    if(spId){
      const sp=(state.spaces||[]).find(s=>s&&s.id===spId);
      if(sp&&sp.inn) pushUnique(String(sp.inn).replace(/\D/g,''));
    }
  }catch(_){}
  return out.filter(Boolean);
}
async function armadaApiVerifyAdminSession(pin){
  if(!pin||typeof armadaApiVerifyAdmin!=='function') return false;
  if(typeof currentAdmin==='undefined'||!currentAdmin||!currentAdmin.id) return false;
  const admRec=(state.admins||[]).find(a=>a&&a.id===currentAdmin.id);
  if(!admRec) return false;
  for(const login of adminArmadaApiLoginCandidates(admRec)){
    await armadaApiVerifyAdmin(login, pin);
    if(armadaApiTokenRole()==='admin'&&armadaAdminJwtMatchesSession()) return true;
  }
  return false;
}
async function ensureArmadaApiToken(opts){
  if(!API_BASE) return false;
  const o=opts||{};
  const wantSync=armadaApiOptsWantSync(o);
  if(armadaApiKeepDriverTokenOverSync(o)) return true;
  if(armadaApiPreserveDriverJwtInCabinet()) return true;
  rememberArmadaApiAuthOpts(o);
  if(wantSync){
    if(armadaApiSyncTokenUsable()) return true;
    setArmadaApiSyncToken('');
    if(typeof armadaApiLogin!=='function') return false;
    const token=await armadaApiLogin(o.pin||'sync', o.meta||{role:'sync'});
    return !!token;
  }
  if(armadaApiRoleTokenUsable()){
    const rr=armadaApiRoleTokenRole();
    if(rr&&rr!=='sync'){
      if(armadaAdminCabinetSessionActive()&&!armadaAdminJwtMatchesSession()){
        if(typeof syncAdminSessionFromRoleJwt==='function'&&syncAdminSessionFromRoleJwt()&&armadaAdminJwtMatchesSession()){
          return true;
        }
        if(typeof armadaApiRefreshRoleJwt==='function'&&await armadaApiRefreshRoleJwt()&&armadaAdminJwtMatchesSession()){
          return true;
        }
        setArmadaApiRoleToken('');
        armadaStateEtagClear();
      }else{
        if(armadaAdminCabinetSessionActive()&&armadaApiTokenExpiredOrSoon(armadaApiRoleToken(), 600)){
          if(typeof armadaApiRefreshRoleJwt==='function') await armadaApiRefreshRoleJwt();
        }
        return true;
      }
    }
  }
  const adminCabActive=armadaAdminCabinetSessionActive();
  const portalWrite=!adminCabActive&&(
    armadaCustomerPortalActive()
    ||(function(){ try{ return typeof currentCustomer!=='undefined'&&currentCustomer; }catch(_){ return false; } })()
  );
  if(portalWrite && typeof ensureCustomerPortalApiToken==='function'){
    const custOk=await ensureCustomerPortalApiToken();
    if(custOk) return true;
    if(armadaApiTokenRole()==='customer') return true;
    return false;
  }
  if(adminCabActive){
    const ro=armadaApiAuthRetryOpts||{};
    let pin=String(ro.pin||o.pin||'').trim();
    if(!pin||pin==='sync'){
      try{
        const sp=String(sessionStorage.getItem('armada_admin_signup_pin_v1')||'').trim();
        if(sp) pin=sp;
      }catch(_){}
    }
    if(pin&&pin!=='sync'&&typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id){
      if(typeof rememberArmadaApiAuthOpts==='function'){
        rememberArmadaApiAuthOpts({ pin, meta:{ role:'admin', id:currentAdmin.id, spaceId:currentAdmin.spaceId||null } });
      }
      if(await armadaApiVerifyAdminSession(pin)){
        try{ sessionStorage.removeItem('armada_admin_signup_pin_v1'); }catch(_){}
        return true;
      }
    }
    if(typeof armadaApiRefreshRoleJwt==='function'&&await armadaApiRefreshRoleJwt()) return true;
    if(typeof armadaApiLogin==='function'&&ro.meta&&ro.meta.role==='sync'&&pin){
      const token=await armadaApiLogin(pin, ro.meta||{role:'sync'});
      if(token) return true;
    }
    return false;
  }
  if(armadaApiSyncTokenUsable()) return true;
  setArmadaApiSyncToken('');
  if(typeof armadaApiLogin!=='function') return false;
  const token=await armadaApiLogin(o.pin||'sync', o.meta||{role:'sync'});
  return !!token;
}
async function armadaApiRefreshRoleJwt(){
  if(!API_BASE) return false;
  const role=armadaApiRoleTokenRole();
  if(!role||role==='sync') return false;
  const t=armadaApiRoleToken();
  if(!t||armadaApiTokenExpiredOrSoon(t, 120)) return false;
  try{
    const res=await fetchWithTimeout(`${API_BASE}/auth/refresh-role`, {
      method:'POST',
      headers:armadaApiJsonHeaders(),
    }, 10000);
    const data=await res.json().catch(()=>({}));
    if(res.ok&&data.token){
      setArmadaApiRoleToken(data.token);
      return true;
    }
  }catch(err){ console.warn('armada-api refresh-role', err); }
  return false;
}
