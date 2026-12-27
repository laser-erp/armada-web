/* Функции из core/session/admin-auth.js (normalizeLoginInn, spaceIdsForLoginInn, findAdminByInnAndPin, adminLoginPhone …) — перенесено без изменений, фаза 7.4. Грузится ДО core/session/admin-auth.js. */
function normalizeLoginInn(raw){
  return String(raw||'').replace(/\D/g,'');
}
function spaceIdsForLoginInn(innRaw){
  const inn=normalizeLoginInn(innRaw);
  if(!inn) return new Set();
  const ids=new Set();
  (state.spaces||[]).forEach(s=>{
    if(normalizeLoginInn(s.inn)===inn) ids.add(s.id);
  });
  (state.companies||[]).forEach(c=>{
    if(!companyHasRole(c,'own')) return;
    if(normalizeLoginInn(c.inn)===inn && c.spaceId) ids.add(c.spaceId);
  });
  return ids;
}
function findAdminByInnAndPin(innRaw, pin){
  const pinStr=String(pin||'').trim();
  if(!pinStr) return null;
  const inn=normalizeLoginInn(innRaw);
  if(!inn) return null;
  const spaceIds=spaceIdsForLoginInn(inn);
  if(!spaceIds.size) return null;
  const matches=(state.admins||[]).filter(a=>{
    // Супер-админ с loginBy=phone всё равно может войти по ИНН организации
    if(a.loginBy==='phone' && !a.isSuper) return false;
    if(String(a.pin||'').trim()!==pinStr) return false;
    return !!(a.spaceId && spaceIds.has(a.spaceId));
  });
  if(matches.length===1) return matches[0];
  return null;
}
function adminLoginPhone(a){
  if(!a) return '';
  const own=typeof formatPhone==='function'?formatPhone(a.phone||''):String(a.phone||'').trim();
  if(own) return own;
  const drv=(state.drivers||[]).find(d=>samePersonName(d.name,a.name));
  return typeof formatPhone==='function'?formatPhone(drv&&drv.phone||''):String(drv&&drv.phone||'').trim();
}
function looksLikeAdminPhoneInput(raw){
  const s=String(raw||'').trim();
  if(!s) return false;
  if(s.startsWith('+')) return true;
  const d=s.replace(/\D/g,'');
  if(d.length===11 && d[0]==='7') return true;
  if(d.length===10 && d[0]==='9') return true;
  return false;
}
function findAdminByPhoneAndPin(phoneRaw, pin){
  const pinStr=String(pin||'').trim();
  if(!pinStr) return null;
  const phone=typeof formatPhone==='function'?formatPhone(phoneRaw):String(phoneRaw||'').trim();
  if(!phone) return null;
  const matches=(state.admins||[]).filter(a=>{
    if(a.loginBy!=='phone') return false;
    if(String(a.pin||'').trim()!==pinStr) return false;
    return adminLoginPhone(a)===phone;
  });
  return matches.length===1 ? matches[0] : null;
}
function findAdminByLoginAndPin(loginRaw, pin){
  const raw=String(loginRaw||'').trim();
  const pinStr=String(pin||'').trim();
  if(!raw || !pinStr) return null;
  if(looksLikeAdminPhoneInput(raw)){
    const byPhone=findAdminByPhoneAndPin(raw, pin);
    if(byPhone) return byPhone;
    const phone=typeof formatPhone==='function'?formatPhone(raw):String(raw||'').trim();
    const superByPhone=(state.admins||[]).filter(a=>{
      if(!a.isSuper || String(a.pin||'').trim()!==pinStr) return false;
      return adminLoginPhone(a)===phone;
    });
    if(superByPhone.length===1) return superByPhone[0];
  }
  const inn=normalizeLoginInn(raw);
  if(inn && (inn.length===10 || inn.length===12)){
    const byInn=findAdminByInnAndPin(inn, pin);
    if(byInn) return byInn;
    const spaceIds=spaceIdsForLoginInn(inn);
    const superByInn=(state.admins||[]).filter(a=>{
      if(!a.isSuper || String(a.pin||'').trim()!==pinStr) return false;
      return !!(a.spaceId && spaceIds.has(a.spaceId));
    });
    if(superByInn.length===1) return superByInn[0];
  }
  return findAdminByPhoneAndPin(raw, pin);
}
function fillAdminLoginSelect(){
  migrateAdmins();
  const sel=$('admin-name-select'); if(!sel) return;
  const list=state.admins.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
  if(!list.length){
    sel.innerHTML='<option value="">— загрузка… —</option>';
  } else {
    sel.innerHTML=list.map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
  }
  const hint=$('pin-recovery-hint');
  if(hint){
    const msg=state.settings&&state.settings.superPinRecoveryNotice;
    if(msg){
      hint.textContent=msg;
      hint.style.display='block';
    }else{
      hint.textContent='';
      hint.style.display='none';
    }
  }
}
/** На /a/ admin.js грузится до app.js — хелпер нужен для updateAdminChrome при loginAdmin. */
function isSuperAdmin(){
  if(typeof armadaAdminIsSuperSession==='function') return armadaAdminIsSuperSession();
  return !!(currentAdmin&&currentAdmin.isSuper);
}
function currentAdminStaffRole(){
  if(!currentAdmin||currentAdmin.isSuper) return 'logist';
  const fromRow=(state.admins||[]).find(a=>a&&a.id===currentAdmin.id);
  const sr=String(currentAdmin.staffRole||(fromRow&&fromRow.staffRole)||'logist').trim().toLowerCase();
  if(sr==='mechanic'||sr==='medical'||sr==='accountant') return sr; // №146
  return 'logist';
}
function shiftComplianceCurrentUser(){
  return {
    role:'admin',
    name:(currentAdmin&&currentAdmin.name)||'—',
    adminId:(currentAdmin&&currentAdmin.id)||null,
    staffRole:currentAdminStaffRole(),
  };
}
function routeAdminAfterLogin(){
  const sr=currentAdminStaffRole();
  // фаза 7.1: кабинет механика/медика рисует себя сам по событию (core/core-events.js)
  if(sr==='mechanic'){ show('staff-mechanic'); if(typeof armadaCoreEmit==='function') armadaCoreEmit('admin:opened:mechanic', {}); return; }
  if(sr==='medical'){ show('staff-medical'); if(typeof armadaCoreEmit==='function') armadaCoreEmit('admin:opened:medical', {}); return; }
  show('admin');
  if(typeof renderAdmin==='function') renderAdmin(); if(typeof armadaDetailContextRestore==='function') armadaDetailContextRestore();
}
/** Супер смотрит один кабинет (не «Все кабинеты») — UI как у логиста этого space. */
function superAdminCabinetViewActive(){
  if(!isSuperAdmin()) return false;
  const f=(typeof state!=='undefined'&&state&&state.adminOwnerFilter)||'all';
  return f!=='all'&&f!=='_none';
}
/** Супер-меню и глобальные права в интерфейсе (не режим одного кабинета). */
function adminSuperUiActive(){
  return isSuperAdmin()&&!superAdminCabinetViewActive();
}
function saveAdminSession(){
  if(!currentAdmin) return;
  try{
    let isSuper=!!currentAdmin.isSuper;
    const jwtPr=typeof armadaVerifiedAdminJwtPrincipal==='function'?armadaVerifiedAdminJwtPrincipal():null;
    if(jwtPr&&jwtPr.adminId===currentAdmin.id) isSuper=!!jwtPr.isSuper;
    else if(typeof API_BASE==='string'&&API_BASE) isSuper=false;
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify({
      id:currentAdmin.id, name:currentAdmin.name, isSuper,
      spaceId:currentAdmin.spaceId||null, staffRole:currentAdmin.staffRole||currentAdminStaffRole(),
      at:new Date().toISOString()
    }));
  }catch(_){}
}
function clearAdminSession(){
  try{ localStorage.removeItem(ADMIN_SESSION_KEY); }catch(_){}
}
function restoreAdminSession(){
  migrateAdmins();
  let raw=null;
  try{ raw=JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY)||'null'); }catch(_){ raw=null; }
  if(!raw||(!raw.id && !raw.name)) return false;
  let adm=(state.admins||[]).find(a=>raw.id && a.id===raw.id);
  if(!adm && raw.name) adm=(state.admins||[]).find(a=>samePersonName(a.name, raw.name));
  /* Медленный старт/пустой локальный кэш: список админов ещё не пришёл с сервера. Не выкидываем из кабинета,
     а восстанавливаем сессию по сохранённому отпечатку; после sync её проверит reconcileAdminSessionAfterSync. */
  if(!adm){
    if((state.admins||[]).length){ clearAdminSession(); return false; }
    adm={ id:String(raw.id||raw.name||'').trim(), name:String(raw.name||'Админ').trim(), isSuper:!!raw.isSuper,
      spaceId:raw.spaceId||null, staffRole:raw.staffRole||'logist' };
  }
  let staffRole=String(adm.staffRole||raw.staffRole||'logist').trim().toLowerCase();
  if(staffRole!=='mechanic'&&staffRole!=='medical'&&staffRole!=='accountant') staffRole='logist'; // №146
  const hasApi=typeof API_BASE==='string'&&!!API_BASE;
  let isSuper=!!adm.isSuper;
  const jwtPr=typeof armadaVerifiedAdminJwtPrincipal==='function'?armadaVerifiedAdminJwtPrincipal():null;
  if(jwtPr&&jwtPr.adminId===adm.id) isSuper=!!jwtPr.isSuper;
  else if(hasApi) isSuper=false;
  currentAdmin={id:adm.id, name:adm.name, isSuper, spaceId:adm.spaceId||null, staffRole};
  if(jwtPr&&jwtPr.adminId===adm.id&&!!adm.isSuper!==isSuper) adm.isSuper=isSuper;
  if(!isSuper&&adm.spaceId){
    const f=(typeof state!=='undefined'&&state&&state.adminOwnerFilter)||'all';
    if(f==='all'||f!==adm.spaceId) state.adminOwnerFilter=adm.spaceId;
  }
  if(typeof armadaReconcileAdminCabinetLocalState==='function') armadaReconcileAdminCabinetLocalState('restore-session');
  saveAdminSession();
  try{ touchAdminPresence('admin'); }catch(_){}
  try{ startPresenceHeartbeat(); }catch(_){}
  updateAdminChrome();
  seedAdminInboxNotifySnapshot();
  syncAdminNotifyToggle();
  return true;
}
function bumpAdminLoginListRefreshGen(){
  try{ globalThis.ARMADA_ADMIN_LIST_REFRESH_GEN=(globalThis.ARMADA_ADMIN_LIST_REFRESH_GEN||0)+1; }catch(_){}
}
