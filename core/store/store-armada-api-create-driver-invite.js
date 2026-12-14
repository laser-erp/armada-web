/* Хранилище (store.js): armadaApiCreateDriverInvite, createDriverInvite, armadaApiCreateCustomerPortalInvite … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
async function armadaApiCreateDriverInvite(driver){
  if(!API_BASE||!driver) return {ok:false, message:'Нет связи с сервером'};
  const headers=typeof armadaApiJsonHeadersForWrite==='function'?armadaApiJsonHeadersForWrite():{Accept:'application/json','Content-Type':'application/json'};
  if(!headers.Authorization) return {ok:false, message:'Войдите в кабинет логиста заново.'};
  try{
    const body={
      driverId:driver.id||undefined,
      driverName:String(driver.name||'').trim()||undefined,
      companyId:driver.companyId||undefined,
      phone:formatPhone(driver.phone||'')||undefined,
    };
    const res=await fetchWithTimeout(`${API_BASE}/portal/driver-invites`, {
      method:'POST',
      headers,
      body:JSON.stringify(body),
    }, 15000);
    const data=await res.json().catch(()=>({}));
    if(res.ok&&data.url) return {ok:true, url:data.url, invite:data.invite, token:data.token};
    if(res.status===403) return {ok:false, message:'Нет прав на приглашение в этом кабинете.'};
    return {ok:false, message:data.message||data.error||'Не удалось создать ссылку'};
  }catch(err){
    console.warn('driver-portal-invite', err);
    return {ok:false, message:'Ошибка сети'};
  }
}
async function createDriverInvite(driverKey){
  const { idx, driver:d }=resolveDriverInviteTarget(driverKey);
  if(!d||idx<0) return {ok:false, message:'Водитель не найден'};
  let phone=formatPhone(d.phone||'');
  if(!phone){
    try{
      const inp=typeof document!=='undefined'&&document.getElementById?document.getElementById('dc-phone'):null;
      if(inp) phone=formatPhone(inp.value||'');
      if(phone) d.phone=phone;
    }catch(_){}
  }
  if(!phone) return {ok:false, message:'Укажите телефон водителя'};
  const driverAlreadyListed=!!(d.id&&(state.drivers||[]).some(x=>x&&x.id===d.id));
  if(currentAdmin && typeof billingGuardCurrentAdminWithServer==='function'&&!driverAlreadyListed){
    const g=await billingGuardCurrentAdminWithServer('add_driver');
    if(!g.ok) return {ok:false, message:g.message};
  }
  if(API_BASE){
    const apiRes=await armadaApiCreateDriverInvite(d);
    if(apiRes.ok) return {ok:true, invite:apiRes.invite, url:apiRes.url};
    return {ok:false, message:apiRes.message||'Не удалось создать ссылку на сервере'};
  }
  if(!state.driverInvites) state.driverInvites=[];
  const key=driverInviteKey(d);
  state.driverInvites.forEach(inv=>{
    if(inv && inv.driverKey===key && !inv.usedAt && !inv.revokedAt) inv.revokedAt=new Date().toISOString();
  });
  const token=uuid();
  const inv={
    id:uuid(), token, driverKey:key,
    driverName:String(d.name||'').trim(),
    companyId:d.companyId||null,
    spaceId:d.spaceId||currentSpaceId()||null,
    phone,
    createdAt:new Date().toISOString(),
    expiresAt:new Date(Date.now()+DRIVER_INVITE_TTL_MS).toISOString(),
    createdByAdminId:currentAdmin&&currentAdmin.id,
    createdByAdminName:currentAdmin&&currentAdmin.name,
    usedAt:null, revokedAt:null
  };
  state.driverInvites.push(inv);
  bumpDataEpoch('driver-invite');
  persist();
  return {ok:true, invite:inv, url:driverInvitePageUrl(token)};
}
async function armadaApiCreateCustomerPortalInvite(companyId){
  if(!API_BASE) return {ok:false, message:'Нет связи с сервером — приглашение только через API.'};
  const headers=typeof armadaApiJsonHeadersForWrite==='function'?armadaApiJsonHeadersForWrite():{Accept:'application/json','Content-Type':'application/json'};
  if(!headers.Authorization) return {ok:false, message:'Войдите в кабинет логиста заново.'};
  try{
    const body={};
    if(companyId) body.companyId=companyId;
    const res=await fetchWithTimeout(`${API_BASE}/portal/customer-invites`, {
      method:'POST',
      headers,
      body:JSON.stringify(body)
    }, 15000);
    const data=await res.json().catch(()=>({}));
    if(res.ok && data.url) return {ok:true, url:data.url, invite:data, expiresAt:data.expiresAt};
    if(res.status===403) return {ok:false, message:'Нет прав на приглашение в этом кабинете.'};
    return {ok:false, message:data.message||data.error||'Не удалось создать ссылку'};
  }catch(err){
    console.warn('customer-portal-invite', err);
    return {ok:false, message:'Ошибка сети'};
  }
}
function consumeDriverInvite(token, pin){
  const inv=findValidDriverInvite(token);
  if(!inv) return {ok:false, message:'Ссылка недействительна, истекла или уже использована'};
  const pinStr=String(pin||'').trim();
  if(pinStr.length<4) return {ok:false, message:'PIN — минимум 4 цифры'};
  const rec=findDriverRecord(inv.driverName, inv.companyId);
  if(!rec) return {ok:false, message:'Водитель не найден — обратитесь к администратору'};
  if(formatPhone(rec.phone||'')!==inv.phone) return {ok:false, message:'Телефон водителя изменился — запросите новую ссылку'};
  rec.pin=pinStr;
  inv.usedAt=new Date().toISOString();
  bumpDataEpoch('driver-invite-used');
  persist();
  return {ok:true, driver:rec};
}
