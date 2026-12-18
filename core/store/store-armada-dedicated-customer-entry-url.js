/* Хранилище (store.js): armadaDedicatedCustomerEntryUrl, armadaClearRoleSessionsExcept, mergeCustomerCompanyFromInvite … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function armadaDedicatedCustomerEntryUrl(){
  try{
    const path=(location.pathname||'').toLowerCase();
    return /^\/z(?:\/|$)/.test(path);
  }catch(_){ return false; }
}
/** Сброс сессий и JWT чужих ролей при входе/регистрации (keep: customer | admin | driver | owner_driver). */
function armadaClearRoleSessionsExcept(keepRole){
  const keep=String(keepRole||'').trim().toLowerCase();
  if(keep!=='admin'){
    if(typeof currentAdmin!=='undefined') currentAdmin=null;
    try{ localStorage.removeItem(ADMIN_SESSION_KEY); }catch(_){}
    clearAdminPinOk();
    try{ localStorage.removeItem('armada_self_signup_bootstrap_v1'); }catch(_){}
    try{ sessionStorage.removeItem('armada_admin_signup_pin_v1'); }catch(_){}
  }
  if(keep!=='customer'){
    if(typeof currentCustomer!=='undefined') currentCustomer=null;
    try{ localStorage.removeItem(CUSTOMER_SESSION_LS_KEY); }catch(_){}
    try{ globalThis.ARMADA_CUSTOMER_PORTAL_ACTIVE=false; }catch(_){}
  }
  if(keep!=='driver'&&keep!=='owner_driver'){
    if(typeof DRIVER!=='undefined') DRIVER=null;
    try{ localStorage.removeItem(DRIVER_SESSION_KEY); }catch(_){}
    try{ sessionStorage.removeItem('armada_owner_driver_session_v1'); }catch(_){}
    try{ sessionStorage.removeItem('armada_owner_driver_preview_v1'); }catch(_){}
  }
  const jwtRole=typeof armadaApiRoleTokenRole==='function'?armadaApiRoleTokenRole():'';
  const keepJwt=(keep==='admin'&&jwtRole==='admin')
    ||(keep==='customer'&&jwtRole==='customer')
    ||((keep==='driver'||keep==='owner_driver')&&(jwtRole==='driver'||jwtRole==='owner_driver'));
  if(!keepJwt&&typeof setArmadaApiRoleToken==='function') setArmadaApiRoleToken('');
}
function mergeCustomerCompanyFromInvite(co){
  if(!co||!co.id) return;
  const row=Object.assign({}, co);
  row.portalEnabled=true;
  const list=Array.isArray(state.companies)?state.companies.slice():[];
  const i=list.findIndex(c=>c&&c.id===row.id);
  if(i>=0) list[i]=Object.assign({}, list[i], row);
  else list.push(row);
  state.companies=list;
  if(typeof persistLocalOnly==='function') persistLocalOnly();
}
/** После саморегистрации — JWT admin уже в localStorage; выровнять currentAdmin без хранения PIN. */
function syncAdminSessionFromRoleJwt(fallbackAdm){
  try{
    if(armadaDedicatedCustomerEntryUrl()){
      const cr=typeof armadaApiTokenRole==='function'?armadaApiTokenRole():'';
      if(cr==='customer'||cr==='admin') return false;
    }
    const t=typeof armadaApiRoleToken==='function'?armadaApiRoleToken():'';
    if(!t||armadaApiTokenExpiredOrSoon(t)) return false;
    const pl=decodeArmadaJwtPayload(t);
    const pr=armadaJwtAdminPrincipal(pl);
    if(!pr||!pr.adminId) return false;
    if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id===pr.adminId
      &&!!currentAdmin.isSuper===!!pr.isSuper) return true;
    let adm=(state.admins||[]).find(a=>a&&a.id===pr.adminId);
    if(!adm&&fallbackAdm&&fallbackAdm.id===pr.adminId) adm=fallbackAdm;
    if(!adm){
      adm={
        id:pr.adminId,
        name:String((fallbackAdm&&fallbackAdm.name)||'Админ').trim(),
        isSuper:!!pr.isSuper,
        spaceId:(pl&&pl.spaceId!=null?pl.spaceId:null)||(fallbackAdm&&fallbackAdm.spaceId)||null,
        loginBy:(fallbackAdm&&fallbackAdm.loginBy)||'phone',
      };
      if(fallbackAdm&&fallbackAdm.phone) adm.phone=fallbackAdm.phone;
      state.admins=[...(state.admins||[]).filter(a=>a&&a.id!==pr.adminId), adm];
    }else if(!!adm.isSuper!==!!pr.isSuper){
      adm.isSuper=!!pr.isSuper;
    }
    const jwtSid=pl&&pl.spaceId!=null?String(pl.spaceId).trim():'';
    if(jwtSid&&!adm.spaceId){ adm.spaceId=jwtSid; }
    let staffRole=String(adm.staffRole||'logist').trim().toLowerCase();
    if(staffRole!=='mechanic'&&staffRole!=='medical'&&staffRole!=='accountant') staffRole='logist'; // №146
    const jwtSuper=!!pr.isSuper;
    currentAdmin={
      id:adm.id, name:adm.name, isSuper:jwtSuper, spaceId:adm.spaceId||jwtSid||null, staffRole,
    };
    if(typeof armadaReconcileAdminCabinetLocalState==='function') armadaReconcileAdminCabinetLocalState('sync-jwt');
    const hydrateSid=String(currentAdmin.spaceId||jwtSid||'').trim();
    const needHydrate=hydrateSid&&!(state.companies||[]).some(c=>c&&c.spaceId===hydrateSid);
    if(needHydrate&&typeof armadaHydrateAdminTenantFromApi==='function'){
      armadaHydrateAdminTenantFromApi(hydrateSid).catch(()=>{});
    }
    if(typeof saveAdminSession==='function') saveAdminSession();
    if(typeof adminEntryRequiresPin==='function'&&adminEntryRequiresPin()&&typeof markAdminPinOk==='function') markAdminPinOk();
    if(typeof armadaClearOrdersCacheOnAdminScopeChange==='function') armadaClearOrdersCacheOnAdminScopeChange();
    if(typeof persistLocalOnly==='function') persistLocalOnly();
    return true;
  }catch(_){ return false; }
}
function armadaConsumeAdminSignupPin(adm){
  try{
    const pin=String(sessionStorage.getItem('armada_admin_signup_pin_v1')||'').trim();
    if(!pin||!adm||!adm.id) return false;
    if(typeof rememberArmadaApiAuthOpts==='function'){
      rememberArmadaApiAuthOpts({
        pin,
        meta:{ role:'admin', id:adm.id, spaceId:adm.spaceId||null },
      });
    }
    sessionStorage.removeItem('armada_admin_signup_pin_v1');
    return true;
  }catch(_){ return false; }
}
function applySelfSignupBootstrapFromStorage(){
  try{
    const raw=localStorage.getItem('armada_self_signup_bootstrap_v1');
    if(!raw) return;
    const b=JSON.parse(raw);
    localStorage.removeItem('armada_self_signup_bootstrap_v1');
    const adm=b&&b.admin;
    if(!adm||!adm.id) return;
    const row={
      id:adm.id,
      name:String(adm.name||'Админ').trim(),
      isSuper:false,
      spaceId:adm.spaceId||null,
      loginBy:adm.loginBy||'phone'
    };
    if(adm.phone) row.phone=typeof formatPhone==='function'?formatPhone(adm.phone):adm.phone;
    const list=(state.admins||[]).filter(a=>a&&a.id!==row.id);
    list.push(row);
    state.admins=list;
    syncAdminSessionFromRoleJwt(row);
    armadaConsumeAdminSignupPin(row);
    const sid=row.spaceId?String(row.spaceId).trim():'';
    if(sid&&typeof armadaHydrateAdminTenantFromApi==='function'){
      armadaHydrateAdminTenantFromApi(sid).catch(()=>{});
    }
    if(typeof persistLocalOnly==='function') persistLocalOnly();
  }catch(_){}
}
function canAutoRestoreAdmin(){
  if(armadaDedicatedCustomerEntryUrl()) return false;
  if(typeof applySelfSignupBootstrapFromStorage==='function') applySelfSignupBootstrapFromStorage();
  if(typeof armadaApiTokenRole==='function' && armadaApiTokenRole()==='owner_driver') return false;
  if(typeof restoreAdminSession!=='function') return false;
  if(!restoreAdminSession()){
    if(typeof syncAdminSessionFromRoleJwt==='function'&&syncAdminSessionFromRoleJwt()){ /* JWT после register-logist-cabinet */ }
    else return false;
  }else if(typeof syncAdminSessionFromRoleJwt==='function') syncAdminSessionFromRoleJwt();
  if(typeof armadaReconcileAdminCabinetLocalState==='function') armadaReconcileAdminCabinetLocalState('auto-restore');
  if(adminEntryRequiresPin()) markAdminPinOk();
  if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id) armadaConsumeAdminSignupPin(currentAdmin);
  return true;
}
function reconcileAdminSessionAfterSync(){
  if(armadaDedicatedCustomerEntryUrl()){
    let cust=false;
    try{
      const raw=JSON.parse(localStorage.getItem(CUSTOMER_SESSION_LS_KEY)||'null');
      cust=!!(raw&&raw.companyId);
    }catch(_){ cust=false; }
    if(!cust&&typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()==='customer') cust=true;
    if(cust){
      if(typeof currentAdmin!=='undefined'&&currentAdmin){
        currentAdmin=null;
        clearAdminSession();
        clearAdminPinOk();
      }
      return;
    }
  }
  if(typeof currentAdmin==='undefined' || !currentAdmin) return;
  if(typeof migrateAdmins==='function') migrateAdmins();
  if(typeof migrateSpaces==='function') migrateSpaces();
  let adm=(state.admins||[]).find(a=>a.id===currentAdmin.id)
    || (state.admins||[]).find(a=>samePersonName(a.name, currentAdmin.name));
  if(!adm && !(state.admins||[]).length) return; // список админов ещё не загружен — сессию не рвём
  if(!adm && isAdminPinOk() && typeof restoreAdminSession==='function' && restoreAdminSession()) return;
  if(!adm){
    currentAdmin=null;
    if(typeof clearAdminSession==='function') clearAdminSession();
    if(adminEntryRequiresPin()) clearAdminPinOk();
    if(document.querySelector('#admin.show') && typeof openAdminLogin==='function') openAdminLogin();
    return;
  }
  let isSuper=!!adm.isSuper;
  const jwtPr=typeof armadaVerifiedAdminJwtPrincipal==='function'?armadaVerifiedAdminJwtPrincipal():null;
  if(jwtPr&&jwtPr.adminId===adm.id) isSuper=!!jwtPr.isSuper;
  const jwtSid=jwtPr&&jwtPr.adminId===adm.id&&jwtPr.spaceId?String(jwtPr.spaceId).trim():'';
  if(jwtSid&&!adm.spaceId) adm.spaceId=jwtSid;
  currentAdmin={
    id:adm.id, name:adm.name, isSuper, spaceId:adm.spaceId||jwtSid||null,
    staffRole:adm.staffRole||null,
  };
  if(jwtPr&&jwtPr.adminId===adm.id&&!!adm.isSuper!==isSuper) adm.isSuper=isSuper;
  if(typeof currentAdminStaffRole==='function'&&!currentAdmin.staffRole) currentAdmin.staffRole=currentAdminStaffRole();
  if(typeof saveAdminSession==='function') saveAdminSession();
  if(typeof armadaReconcileAdminCabinetLocalState==='function') armadaReconcileAdminCabinetLocalState('after-sync');
  if(document.querySelector('#admin.show')||document.querySelector('#admin-create.show')){
    if(typeof renderAdmin==='function') renderAdmin();
    if(typeof updateAdminChrome==='function') updateAdminChrome();
  }
}
