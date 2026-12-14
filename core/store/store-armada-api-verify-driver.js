/* Хранилище (store.js): armadaApiVerifyDriver, armadaApiVerifyOwnerDriver, portalScopeForApi … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
async function armadaApiVerifyDriver(phone, pin, driverId){
  if(!API_BASE || !phone || !pin) return null;
  if(armadaApiVerifyDriverUnsupported) return null;
  try{
    const body={ phone, pin };
    if(driverId) body.driverId=driverId;
    const res=await fetchWithTimeout(`${API_BASE}/auth/verify-driver`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json', Accept:'application/json' },
      body:JSON.stringify(body)
    }, 12000);
    if(res.status===404){
      armadaApiVerifyDriverUnsupported=true;
      return null;
    }
    const data=await res.json().catch(()=>({}));
    if(res.ok && data.token){
      setArmadaApiToken(data.token);
      return data;
    }
    if(res.status===409 && Array.isArray(data.drivers)){
      return { __verifyFail:true, status:409, error:'ambiguous', drivers:data.drivers };
    }
    return { __verifyFail:true, status:res.status, error:String(data.error||'').trim() };
  }catch(err){ console.warn('armada-api verify-driver', err); }
  return null;
}
async function armadaApiVerifyOwnerDriver(phone, pin){
  if(!API_BASE || !phone || !pin) return null;
  try{
    const res=await fetchWithTimeout(`${API_BASE}/auth/verify-owner-driver`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json', Accept:'application/json' },
      body:JSON.stringify({ phone, pin })
    }, 12000);
    const data=await res.json().catch(()=>({}));
    if(res.ok && data.token){
      if(typeof setArmadaApiRoleToken==='function') setArmadaApiRoleToken(data.token);
      else setArmadaApiToken(data.token);
      return data;
    }
    return { __verifyFail:true, status:res.status, error:String(data.error||'').trim() };
  }catch(err){ console.warn('armada-api verify-owner-driver', err); }
  return null;
}
function portalScopeForApi(){
  try{
    const raw=typeof getPortalScope==='function'?getPortalScope():null;
    return typeof resolvePortalScope==='function'?resolvePortalScope(raw):raw;
  }catch(_){ return null; }
}
async function armadaApiVerifyCustomerSession(scope){
  if(!API_BASE) return { ok:false, error:'no_api' };
  let token=typeof armadaApiRoleToken==='function'?armadaApiRoleToken():'';
  const tokenBad=!token
    ||(typeof armadaApiTokenExpiredOrSoon==='function'&&armadaApiTokenExpiredOrSoon(token))
    ||(typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()!=='customer');
  if(tokenBad&&typeof ensureCustomerPortalApiToken==='function'){
    const got=await ensureCustomerPortalApiToken();
    if(!got) return { ok:false, error:'no_token' };
    token=typeof armadaApiRoleToken==='function'?armadaApiRoleToken():'';
  }
  if(!token||typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()!=='customer'){
    return { ok:false, error:'no_token' };
  }
  try{
    const body={};
    const sc=scope!=null?scope:portalScopeForApi();
    if(sc) body.scope=sc;
    const res=await fetchWithTimeout(`${API_BASE}/auth/verify-customer-session`, {
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        Accept:'application/json',
        Authorization:`Bearer ${token}`,
      },
      body:JSON.stringify(body),
    }, 12000);
    const data=await res.json().catch(()=>({}));
    if(res.ok&&data.ok) return { ok:true, company:data.company||data.customer||null };
    const err=String(data.error||'').trim()||'verify_failed';
    return { ok:false, error:err, status:res.status, scopeMismatch:err==='portal_scope_mismatch'||res.status===403 };
  }catch(e){
    return { ok:false, error:'network', message:String(e&&e.message||e) };
  }
}
async function armadaApiVerifyCustomer(phone, pin, scope){
  if(!API_BASE || !phone || !pin) return null;
  try{
    const body={ phone, pin };
    if(scope) body.scope=scope;
    const res=await fetchWithTimeout(`${API_BASE}/auth/verify-customer`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json', Accept:'application/json' },
      body:JSON.stringify(body)
    }, 12000);
    const data=await res.json().catch(()=>({}));
    if(res.ok && data.token){
      setArmadaApiToken(data.token);
      return data;
    }
    if(res.status===429) return {__verifyFail:true, status:429, error:'rate_limited'};
    return {__verifyFail:true, status:res.status, error:String(data.error||data.message||'').trim()};
  }catch(err){
    console.warn('armada-api verify-customer', err);
    return {__verifyFail:true, status:0, error:'timeout'};
  }
}
/** JWT заказчика для PATCH /state (sync-токен только читает, заявки не сохраняет). */
async function ensureCustomerPortalApiToken(){
  if(!API_BASE || typeof armadaApiVerifyCustomer!=='function') return false;
  if(!armadaCustomerPortalActive()) return false;
  let cust=null;
  try{
    if(typeof currentCustomer!=='undefined' && currentCustomer) cust=currentCustomer;
  }catch(_){}
  if(!cust||!cust.companyId) return false;
  if(armadaApiTokenUsable() && armadaApiTokenRole()==='customer') return true;
  const co=typeof findCompanyById==='function'?findCompanyById(cust.companyId):null;
  if(!co||!co.portalEnabled) return false;
  const phone=typeof formatPhone==='function'?formatPhone(cust.phone||co.portalPhone||''):String(cust.phone||co.portalPhone||'').trim();
  const pin=String(co.portalPin||'').trim();
  if(!phone||pin.length<4) return false;
  const scope=typeof getPortalScope==='function'?getPortalScope():null;
  const verified=await armadaApiVerifyCustomer(phone, pin, scope);
  return !!(verified && verified.token);
}
/** Ручное «Обновить» в портале: true только после успешного чтения state с сервера. */
async function armadaManualServerRefresh(reason, timeoutMs){
  if(navigator.onLine===false) return false;
  if(typeof fetchServerState!=='function') return false;
  try{
    const rec=await fetchServerState(timeoutMs||10000);
    if(rec&&rec.unchanged){ touchSyncServerOk(); return true; }
    if(!rec||!rec.payload) return false;
    pbRecordId=rec.id;
    touchSyncServerOk();
    if(typeof pullRemoteUpdates==='function') await pullRemoteUpdates(reason||'manual-refresh');
    return true;
  }catch(_){
    return false;
  }
}
async function fetchArmadaApiHealth(timeoutMs){
  if(!API_BASE) return null;
  try{
    const res=await fetchWithTimeout(`${API_BASE}/health`, { headers:{ Accept:'application/json' } }, timeoutMs||6000);
    const data=await res.json().catch(()=>null);
    return res.ok&&data?data:null;
  }catch(_){ return null; }
}
