/* АРМАДА app: shared domain helpers + boot (phase2 chunk E) */
/* clearEntrySkin, patchStaticEntryAside, applyEntrySkin … → core/app/app-clear-entry-skin.js (фаза 7.4) */
// Сессию на /a/ /v/ /z/ восстанавливает boot() — без раннего show(), чтобы не мелькал хаб ролей.
(async function boot(){
  try{
  if(typeof globalThis!=='undefined'&&globalThis.ARMADA_TEST_RECONCILE_ONLY) return;
  if(typeof initShareSheet==='function') initShareSheet();
  if(typeof wireDocPhotoPreview==='function') wireDocPhotoPreview();
  initEntryFromPage();
  initPortalScopeFromPage();
  const guestDedicated=typeof armadaDedicatedGuestNoSession==='function'&&armadaDedicatedGuestNoSession();
  if(!guestDedicated) runArmadaBootMigrations();
  updateSyncHint();
  const tryDriver=async()=>{
    let hadDriverKey=false;
    try{ hadDriverKey=!!localStorage.getItem(DRIVER_SESSION_KEY); }catch(_){ hadDriverKey=false; }
    if(!restoreDriverSession()){
      if(hadDriverKey){
        try{ await initCloudSync(); }catch(_){}
        if(!restoreDriverSession()) return false;
      }else return false;
    }
    let rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID)||findDriverRecord(DRIVER, null);
    if(!rec&&typeof driverRecFromPendingSession==='function') rec=driverRecFromPendingSession();
    if(!rec){
      if(hadDriverKey){
        try{ await initCloudSync(); }catch(_){}
        rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID)||findDriverRecord(DRIVER, null);
        if(!rec&&typeof driverRecFromPendingSession==='function') rec=driverRecFromPendingSession();
        if(!rec){ clearDriverSession(); return false; }
        await enterAsDriver(rec);
        return true;
      }
      clearDriverSession();
      return false;
    }
    await enterAsDriver(rec);
    return true;
  };
  const urlEntry=typeof dedicatedEntryMode==='function'?dedicatedEntryMode():null;
  const onRoleHub=typeof isRoleHubUrl==='function' && isRoleHubUrl();
  if(urlEntry==='customer'){
    if(typeof bootDedicatedCustomerEntry==='function') await bootDedicatedCustomerEntry();
    else if(typeof openCustomerLogin==='function') openCustomerLogin();
  } else if(urlEntry==='driver'){
    if(await tryDriver()){ /* enterAsDriver — sync внутри */ }
    else openDedicatedEntryScreen();
  } else if(urlEntry==='admin'){
    if(canAutoRestoreAdmin()){
      try{ await initCloudSync(); }catch(_){}
      // Кабинет уже показан finishBoot, а место после reload восстановлено. Повторный show('admin') здесь
      // сбрасывал «Задачи»/«Настройки»/карточку на «Рабочий стол»; данные после sync перерисует reconcileAdminSessionAfterSync.
      if(window.ArmadaOnboarding) ArmadaOnboarding.maybeAdmin();
    }else openDedicatedEntryScreen();
  } else if(urlEntry==='owner'){
    if(typeof restoreOwnerDriverSession==='function'&&restoreOwnerDriverSession()){
      /* кабинет собственника */
    }else openDedicatedEntryScreen();
  } else if(onRoleHub || !urlEntry){
    const restored=await tryRestoreRoleHubSession();
    if(!restored&&!isArmadaEntryScreenVisible()){
      if(typeof finishSplashOnce==='function') finishSplashOnce(armadaGoPublicLanding);
      else armadaGoPublicLanding();
    }
  }
  if(!guestDedicated){
    startAutoSync();
    if(urlEntry!=='customer'){
      initCloudSync().then(()=>{
        updateSyncHint();
        if(typeof reconcileAdminSessionAfterSync==='function') reconcileAdminSessionAfterSync();
      }).catch(()=>updateSyncHint());
    } else {
      updateSyncHint();
    }
  } else {
    updateSyncHint();
  }
  setTimeout(updateSyncHint, 700);
  }catch(err){
    console.error('АРМАДА boot', err);
    if(!document.querySelector('#admin.show') && !document.querySelector('#admin-pin.show') && !document.querySelector('#driver.show') && !document.querySelector('#driver-login.show') && !document.querySelector('#owner-login.show') && !document.querySelector('#customer-login.show') && !document.querySelector('#customer-portal.show')){
      if(typeof finishSplashOnce==='function') finishSplashOnce(showDefaultAfterSplash);
      else if(typeof showDefaultAfterSplash==='function') showDefaultAfterSplash();
    }
  }finally{
    window.__armadaBootDone=true;
    if(typeof window.__armadaApplyEntryRoute==='function' && typeof isDedicatedEntryUrl==='function' && isDedicatedEntryUrl()){
      const adminLive=!!(
        typeof currentAdmin!=='undefined'&&currentAdmin
        &&typeof isAdminPinOk==='function'&&isAdminPinOk()
        &&(typeof isAdminCabinetScreenVisible==='function'?isAdminCabinetScreenVisible():document.querySelector('#admin.show'))
      );
      if(!isArmadaEntryScreenVisible() && !adminLive) window.__armadaApplyEntryRoute();
    }
    if(document.querySelector('#splash.show') && !isArmadaEntryScreenVisible() && !window.__armadaSplashDone){
      if(typeof finishSplashOnce==='function') finishSplashOnce(typeof bootFallbackAfterSplash==='function'?bootFallbackAfterSplash:showRoleHub);
      else if(!(typeof isDedicatedEntryUrl==='function' && isDedicatedEntryUrl())) armadaGoPublicLanding();
    }
  }
})();
wireShellHandlers();
armadaApplyMobileEnterKeyHints(document);
(function bindMobileFocusScroll(){
  let t=null;
  document.addEventListener('focusin',e=>{
    const el=e.target;
    if(!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    if(window.matchMedia && !window.matchMedia('(max-width:699px)').matches) return;
    clearTimeout(t);
    t=setTimeout(()=>{
      try{ el.scrollIntoView({block:'center', behavior:'smooth'}); }catch(_){
        try{ el.scrollIntoView(true); }catch(__){}
      }
    }, 280);
  }, true);
})();
window.addEventListener('online',()=>flushDriverSyncWhenOnline());
window.addEventListener('offline',()=>{ syncStatus='local'; updateDriverNetHint(); });
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    maybeDriverActionNotify(true);
    if(typeof maybeNotifyAdminInboxUpdates==='function') maybeNotifyAdminInboxUpdates(true);
  }else{
    updateDriverNetHint();
    renderDriverBanner();
    if(typeof updateDriverEtoBadge==='function') updateDriverEtoBadge();
    if(typeof updateAdminInboxBadge==='function') updateAdminInboxBadge();
  }
});
if('serviceWorker' in navigator){
  var swReloading=false;
  var swHadController=!!navigator.serviceWorker.controller;
  /* Новая версия SW сама забирает управление; один раз перезагружаем страницу, чтобы не смешивать версии. */
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!swHadController){ swHadController=true; return; }
    if(swReloading) return;
    swReloading=true;
    try{ sessionStorage.setItem('armada_sw_reloaded_'+Date.now(),'1'); }catch(_){}
    location.reload();
  });
  const armadaSwOnLoad=()=>{
    navigator.serviceWorker.register('/sw.js?v='+encodeURIComponent(APP_BUILD), {scope:'/'})
      .then(reg=>{ try{ reg.update(); }catch(_){} })
      .catch(err=>console.warn('SW',err));
    updateDriverNetHint();
  };
  /* app.js грузится после window.load (boot-loader) — иначе регистрация SW терялась и PWA не обновлялась. */
  if(document.readyState==='complete') armadaSwOnLoad(); else window.addEventListener('load',armadaSwOnLoad);
}
