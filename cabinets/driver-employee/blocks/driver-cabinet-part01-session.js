/* АРМАДА driver-cabinet — сессия водителя: сохранить, восстановить, очистить, переход частника на /o, навигация. Фаза 7.4: деление driver-cabinet-part01.js, перенос без изменений. */
function saveDriverSession(rec){
  try{
    const id=rec&&rec.id?rec.id:((typeof findDriverRecord==='function'?findDriverRecord(DRIVER, DRIVER_COMPANY_ID):null)||{}).id||null;
    localStorage.setItem(DRIVER_SESSION_KEY, JSON.stringify({
      name:DRIVER, companyId:DRIVER_COMPANY_ID||null, id, at:new Date().toISOString()
    }));
  }catch(_){}
}
/** store.js читает globalThis.DRIVER — в браузере отдельный let DRIVER в store.js. */
function mirrorDriverSessionToGlobal(){
  try{
    const g=typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:null);
    if(!g) return;
    g.DRIVER=typeof DRIVER!=='undefined'?String(DRIVER||'').trim():'';
    g.DRIVER_COMPANY_ID=typeof DRIVER_COMPANY_ID!=='undefined'?DRIVER_COMPANY_ID:null;
  }catch(_){}
}
function clearDriverSession(){
  try{ localStorage.removeItem(DRIVER_SESSION_KEY); }catch(_){}
  if(typeof setArmadaApiToken==='function') setArmadaApiToken('');
  if(typeof armadaStateEtagClear==='function') armadaStateEtagClear();
  DRIVER="";
  DRIVER_COMPANY_ID=null;
  mirrorDriverSessionToGlobal();
}
const OWNER_DRIVER_ENTRY_REDIRECT_MSG='Кабинет частного перевозчика теперь по адресу /o/';
function redirectOwnerToOEntry(showErr){
  const msg=OWNER_DRIVER_ENTRY_REDIRECT_MSG;
  try{
    const p=String((location.pathname||'')).toLowerCase();
    if(/\/(o)(\/|$)/.test(p)){
      if(typeof openOwnerLogin==='function'){ openOwnerLogin(); return; }
      if(typeof show==='function') show('owner-login');
      return;
    }
  }catch(_){}
  if(typeof showErr==='function') showErr(msg);
  const err=$('drv-login-error');
  if(err){
    const link='<a href="/o/">Перейти на /o/</a>';
    err.innerHTML=typeof esc==='function'?`${esc(msg)} ${link}`:`${msg} ${link}`;
  }
  if(typeof show==='function') show('driver-login');
  if(typeof applyEntrySkin==='function') applyEntrySkin('driver-login');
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
  const roleJwtOk=typeof driverJwtUsableForSession==='function'?driverJwtUsableForSession():(typeof armadaApiRoleTokenUsable==='function'?armadaApiRoleTokenUsable():false);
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
function peekAdminSessionName(){
  if(currentAdmin && currentAdmin.name) return currentAdmin.name;
  try{
    const raw=JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY)||'null');
    return (raw && raw.name)||'';
  }catch(_){ return ''; }
}
function setDriverNav(which){
  const active=which||'btn-home';
  ['btn-home','btn-eto','btn-orders','btn-shifts','btn-cabinet'].forEach(id=>{
    const b=$(id); if(!b) return;
    const on=id===active;
    b.classList.toggle('on', on);
    if(on) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
}
function driverChatEl(){
  if(DRIVER && document.querySelector('#driver.show')) return $('eto-chat')||$('chat');
  return $('chat');
}
const DRIVER_REFUEL_QUESTION='Заправка была?';
function driverNeedsMainInputBar(){
  const os=state.orderStep||'';
  if(/^(closingOdometer|askRefuel|fuelPrice|fuelAmount|closingSignT4|postCloseWhere|departAssignedOdometer|arriveAssignedOdometer)/.test(os)) return true;
  if(os==='closeShiftStaysLoaded'||os==='closeShiftParking'||os==='closeShiftFuelAsk'
    ||os==='closeShiftFuelPrice'||os==='closeShiftFuelLiters'||os==='closeShiftFuelFull') return true;
  return false;
}
