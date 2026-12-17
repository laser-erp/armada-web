/* Хранилище (store.js): pathEntryLoginScreenId, armadaEntryLoginSwitchAllowed, entryFromQueryOnly … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function pathEntryLoginScreenId(){
  const m=readEntryFromUrl();
  if(m==='admin') return 'admin-pin';
  if(m==='driver') return 'driver-login';
  if(m==='owner') return 'owner-login';
  if(m==='customer') return 'customer-login';
  return null;
}
function armadaEntryLoginSwitchAllowed(targetId){
  const locked=pathEntryLoginScreenId();
  if(!locked) return true;
  const loginScreens=['admin-pin','driver-login','owner-login','customer-login'];
  if(!loginScreens.includes(targetId)) return true;
  return targetId===locked;
}
function entryFromQueryOnly(){
  try{
    const q=new URLSearchParams(location.search||'');
    return normalizeEntryMode(q.get('entry'));
  }catch(_){ return null; }
}
function entryLoginScreenId(){
  const fromPath=readEntryFromUrl();
  if(fromPath){
    if(fromPath==='driver') return 'driver-login';
    if(fromPath==='owner') return 'owner-login';
    if(fromPath==='admin') return 'admin-pin';
    if(fromPath==='customer') return 'customer-login';
  }
  const m=entryFromQueryOnly();
  if(m==='driver') return 'driver-login';
  if(m==='owner') return 'owner-login';
  if(m==='admin') return 'admin-pin';
  if(m==='customer') return 'customer-login';
  return 'roles';
}
function armadaGoPublicLanding(){
  if(/\/(invite|customer-invite|pin-reset)\.html$/i.test(location.pathname||'')) return; // страницы приглашений/PIN — свои, на главную не уводим (Евгений 16.11: ссылка бота → главная)
  // №184: без guest-landing-redirect.js (страницы приглашений) globalThis.armadaGoPublicLanding — это сама функция → бесконечный вызов
  const g=globalThis.armadaGoPublicLanding;
  if(typeof g==='function'&&g!==armadaGoPublicLanding) g();
  else try{ location.replace('/landing.html'); }catch(_){}
}
function showRoleHub(){
  if(typeof isDedicatedEntryUrl==='function' && isDedicatedEntryUrl()){
    if(typeof openDedicatedEntryScreen==='function' && openDedicatedEntryScreen()) return;
    const sid=typeof entryLoginScreenId==='function'?entryLoginScreenId():null;
    if(sid && sid!=='roles' && typeof show==='function'){ show(sid); return; }
    if(typeof window.__armadaApplyEntryRoute==='function') window.__armadaApplyEntryRoute();
    return;
  }
  if(typeof clearEntrySkin==='function') clearEntrySkin();
  armadaGoPublicLanding();
}
function openDedicatedEntryScreen(){
  initEntryFromPage();
  if(typeof initPortalScopeFromPage==='function') initPortalScopeFromPage();
  const mode=readEntryFromUrl();
  if(mode==='admin' && typeof openAdminLogin==='function'){ openAdminLogin(); return true; }
  if(mode==='owner' && typeof openOwnerLogin==='function'){ openOwnerLogin(); return true; }
  if(mode==='driver' && typeof openDriverLogin==='function'){ openDriverLogin(false); return true; }
  if(mode==='customer'){
    if(typeof bootDedicatedCustomerEntry==='function'){
      bootDedicatedCustomerEntry().catch(()=>{
        if(typeof openCustomerLogin==='function') openCustomerLogin({ clearSession:false });
      });
    }else if(typeof showCustomerPortal==='function') showCustomerPortal();
    else if(typeof openCustomerLogin==='function') openCustomerLogin({ clearSession:false });
    return true;
  }
  return false;
}
function isAdminCabinetScreenVisible(){
  return !!document.querySelector(
    '#admin.show,#admin-create.show,#admin-detail.show,#admin-claim.show,#admin-catalogs-screen.show,#admin-cabinet-settings-screen.show,#admin-activity-screen.show,#admin-connect-leads-screen.show,#admin-social-screen.show,#admin-billing-screen.show,#admin-plans-screen.show,#admin-runs-screen.show,#admin-debts-screen.show,#admin-docs-screen.show,#admin-pay-calendar-screen.show,#admin-links-screen.show,#admin-vehicle-card.show,#admin-driver-card.show,#admin-profile-screen.show,#admin-entitlements-screen.show'
  );
}
function isArmadaEntryScreenVisible(){
  return !!document.querySelector('#admin-pin.show,#driver.show,#driver-login.show,#owner-login.show,#customer-login.show,#customer-portal.show')
    || isAdminCabinetScreenVisible();
}
function bootFallbackAfterSplash(){
  if(isArmadaEntryScreenVisible()) return;
  if(typeof isRoleHubUrl==='function' && isRoleHubUrl()){
    if(typeof finishSplashOnce==='function') finishSplashOnce(showRoleHub);
    else showRoleHub();
    return;
  }
  if(typeof dedicatedEntryMode==='function' && dedicatedEntryMode()){
    if(typeof openDedicatedEntryScreen==='function' && openDedicatedEntryScreen()) return;
  }
  if(typeof showDefaultAfterSplash==='function') showDefaultAfterSplash();
  else armadaGoPublicLanding();
}
function showHubAfterSplash(){
  if(document.querySelector('#splash.show') && typeof finishSplashOnce==='function') finishSplashOnce(showRoleHub);
  else showRoleHub();
}
function entryPathWithSlash(path){
  const p=String(path||'/');
  if(p==='/'||p.endsWith('/')) return p;
  return p+'/';
}
function entryLandingPage(mode){
  const m=normalizeEntryMode(mode)||getEntryMode();
  const origin=(typeof location!=='undefined'&&location.origin)?location.origin:'';
  if(m==='driver') return `${origin}${entryPathWithSlash('/v')}`;
  if(m==='owner') return `${origin}${entryPathWithSlash('/o')}`;
  if(m==='admin') return `${origin}${entryPathWithSlash('/a')}`;
  if(m==='customer'){
    const sc=getPortalScope();
    if(sc&&sc.portalSlug) return `${origin}/z/${encodeURIComponent(sc.portalSlug)}/`;
    if(sc&&sc.spaceId){
      const sp=findSpaceById(sc.spaceId);
      if(sp&&sp.portalSlug) return `${origin}/z/${encodeURIComponent(sp.portalSlug)}/`;
    }
    return `${origin}${entryPathWithSlash('/z')}`;
  }
  return `${origin}${entryPathWithSlash('/a')}`;
}
function customerPortalPageUrl(opts){
  try{
    const o=opts&&typeof opts==='object'?opts:{};
    const origin=location.origin;
    if(o.companyId) return `${origin}/z?c=${encodeURIComponent(o.companyId)}`;
    let spaceId=o.spaceId;
    if(!spaceId && typeof currentSpaceId==='function') spaceId=currentSpaceId();
    if(spaceId){
      const sp=findSpaceById(spaceId);
      if(sp&&sp.portalSlug) return `${origin}/z/${encodeURIComponent(sp.portalSlug)}/`;
    }
    return `${origin}/z`;
  }catch(_){
    return `${location.origin}/z`;
  }
}
