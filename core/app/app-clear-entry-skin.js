/* Общий код приложения (app.js): clearEntrySkin, patchStaticEntryAside, applyEntrySkin … — перенесено из app.js без изменений, фаза 7.4. */
function clearEntrySkin(){
  try{
    document.body.classList.remove(
      'entry-page','entry-driver','entry-admin','entry-customer','entry-owner','entry-aside-ready'
    );
    document.querySelectorAll('.entry-aside:not([data-entry-aside-static])').forEach(el=>el.remove());
    const carrierSlot=$('customer-entry-carrier-slot');
    if(carrierSlot){ carrierSlot.innerHTML=''; carrierSlot.hidden=true; }
  }catch(_){}
}
function patchStaticEntryAside(mode, screen){
  const aside=screen&&screen.querySelector('.entry-aside[data-entry-aside-static]');
  if(!aside) return false;
  if(mode==='customer'){
    const slot=$('customer-entry-carrier-slot');
    const label=typeof portalScopeCarrierLabel==='function'?portalScopeCarrierLabel():'';
    if(slot&&label){
      let sp=typeof portalScopeCarrierSpace==='function'?portalScopeCarrierSpace():null;
      if(sp&&sp.theme&&typeof armadaShouldApplySpaceTheme==='function'&&armadaShouldApplySpaceTheme('portal',sp.theme)&&sp.theme.logo){
        sp={...sp, portalLogo:sp.theme.logo};
      }
      slot.innerHTML=carrierBrandHtml(label, sp);
      slot.hidden=false;
      const scopeHint=$('cust-login-scope');
      if(scopeHint) scopeHint.style.display='none';
    }else if(slot){ slot.innerHTML=''; slot.hidden=true; }
    const footEl=aside.querySelector('.entry-aside-foot-js');
    if(footEl&&typeof customerKpPageUrl==='function'){
      footEl.innerHTML=`<a href="/help.html?role=customer">Как это работает</a> · <a href="${esc(customerKpPageUrl())}">Коммерческое предложение</a>`;
    }
  }
  try{ document.body.classList.add('entry-aside-ready'); }catch(_){}
  return true;
}
function applyEntrySkin(screenId){
  const mode=
    (typeof readEntryFromUrl==='function'?readEntryFromUrl():null)
    || (typeof entryFromQueryOnly==='function'?entryFromQueryOnly():null)
    || getEntryMode();
  if(!mode || mode==='roles'){ clearEntrySkin(); return; }
  if(typeof pathEntryLoginScreenId==='function'){
    const locked=pathEntryLoginScreenId();
    if(locked&&screenId&&screenId!==locked) return;
  }
  const screen=$(screenId||entryLoginScreenId());
  if(!screen||!screen.classList.contains('show')) return;
  document.body.classList.add('entry-page','entry-'+mode);
  if(patchStaticEntryAside(mode, screen)) return;
  if(screen.querySelector('.entry-aside')) return;
  const cfg=ENTRY_ASIDE[mode];
  if(!cfg) return;
  const aside=document.createElement('div');
  aside.className='entry-aside';
  let carrierBlock='';
  if(mode==='customer'){
    const label=portalScopeCarrierLabel();
    if(label){
      const sp=typeof portalScopeCarrierSpace==='function'?portalScopeCarrierSpace():null;
      carrierBlock=carrierBrandHtml(label, sp);
    }
  }
  let foot=cfg.foot||'';
  if(mode==='customer' && typeof customerKpPageUrl==='function'){
    foot=`<a href="/help.html?role=customer">Как это работает</a> · <a href="${esc(customerKpPageUrl())}">Коммерческое предложение</a>`;
  }
  aside.innerHTML=`
    <div class="entry-aside-inner">
      ${carrierBlock}
      <span class="entry-aside-badge">${esc(cfg.badge)}</span>
      <h1>${esc(cfg.title)}</h1>
      <p class="entry-aside-lead">${esc(cfg.lead)}</p>
      <ul class="entry-aside-list">${(cfg.items||[]).map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
      <p class="entry-aside-foot">${foot}</p>
    </div>`;
  const center=screen.querySelector('.center');
  if(center) center.insertBefore(aside, center.firstChild);
  try{ document.body.classList.add('entry-aside-ready'); }catch(_){}
}
function wireDriverLoginHandlers(){
  if(typeof loginDriver!=='function') return;
  const phoneOk=$('drv-login-phone-ok');
  if(phoneOk){
    phoneOk.type='button';
    phoneOk.onclick=()=>continueDriverPhone();
  }
  const loginOk=$('drv-login-ok');
  if(loginOk){
    loginOk.type='button';
    loginOk.onclick=()=>loginDriver();
  }
  const phone=$('drv-login-phone');
  if(phone && typeof continueDriverPhone==='function'){
    phone.onkeydown=e=>{
      if(e.key==='Enter'){ e.preventDefault(); continueDriverPhone(); }
    };
  }
  const pin=$('drv-login-pin');
  if(pin && typeof loginDriver==='function'){
    pin.onkeydown=e=>{
      if(e.key==='Enter'){ e.preventDefault(); loginDriver(); }
    };
  }
}
async function tryRestoreRoleHubSession(){
  if(typeof isRoleHubUrl!=='function'||!isRoleHubUrl()) return false;
  const tokenRole=typeof armadaApiTokenRole==='function'?armadaApiTokenRole():'';
  const tokenOk=typeof armadaApiTokenUsable==='function'&&armadaApiTokenUsable();
  const goOwnerUrl=()=>{
    try{
      if(sessionStorage.getItem('armada_owner_driver_session_v1')==='1'&&tokenOk&&tokenRole==='owner_driver'){
        location.replace('/o/');
        return true;
      }
    }catch(_){}
    return false;
  };
  const openCustomer=async()=>{
    if(typeof restoreCustomerSession!=='function'||!restoreCustomerSession()) return false;
    try{
      if(typeof ensureCustomerPortalApiToken==='function') await ensureCustomerPortalApiToken();
      await initCloudSync();
    }catch(_){}
    if(typeof showCustomerPortal==='function') showCustomerPortal();
    return true;
  };
  const openAdmin=async()=>{
    if(typeof canAutoRestoreAdmin!=='function'||!canAutoRestoreAdmin()) return false;
    try{ await initCloudSync(); }catch(_){}
    show('admin');
    if(typeof renderAdmin==='function') renderAdmin();
    if(typeof armadaDetailContextRestore==='function') armadaDetailContextRestore();
    if(window.ArmadaOnboarding) ArmadaOnboarding.maybeAdmin();
    return true;
  };
  const openDriver=async()=>{
    if(typeof restoreDriverSession!=='function'||!restoreDriverSession()) return false;
    const rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID)||findDriverRecord(DRIVER, null);
    if(!rec){ clearDriverSession(); return false; }
    await enterAsDriver(rec);
    return true;
  };
  if(tokenOk&&tokenRole==='owner_driver'){
    if(typeof restoreOwnerDriverSession==='function'&&restoreOwnerDriverSession()) return true;
    if(goOwnerUrl()) return true;
  }
  if(tokenOk&&tokenRole==='customer'&&await openCustomer()) return true;
  if(tokenOk&&tokenRole==='admin'&&await openAdmin()) return true;
  if(tokenOk&&tokenRole==='driver'&&await openDriver()) return true;
  if(await openAdmin()) return true;
  if(await openCustomer()) return true;
  if(await openDriver()) return true;
  if(goOwnerUrl()) return true;
  return false;
}
function showDefaultAfterSplash(){
  if(typeof isRoleHubUrl==='function' && isRoleHubUrl()){
    void tryRestoreRoleHubSession().then(restored=>{
      if(!restored) armadaGoPublicLanding();
    });
    return;
  }
  if(typeof isDedicatedEntryUrl==='function' && isDedicatedEntryUrl()){
    if(typeof openDedicatedEntryScreen==='function' && openDedicatedEntryScreen()) return;
    const sid=typeof entryLoginScreenId==='function'?entryLoginScreenId():null;
    if(sid && sid!=='roles' && typeof show==='function'){ show(sid); return; }
    if(typeof window.__armadaApplyEntryRoute==='function') window.__armadaApplyEntryRoute();
    return;
  }
  if(typeof openDedicatedEntryScreen==='function' && openDedicatedEntryScreen()) return;
  showRoleHub();
}
/** Снимок для boot-миграций (делегат в store.js). */
function bootMigrationSnapshotSig(){
  return typeof armadaStateComparableSig==='function'?armadaStateComparableSig():'';
}
/** Миграции при старте: dataEpoch и persist только если данные реально изменились. */
function runArmadaBootMigrations(){
  const sigBefore=bootMigrationSnapshotSig();
  if(typeof migrateAdmins==='function') migrateAdmins();
  migrateDriverOwners();
  migrateSpaces();
  migrateDriverOrderOwners();
  migrateShiftOwners();
  if(typeof migrateLegacyDriverIds==='function') migrateLegacyDriverIds();
  migrateDriverPins();
  migrateCompanyFinance();
  healVehicleOdometersFromShifts();
  ensureManufacturerServiceIntervals();
  (state.vehicles||[]).forEach(v=>{ enrichChecklistHowFromIntervals(v); });
  purgeCancelledOrders();
  const sigAfter=bootMigrationSnapshotSig();
  if(sigBefore===sigAfter) return false;
  if(typeof bumpDataEpochAuto==='function') bumpDataEpochAuto('migrate-boot');
  else if(typeof bumpDataEpoch==='function') bumpDataEpoch('migrate-boot');
  if(typeof persistLocalOnly==='function') persistLocalOnly();
  return true;
}
