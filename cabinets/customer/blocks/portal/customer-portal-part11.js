/* АРМАДА customer-portal — блок 11 */
async function bootDedicatedCustomerEntry(){
  initPortalScopeFromPage();
  setArmadaCustomerPortalActive(true);
  const tokenRole=typeof armadaApiTokenRole==='function'?armadaApiTokenRole():'';
  const tokenOk=typeof armadaApiTokenUsable==='function'&&armadaApiTokenUsable();
  const adminVisitor=tokenOk&&tokenRole==='admin';
  const pendingRaw=customerSessionPendingRaw();
  if(tokenOk&&tokenRole==='customer'&&!pendingRaw){
    clearCustomerPortalAuthState();
  }
  if(!pendingRaw){
    if(!adminVisitor&&typeof armadaClearRoleSessionsExcept==='function') armadaClearRoleSessionsExcept('customer');
    const scope=typeof getPortalScope==='function'?getPortalScope():null;
    const scoped=!!(scope&&(scope.portalSlug||scope.spaceId||scope.companyId));
    if(scoped){
      try{
        await armadaPortalEntryLoadCarrierCatalog(scope);
      }catch(_){}
      initPortalScopeFromPage();
    }
    openCustomerLogin({ clearSession:false });
    if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
    return;
  }
  if(!adminVisitor&&typeof armadaClearRoleSessionsExcept==='function') armadaClearRoleSessionsExcept('customer');
  initPortalScopeFromPage();
  // БАГИ №163: после F5 на /z/<код>/ кабинет ссылки ещё не известен (state пуст) — проверка «сессия от этой ссылки»
  // отвечала «нет» без загрузки и показывала форму входа. Как в ветке без сессии — сначала каталог перевозчика по коду ссылки.
  {
    const scope0=typeof getPortalScope==='function'?getPortalScope():null;
    const scoped0=!!(scope0&&(scope0.portalSlug||scope0.spaceId||scope0.companyId));
    if(scoped0&&typeof portalLinkRequiredSpaceId==='function'&&!portalLinkRequiredSpaceId()){
      try{ await armadaPortalEntryLoadCarrierCatalog(scope0); }catch(_){}
      initPortalScopeFromPage();
    }
  }
  let portalMatch=customerPendingMatchesPortalLink();
  const needSyncForMatch=portalMatch!==false;
  if(needSyncForMatch){
    try{
      if(typeof initCloudSync==='function') await initCloudSync();
    }catch(_){}
    initPortalScopeFromPage();
    portalMatch=customerPendingMatchesPortalLink();
  }
  if(portalMatch===false){
    clearCustomerPortalRuntime({ keepJwt:true });
    openCustomerLogin({ clearSession:false });
    return;
  }
  restoreCustomerSession();
  const apiScope=typeof portalScopeForApi==='function'?portalScopeForApi():null;
  let verified={ ok:true };
  if(typeof armadaApiVerifyCustomerSession==='function'){
    verified=await armadaApiVerifyCustomerSession(apiScope);
  }
  if(!verified.ok){
    if(verified.scopeMismatch) clearCustomerPortalRuntime({ keepJwt:true });
    else clearCustomerPortalAuthState();
    openCustomerLogin({ clearSession:false });
    return;
  }
  const coFromApi=verified.company||verified.customer||null;
  if(coFromApi&&coFromApi.id&&typeof mergeCustomerCompanyFromInvite==='function'){
    mergeCustomerCompanyFromInvite(coFromApi);
  }
  if(!currentCustomer&&coFromApi&&coFromApi.id){
    currentCustomer={
      companyId:coFromApi.id,
      name:coFromApi.name||'',
      phone:formatPhone(coFromApi.portalPhone||pendingRaw.phone||''),
      spaceId:coFromApi.spaceId||null,
      inn:String(coFromApi.inn||'').trim(),
    };
  }
  saveCustomerSession();
  const scopeAfter=typeof getPortalScope==='function'?getPortalScope():null;
  const scopedAfter=!!(scopeAfter&&(scopeAfter.portalSlug||scopeAfter.spaceId||scopeAfter.companyId));
  if(!scopedAfter){
    showCustomerPortal();
    return;
  }
  const name=(currentCustomer&&currentCustomer.name)||(coFromApi&&coFromApi.name)||'';
  currentCustomer=null;
  showCustomerSessionResume(name);
}
function showCustomerPortal(){
  try{
    const q=new URLSearchParams(location.search||'');
    if(q.get('etrn-t1')&&q.get('t')&&typeof tryInitShipperEtrnT1FromUrl==='function'){
      show('customer-portal');
      Promise.resolve(tryInitShipperEtrnT1FromUrl()).catch(()=>{});
      return;
    }
  }catch(_){}
  if(!currentCustomer && !restoreCustomerSession()){
    const keepPending=!!customerSessionPendingRaw();
    openCustomerLogin({ clearSession:!keepPending });
    return;
  }
  setArmadaCustomerPortalActive(true);
  customerDraftSaveMutedUntil=Date.now()+3000;
  loadCustomerOrderDraftRaw();
  try{
    const chatRaw=JSON.parse(sessionStorage.getItem(CUST_CHAT_STATE_KEY)||'null');
    if(customerChatDraftIsSubmitted(chatRaw)) clearCustomerOrderDraft();
  }catch(_){}
  renderCustomerPortal();
  wireCustomerPortalRefresh();
  maybePromptCustomerOrderDraft();
  syncCustomerOrderModeUi();
  custPortalTab=loadCustomerPortalTab();
  syncCustomerPortalTabUi();
  show('customer-portal');
  if(typeof pullRemoteUpdates==='function'){
    pullRemoteUpdates('customer-open').then(ok=>{
      if(ok&&currentCustomer&&typeof renderCustomerPortal==='function') renderCustomerPortal();
    }).catch(()=>{});
  }
  if(window.ArmadaOnboarding) ArmadaOnboarding.maybeCustomer();
  if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
}
function wireCustomerPortalRefresh(){
  const btn=$('cust-portal-refresh');
  if(!btn||btn.dataset.wired) return;
  btn.dataset.wired='1';
  btn.onclick=async()=>{
    btn.disabled=true;
    const prev=btn.textContent;
    btn.textContent='…';
    let ok=false;
    try{
      if(typeof armadaManualServerRefresh==='function'){
        ok=await armadaManualServerRefresh('customer-refresh', 12000);
      }else if(typeof pullRemoteUpdates==='function'){
        ok=navigator.onLine!==false && await pullRemoteUpdates('customer-refresh').catch(()=>false);
      }
      if(currentCustomer&&typeof renderCustomerPortal==='function') renderCustomerPortal();
    }catch(_){ ok=false; }
    finally{
      btn.disabled=false;
      btn.textContent=prev;
      if(typeof showCustomerPortalToast==='function'){
        showCustomerPortalToast(ok?'Обновлено':'Не удалось обновить — нет связи с сервером');
      }
    }
  };
}
function showCustomerPortalToast(text){
  let el=$('cust-portal-toast');
  if(!el){
    el=document.createElement('div');
    el.id='cust-portal-toast';
    el.className='cust-portal-toast';
    el.setAttribute('role','status');
    el.setAttribute('aria-live','polite');
    document.body.appendChild(el);
  }
  el.textContent=text||'';
  el.hidden=!text;
  clearTimeout(showCustomerPortalToast._t);
  if(text){
    showCustomerPortalToast._t=setTimeout(()=>{ el.hidden=true; }, 2200);
  }
}

