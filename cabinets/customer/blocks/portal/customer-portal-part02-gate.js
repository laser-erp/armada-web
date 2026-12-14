/* АРМАДА customer-portal — восстановление сессии, ссылка портала, шлюз сессии (let custSessionGateWired). Фаза 7.4: деление customer-portal-part02.js, перенос без изменений. */
function restoreCustomerSession(){
  const raw=customerSessionPendingRaw();
  if(!raw) return false;
  const co=findCompanyById(raw.companyId);
  if(!co||!co.portalEnabled) return false;
  if(raw.phone && formatPhone(co.portalPhone)!==formatPhone(raw.phone)) return false;
  currentCustomer={
    companyId:co.id, name:co.name, phone:formatPhone(co.portalPhone),
    spaceId:co.spaceId||null, inn:String(co.inn||'').trim()
  };
  return true;
}
function portalLinkRequiredSpaceId(){
  const sc=typeof resolvePortalScope==='function'
    ?resolvePortalScope(typeof getPortalScope==='function'?getPortalScope():null)
    :null;
  if(!sc) return null;
  if(sc.spaceId) return String(sc.spaceId).trim();
  if(sc.portalSlug&&typeof findSpaceByPortalSlug==='function'){
    const sp=findSpaceByPortalSlug(sc.portalSlug);
    return sp&&sp.id?String(sp.id).trim():null;
  }
  if(sc.companyId&&typeof findCompanyById==='function'){
    const co=findCompanyById(sc.companyId);
    return co&&co.spaceId?String(co.spaceId).trim():null;
  }
  return null;
}
function customerPendingMatchesPortalLink(){
  const raw=customerSessionPendingRaw();
  if(!raw) return false;
  const scope=typeof resolvePortalScope==='function'
    ?resolvePortalScope(typeof getPortalScope==='function'?getPortalScope():null)
    :null;
  const scoped=!!(scope&&(scope.portalSlug||scope.spaceId||scope.companyId));
  const linkSid=portalLinkRequiredSpaceId();
  if(scoped&&!linkSid) return false;
  if(!linkSid) return true;
  const co=typeof findCompanyById==='function'?findCompanyById(raw.companyId):null;
  if(!co) return null;
  return String(co.spaceId||'').trim()===linkSid;
}
function clearCustomerPortalRuntime(opts){
  currentCustomer=null;
  if(opts&&opts.keepJwt) return;
  try{
    if(typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()==='customer'
      &&typeof setArmadaApiRoleToken==='function') setArmadaApiRoleToken('');
    else if(typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()==='customer'
      &&typeof setArmadaApiToken==='function') setArmadaApiToken('');
  }catch(_){}
}
function clearCustomerPortalAuthState(){
  clearCustomerPortalRuntime();
  clearCustomerSession();
}
function setCustomerLoginFormVisible(on){
  const form=$('cust-login-form');
  const resume=$('cust-session-resume');
  if(form) form.hidden=!on;
  if(resume) resume.hidden=on;
}
let custSessionGateWired=false;
function wireCustomerSessionGate(){
  if(custSessionGateWired) return;
  custSessionGateWired=true;
  const cont=$('cust-session-continue');
  const other=$('cust-session-other');
  if(cont){
    cont.onclick=async()=>{
      if(!restoreCustomerSession()){
        clearCustomerPortalAuthState();
        openCustomerLogin({ clearSession:true });
        return;
      }
      const scope=typeof portalScopeForApi==='function'?portalScopeForApi():null;
      const verified=typeof armadaApiVerifyCustomerSession==='function'
        ?await armadaApiVerifyCustomerSession(scope)
        :{ ok:true };
      if(!verified||!verified.ok){
        clearCustomerPortalAuthState();
        openCustomerLogin({ clearSession:true });
        return;
      }
      saveCustomerSession();
      showCustomerPortal();
    };
  }
  if(other){
    other.onclick=()=>{
      clearCustomerPortalAuthState();
      openCustomerLogin({ clearSession:true });
    };
  }
}
function showCustomerSessionResume(companyName){
  wireCustomerSessionGate();
  initPortalScopeFromPage();
  setArmadaCustomerPortalActive(true);
  const name=String(companyName||'').trim()||'заказчик';
  const line=$('cust-session-resume-line');
  if(line) line.textContent=`Вы вошли как ${name}`;
  setCustomerLoginFormVisible(false);
  const err=$('cust-login-error'); if(err) err.textContent='';
  $('cust-login-back').onclick=()=>backFromEntryLogin();
  show('customer-login');
  applyEntrySkin('customer-login');
  if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
}

function armadaPortalEntryLoadCarrierCatalog(scope){
  if(!scope||typeof ensurePublicTransportCatalogFromApi!=='function') return Promise.resolve(false);
  return ensurePublicTransportCatalogFromApi(scope).catch(()=>false);
}
