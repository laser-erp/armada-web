/* Хранилище (store.js): armadaApiLogin, armadaApiSetAdminPin — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
async function armadaApiLogin(pin, meta){
  if(!API_BASE || !pin) return null;
  try{
    const m=meta||{};
    const res=await fetchWithTimeout(`${API_BASE}/auth/login`, {
      method:'POST',
      headers:{ 'Content-Type':'application/json', Accept:'application/json' },
      body:JSON.stringify({
        pin,
        role:m.role|| (pin==='sync'?'sync':'admin'),
        adminId:m.id,
        spaceId:m.spaceId
      })
    }, 8000);
    const data=await res.json().catch(()=>({}));
    if(res.ok && data.token){
      const role=String((decodeArmadaJwtPayload(data.token)||{}).role||'').trim()
        ||String(m.role||'').trim()
        ||(pin==='sync'?'sync':'');
      if(role==='sync') setArmadaApiSyncToken(data.token);
      else setArmadaApiRoleToken(data.token);
      return data.token;
    }
  }catch(err){ console.warn('armada-api login', err); }
  return null;
}/** Смена своего PIN админа на сервере (не через PATCH snapshot). */
async function armadaApiChangeAdminPin(oldPin, newPin){
  if(!API_BASE || !oldPin || !newPin) return { ok:false, error:'missing' };
  try{
    await ensureArmadaApiToken({});
    if(armadaApiTokenRole()!=='admin') return { ok:false, error:'not_admin' };
    const res=await fetchArmadaApi('/auth/change-admin-pin', {
      method:'POST',
      headers:armadaApiJsonHeaders(),
      body:JSON.stringify({ oldPin:String(oldPin).trim(), newPin:String(newPin).trim() })
    }, 12000);
    const data=await res.json().catch(()=>({}));
    if(res.status===401) return { ok:false, error:'invalid_old_pin' };
    if(!res.ok) return { ok:false, error:data.error||('http_'+res.status) };
    /* 15.11: сервер закрыл старые входы — этому устройству выдан новый */
    if(data.token) setArmadaApiRoleToken(data.token);
    return { ok:true };
  }catch(err){
    console.warn('armada-api change-admin-pin', err);
    return { ok:false, error:String(err&&err.message||err) };
  }
}
/** Супер: PIN другому admin (не через PATCH snapshot). */
/** Сотрудник (механик/медик): POST /portal/staff-members — только после 200 в UI. */
/* sync-entity: persist*Immediate → core/sync/sync-entity.js */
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
