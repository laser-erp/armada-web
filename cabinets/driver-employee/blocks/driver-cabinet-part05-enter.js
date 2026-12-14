/* АРМАДА driver-cabinet — вход водителя в кабинет (enterAsDriver). Фаза 7.4: деление driver-cabinet-part05.js, перенос без изменений. */
async function enterAsDriver(rec){
  if(!rec) return;
  if(typeof shouldRedirectOwnerFromDriverEntry==='function'&&shouldRedirectOwnerFromDriverEntry(rec)){
    clearDriverSession();
    redirectOwnerToOEntry();
    return;
  }
  const disp=driverLoginDisplayName(rec, rec.phone);
  if(!String(rec.name||'').trim()){
    rec={...rec, name:disp, _namePendingSync:true};
  }
  DRIVER=String(rec.name||disp||'').trim();
  if(!DRIVER){ alert('Не выбрано ФИО водителя'); return; }
  mirrorDriverSessionToGlobal();
  DRIVER_COMPANY_ID=rec.companyId||null;
  if(!DRIVER_COMPANY_ID){
    const bind=resolveDriverOrderBinding(DRIVER, '');
    DRIVER_COMPANY_ID=bind.ownCompanyId||null;
  }
  if(DRIVER_COMPANY_ID){
    if(!rec.companyId) rec.companyId=DRIVER_COMPANY_ID;
    const lbl=typeof driverCompanyLabel==='function'?driverCompanyLabel(rec):'';
    if(lbl && rec.companyName!==lbl){ rec.companyName=lbl; bumpDataEpoch('driver-company-label'); persist(); }
  }
  mirrorDriverSessionToGlobal();
  // Админ-сессию в localStorage оставляем — из водителя можно вернуться.
  // В памяти currentAdmin сбрасываем, чтобы режим водителя не смешивался с правами админа.
  if(currentAdmin){
    saveAdminSession();
    stopPresenceHeartbeat();
    currentAdmin=null;
  }
  saveDriverSession(rec);
  updateDriverChrome();
  if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
  show('driver');
  setDriverNav('btn-home');
  state.shift=null;
  resetChat();
  const firm=typeof driverSessionCompanyLabel==='function'?driverSessionCompanyLabel(DRIVER_COMPANY_ID, DRIVER)
    :(DRIVER_COMPANY_ID?((findCompanyById(DRIVER_COMPANY_ID)||{}).name||''):'');
  if(!(state.messages||[]).some(m=>String(m.text||'').includes('Вы вошли как'))){
    state.messages.unshift({author:'bot', text:`Вы вошли как ${DRIVER}${firm?' · '+firm:''}.`});
  }
  renderChat();
  renderInput();
  renderDriverBanner();
  if(typeof maybeNotifyDriverAutoClosedShift==='function') maybeNotifyDriverAutoClosedShift();
  if(window.ArmadaOnboarding) ArmadaOnboarding.maybeDriver();
  // Сервер — в фоне, не блокируем UI
  (async()=>{
    try{
      const localOrders=(state.orders||[]).map(o=>structuredClone(o));
      const recState=await fetchServerState(FETCH_PREFLIGHT_MS);
      if(recState){
        pbRecordId=recState.id;
        if(typeof touchSyncServerOk==='function') touchSyncServerOk();
        if(recState.unchanged) return;
        if(!recState.payload) return;
        applyPayload(recState.payload, {keepOrders:localOrders, remoteSeq:true});
        if(typeof mergeRemoteOrderAssignments==='function') mergeRemoteOrderAssignments(recState.payload);
        if(typeof reconcileOrdersAfterSync==='function') reconcileOrdersAfterSync();
        else if(typeof healOrphanOrdersIntoShifts==='function') healOrphanOrdersIntoShifts();
        migrateEtoFromMessages();
        if(typeof persistSnapshotToLocalStorage==='function') persistSnapshotToLocalStorage();
        else{
          try{ localStorage.setItem(KEY, JSON.stringify(typeof snapshotForLocalStorage==='function'?snapshotForLocalStorage():snapshot())); }catch(err){ console.warn('enterAsDriver local', err); }
        }
        state.shift=null;
        resetChat();
        if(!(state.messages||[]).some(m=>String(m.text||'').includes('Вы вошли как'))){
          state.messages.unshift({author:'bot', text:`Вы вошли как ${DRIVER}${firm?' · '+firm:''}.`});
        }
        renderChat();
        renderInput();
        renderDriverBanner();
        if(typeof maybeNotifyDriverAutoClosedShift==='function') maybeNotifyDriverAutoClosedShift();
        if(typeof updateDriverChrome==='function') updateDriverChrome();
        else if(typeof renderDriverHome==='function') renderDriverHome();
        if(window.ArmadaOnboarding) ArmadaOnboarding.maybeDriver();
        if(document.querySelector('#orders-panel.show')&&typeof showOrders==='function') showOrders();
        refreshDriverNameFromCatalogAfterSync(rec);
      }
      if(typeof ensureArmadaApiToken==='function'){
        const keepDriverJwt=typeof armadaApiPreserveDriverJwtInCabinet==='function'
          &&armadaApiPreserveDriverJwtInCabinet();
        if(!keepDriverJwt){
          const ok=await ensureArmadaApiToken({ pin:'sync', meta:{ role:'sync' } });
          if(ok && typeof touchSyncServerOk==='function') touchSyncServerOk();
        }
      }
      if(typeof flushDriverSyncWhenOnline==='function') flushDriverSyncWhenOnline();
      else if(typeof updateDriverNetHint==='function') updateDriverNetHint();
    }catch(err){
      console.warn('enterAsDriver sync', err);
      if(typeof updateDriverNetHint==='function') updateDriverNetHint();
    }
  })();
}
