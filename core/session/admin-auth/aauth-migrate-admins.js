/* Функции из core/session/admin-auth.js (migrateAdmins, stripRecoverParamFromUrl, isRecoveryOrWeakAdminPin, markSuperPinChangedByUser …) — перенесено без изменений, фаза 7.4. Грузится ДО core/session/admin-auth.js. */
function migrateAdmins(){
  state.admins=(state.admins||[]).map(normalizeAdmin).filter(Boolean);
  // Вычистить удалённые тестовые учётки (Диспетчер и т.п.)
  state.admins=state.admins.filter(a=>{
    const nm=(a.name||'').trim().toLowerCase();
    return !RETIRED_ADMIN_IDS.has(a.id) && !RETIRED_ADMIN_NAMES.has(nm);
  });
  const hasApiBase=typeof API_BASE==='string'&&!!API_BASE;
  if(hasApiBase){
    (state.admins||[]).forEach((a)=>{
      if(!a||!a.id) return;
      if(a.id==='admin-super'||a.isSuper) delete a.pin;
    });
  }
  // Сид только офлайн без API; с armada-api админы приходят с сервера (без локального random PIN).
  if(!state.admins.length&&!hasApiBase){
    if(!state.settings||typeof state.settings!=='object') state.settings={};
    state.admins=[{
      id:'admin-super', name:'Наволоцкий Е.Н.', pin:null, isSuper:true, mustChangePin:true
    }];
  }
  state.admins.forEach(a=>{
    if(a.id==='admin-super' || (a.isSuper && (a.name||'').toLowerCase()==='супер админ')){
      a.name='Наволоцкий Е.Н.';
      if(a.id==='admin-super' || !a.id) a.id='admin-super';
      a.isSuper=true;
    }
    const pin=String(a.pin||'').trim();
    if(WEAK_ADMIN_PINS.has(pin)) a.mustChangePin=true;
    const drv=(state.drivers||[]).find(d=>samePersonName(d.name,a.name));
    if(!a.phone && drv&&drv.phone){
      const ph=typeof formatPhone==='function'?formatPhone(drv.phone):String(drv.phone||'').trim();
      if(ph) a.phone=ph;
    }
    if((a.id==='admin-super' || a.isSuper) && a.phone && a.loginBy!=='phone') a.loginBy='phone';
    if(!a.loginBy){
      if(samePersonName(a.name,'Нечаев А.С.') && (a.phone || (drv&&drv.phone))) a.loginBy='phone';
      else if(a.isSuper && a.phone) a.loginBy='phone';
      else a.loginBy='inn';
    }
  });
  if(!state.admins.some(a=>a.isSuper)){
    const first=state.admins[0];
    if(first) first.isSuper=true;
    else if(!hasApiBase){
      state.admins.push({id:'admin-super', name:'Наволоцкий Е.Н.', pin:null, isSuper:true, mustChangePin:true});
    }
  }
  state.adminLogins=Array.isArray(state.adminLogins)?state.adminLogins:[];
  state.adminPresence=Array.isArray(state.adminPresence)?state.adminPresence:[];
  stripRecoverParamFromUrl();
}
function stripRecoverParamFromUrl(){
  try{
    const u=new URL(location.href);
    if(!u.searchParams.has('recover') && !u.searchParams.has('reset')) return;
    u.searchParams.delete('recover');
    u.searchParams.delete('reset');
    const next=u.pathname+(u.search||'')+u.hash;
    history.replaceState(history.state,'',next);
  }catch(_){}
}
function isRecoveryOrWeakAdminPin(pin){
  const p=String(pin||'').trim();
  if(!p) return true;
  if(typeof WEAK_ADMIN_PINS!=='undefined' && WEAK_ADMIN_PINS.has(p)) return true;
  return false;
}
function markSuperPinChangedByUser(){
  if(!state.settings||typeof state.settings!=='object') state.settings={};
  state.settings.superPinChangedByUser=true;
  delete state.settings.superPinRecoveryNotice;
}

function openAdminLogin(){
  openAdminLoginAsync().catch(err=>console.warn('openAdminLogin', err));
}
async function openAdminLoginAsync(){
  migrateAdmins();
  if(currentAdmin && typeof isAdminPinOk==='function' && isAdminPinOk()){
    clearEntrySkin();
    show('admin');
    renderAdmin();
    if(window.ArmadaOnboarding) ArmadaOnboarding.maybeAdmin();
    return;
  }
  if(canAutoRestoreAdmin()){
    clearEntrySkin();
    show('admin');
    renderAdmin();
    if(window.ArmadaOnboarding) ArmadaOnboarding.maybeAdmin();
    return;
  }
  if(adminEntryRequiresPin() && !(typeof isAdminPinOk==='function' && isAdminPinOk())) currentAdmin=null;
  const innIn=$('admin-login-inn');
  const pinIn=$('pin-input');
  const hadInn=innIn&&innIn.value.trim();
  const hadPin=pinIn&&pinIn.value.trim();
  if(innIn&&!hadInn) innIn.value='';
  if(pinIn&&!hadPin) pinIn.value='';
  const pinErr=$('pin-error');
  if(pinErr) pinErr.textContent='';
  show('admin-pin');
  wireAdminLoginHandlers();
  try{ applyEntrySkin('admin-pin'); }catch(err){ console.warn('applyEntrySkin', err); }
  const btn=$('pin-ok');
  if(btn) btn.disabled=false;
  if(navigator.onLine!==false && typeof refreshAdminListForLogin==='function'){
    refreshAdminListForLogin().catch(err=>{ console.warn('admin login warmup', err); });
  }
}
function wireAdminLoginHandlers(){
  if(typeof loginAdmin!=='function') return;
  const ok=$('pin-ok');
  if(ok){
    ok.type='button';
    ok.onclick=()=>loginAdmin();
  }
  const pin=$('pin-input');
  if(pin){
    pin.onkeydown=e=>{
      if(e.key==='Enter'){ e.preventDefault(); loginAdmin(); }
    };
  }
  const pinReveal=$('pin-input-reveal');
  if(pin&&pinReveal&&!pinReveal.dataset.wired){
    pinReveal.dataset.wired='1';
    pinReveal.onclick=()=>{
      const masked=pin.type==='password'||pin.classList.contains('auth-pin-masked');
      if(pin.type==='password') pin.type='text';
      pin.classList.toggle('auth-pin-masked', !masked);
      pinReveal.textContent=masked?'Скрыть':'Показать';
      pinReveal.setAttribute('aria-pressed', masked?'true':'false');
      pinReveal.setAttribute('aria-label', masked?'Скрыть PIN':'Показать PIN');
    };
  }
  const inn=$('admin-login-inn');
  if(inn){
    inn.onkeydown=e=>{
      if(e.key==='Enter'){ e.preventDefault(); loginAdmin(); }
    };
  }
  const back=$('pin-back');
  if(back && typeof backFromEntryLogin==='function'){
    back.type='button';
    back.onclick=()=>backFromEntryLogin();
  }
}
