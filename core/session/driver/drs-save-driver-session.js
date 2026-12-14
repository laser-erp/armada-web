/* Функции из core/session/driver-session.js (saveDriverSession, mirrorDriverSessionToGlobal, driverJwtUsableForSession, driverRecFromPendingSession …) — перенесено без изменений, фаза 7.4. Грузится ДО core/session/driver-session.js. */
function saveDriverSession(rec){
  try{
    const id=rec&&rec.id?rec.id:((typeof findDriverRecord==='function'?findDriverRecord(DRIVER, DRIVER_COMPANY_ID):null)||{}).id||null;
    localStorage.setItem(DRIVER_SESSION_KEY, JSON.stringify({
      name:DRIVER, companyId:DRIVER_COMPANY_ID||null, id, at:new Date().toISOString()
    }));
  }catch(_){}
}

function mirrorDriverSessionToGlobal(){
  try{
    const g=typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:null);
    if(!g) return;
    g.DRIVER=typeof DRIVER!=='undefined'?String(DRIVER||'').trim():'';
    g.DRIVER_COMPANY_ID=typeof DRIVER_COMPANY_ID!=='undefined'?DRIVER_COMPANY_ID:null;
  }catch(_){}
}

function driverJwtUsableForSession(){
  if(typeof armadaApiRoleTokenUsable==='function'&&armadaApiRoleTokenUsable()){
    const rr=typeof armadaApiRoleTokenRole==='function'?armadaApiRoleTokenRole():'';
    if(rr==='driver'||rr==='owner_driver') return true;
  }
  if(typeof armadaApiTokenUsable==='function'&&armadaApiTokenUsable()){
    const r=typeof armadaApiTokenRole==='function'?armadaApiTokenRole():'';
    return r==='driver'||r==='owner_driver';
  }
  return false;
}

function driverRecFromPendingSession(){
  if(!DRIVER||!String(DRIVER).trim()) return null;
  let raw=null;
  try{ raw=JSON.parse(localStorage.getItem(DRIVER_SESSION_KEY)||'null'); }catch(_){ raw=null; }
  if(!raw||!raw.name) return null;
  const dn=String(DRIVER).trim();
  const rn=String(raw.name).trim();
  if(rn&&dn&&rn!==dn&&typeof samePersonName==='function'&&!samePersonName(rn, dn)) return null;
  return {
    id: raw.id||null,
    name: dn||rn,
    companyId: DRIVER_COMPANY_ID||raw.companyId||null,
  };
}

function clearDriverSession(){
  try{ localStorage.removeItem(DRIVER_SESSION_KEY); }catch(_){}
  if(typeof setArmadaApiToken==='function') setArmadaApiToken('');
  if(typeof armadaStateEtagClear==='function') armadaStateEtagClear();
  DRIVER="";
  DRIVER_COMPANY_ID=null;
  mirrorDriverSessionToGlobal();
}

function restoreDriverSession(){
  if(typeof armadaApiTokenRole==='function' && armadaApiTokenRole()==='owner_driver'){
    clearDriverSession();
    return false;
  }
  let raw=null;
  try{ raw=JSON.parse(localStorage.getItem(DRIVER_SESSION_KEY)||'null'); }catch(_){ raw=null; }
  if(!raw||!raw.name) return false;
  let rec=null;
  if(raw.id) rec=(state.drivers||[]).find(d=>d&&String(d.id)===String(raw.id))||null;
  if(!rec) rec=findDriverRecord(raw.name, raw.companyId)||findDriverRecord(raw.name, null);
  if(rec && typeof shouldRedirectOwnerFromDriverEntry==='function' && shouldRedirectOwnerFromDriverEntry(rec)){
    clearDriverSession();
    return false;
  }
  const roleJwtOk=driverJwtUsableForSession();
  if(!rec&&roleJwtOk){
    try{
      const tok=typeof armadaApiRoleToken==='function'?armadaApiRoleToken():'';
      const claims=tok&&typeof decodeArmadaJwtPayload==='function'?decodeArmadaJwtPayload(tok):null;
      const id=String((claims&&claims.driverId)||(claims&&claims.sub)||raw.id||'').trim();
      if(id){
        rec={
          id,
          name:String(raw.name||(claims&&claims.driverName)||'').trim()||String(raw.name||'').trim(),
          companyId:raw.companyId||(claims&&claims.companyId)||null,
        };
      }
    }catch(_){}
  }
  if(!rec){
    if(roleJwtOk) return false;
    clearDriverSession();
    return false;
  }
  if(!roleJwtOk){
    clearDriverSession();
    return false;
  }
  DRIVER=rec.name;
  DRIVER_COMPANY_ID=rec.companyId||raw.companyId||null;
  if(!DRIVER_COMPANY_ID){
    const bind=typeof resolveDriverOrderBinding==='function'?resolveDriverOrderBinding(rec.name, ''):{};
    DRIVER_COMPANY_ID=bind.ownCompanyId||null;
  }
  if(DRIVER_COMPANY_ID && !rec.companyId){
    rec.companyId=DRIVER_COMPANY_ID;
    const co=findCompanyById(DRIVER_COMPANY_ID);
    if(co && !rec.companyName) rec.companyName=co.name;
  }
  mirrorDriverSessionToGlobal();
  return true;
}

function buildDriverRecFromVerify(verified, phone, driverId){
  if(!verified||!verified.token) return null;
  const claims=typeof decodeArmadaJwtPayload==='function'?decodeArmadaJwtPayload(verified.token):null;
  const drv=verified.driver&&typeof verified.driver==='object'?verified.driver:null;
  const id=String(
    (drv&&drv.id)||(claims&&claims.driverId)||(claims&&claims.sub)||driverId||''
  ).trim();
  if(!id) return null;
  const rec={
    ...(drv||{}),
    id,
    phone:formatPhone(phone||(drv&&drv.phone)||''),
    companyId:(drv&&drv.companyId)!=null?drv.companyId:(claims&&claims.companyId)||null,
    spaceId:(drv&&drv.spaceId)!=null?drv.spaceId:(claims&&claims.spaceId)||null,
  };
  const fromApi=String(drv&&drv.name||'').trim()||String(claims&&claims.driverName||'').trim();
  if(fromApi){
    rec.name=fromApi;
  }else{
    rec.name=driverLoginDisplayName(rec, phone);
    rec._namePendingSync=true;
  }
  const local=(state.drivers||[]).find(d=>d&&String(d.id)===String(rec.id));
  if(local){
    if(!fromApi&&String(local.name||'').trim()){
      rec.name=String(local.name).trim();
      delete rec._namePendingSync;
    }
    if(local.companyId&&!rec.companyId) rec.companyId=local.companyId;
    if(local.spaceId&&!rec.spaceId) rec.spaceId=local.spaceId;
  }
  return rec;
}
