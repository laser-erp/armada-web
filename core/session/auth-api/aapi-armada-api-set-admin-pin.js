/* Функции из core/session/auth-api.js (armadaApiSetAdminPin, armadaApiVerifyDriver, armadaApiVerifyOwnerDriver, portalScopeForApi …) — перенесено без изменений, фаза 7.4. Грузится ДО core/session/auth-api.js. */

async function armadaApiSetAdminPin(adminId, newPin){
  if(!API_BASE || !adminId || !newPin) return { ok:false, error:'missing' };
  try{
    await ensureArmadaApiToken({});
    if(armadaApiTokenRole()!=='admin') return { ok:false, error:'not_admin' };
    const res=await fetchArmadaApi('/auth/set-admin-pin', {
      method:'POST',
      headers:armadaApiJsonHeaders(),
      body:JSON.stringify({ adminId:String(adminId).trim(), newPin:String(newPin).trim() })
    }, 12000);
    const data=await res.json().catch(()=>({}));
    if(res.status===403) return { ok:false, error:'forbidden' };
    if(!res.ok) return { ok:false, error:data.error||('http_'+res.status) };
    return { ok:true };
  }catch(err){
    console.warn('armada-api set-admin-pin', err);
    return { ok:false, error:String(err&&err.message||err) };
  }
}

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

async function armadaApiVerifyAdmin(login, pin){
  if(!API_BASE || !login || !pin) return null;
  try{
    const res=await fetchWithTimeout(`${API_BASE}/auth/verify-admin`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json', Accept:'application/json' },
      body:JSON.stringify({ login, pin })
    }, 25000);
    const data=await res.json().catch(()=>({}));
    if(res.status===401) return { invalidCredentials:true, error:data.error||'invalid_credentials' };
    if(res.status===429) return { rateLimited:true, error:'rate_limited' };
    if(res.ok && data.token){
      setArmadaApiToken(data.token);
      return data;
    }
    return { unavailable:true, status:res.status };
  }catch(err){
    console.warn('armada-api verify-admin', err);
    return { unavailable:true };
  }
}
