/* Функции из core/session/admin-auth.js (adminLoginForVerifyApi, adminFromVerifyResponse, verifyAdminViaApi, upsertAdminInStateWithoutPin) — перенесено без изменений, фаза 7.4. Грузится ДО core/session/admin-auth.js. */
function adminLoginForVerifyApi(loginRaw){
  const raw=String(loginRaw||'').trim();
  if(!raw) return '';
  if(looksLikeAdminPhoneInput(raw)){
    return typeof formatPhone==='function'?formatPhone(raw):raw;
  }
  const inn=normalizeLoginInn(raw);
  if(inn&&(inn.length===10||inn.length===12)) return inn;
  return raw;
}
function adminFromVerifyResponse(verified){
  if(!verified||!verified.token) return null;
  let adm=verified.admin?Object.assign({}, verified.admin):{};
  if(!adm.id) adm.id=verified.adminId||null;
  if(typeof decodeArmadaJwtPayload==='function'){
    const pl=decodeArmadaJwtPayload(verified.token);
    if(pl){
      if(!adm.id) adm.id=pl.adminId||pl.sub||null;
      if(String(pl.role||'').trim()==='admin'){
        adm.isSuper=typeof armadaJwtSuperElevatedPayload==='function'?armadaJwtSuperElevatedPayload(pl):!!pl.isSuper;
        adm.superCapable=!!pl.superCapable;
      }else adm.isSuper=!!adm.isSuper;
      if(pl.spaceId!=null) adm.spaceId=pl.spaceId;
      if(pl.staffRole) adm.staffRole=pl.staffRole;
    }
  }
  if(!adm.id) return null;
  if(!String(adm.name||'').trim()){
    const loc=(state.admins||[]).find(a=>a&&a.id===adm.id);
    if(loc&&loc.name) adm.name=loc.name;
  }
  delete adm.pin;
  return adm;
}
async function verifyAdminViaApi(loginRaw, pin){
  const login=adminLoginForVerifyApi(loginRaw);
  const verified=await armadaApiVerifyAdmin(login, pin);
  if(verified&&verified.rateLimited) return { rateLimited:true };
  if(verified&&verified.invalidCredentials) return { rejected:true };
  if(verified&&verified.token){
    const adm=adminFromVerifyResponse(verified);
    if(adm) return { ok:true, adm };
    return { unavailable:true };
  }
  return { unavailable:true };
}
function upsertAdminInStateWithoutPin(adm){
  if(!adm||!adm.id) return;
  const row={
    id:adm.id,
    name:adm.name,
    isSuper:!!adm.isSuper,
    superCapable:!!adm.superCapable,
    spaceId:adm.spaceId||null,
    loginBy:adm.loginBy||null,
    mustChangePin:!!adm.mustChangePin,
    staffRole:adm.staffRole||null,
  };
  if(adm.phone) row.phone=adm.phone;
  const list=state.admins||[];
  const i=list.findIndex(a=>a&&a.id===row.id);
  if(i>=0){
    list[i]=Object.assign({}, list[i], row);
    delete list[i].pin;
  }else list.push(row);
  state.admins=list;
}
