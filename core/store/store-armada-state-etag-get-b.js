/* Вторая половина core/store/store-armada-state-etag-get.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ store-armada-state-etag-get.js. */
function armadaPbStateFallbackAllowed(){
  if(typeof window!=='undefined' && window.ARMADA_PUBLIC_ORDER_STANDALONE) return false;
  if(armadaCustomerPortalActive()) return false;
  if(armadaOwnerDriverCabinetActive()) return false;
  if(typeof currentCustomer!=='undefined' && currentCustomer) return false;
  return true;
}
function armadaBackgroundRemoteSyncEnabled(){
  if(typeof window!=='undefined' && window.ARMADA_PUBLIC_ORDER_STANDALONE) return false;
  if(armadaCustomerPortalActive()) return false;
  if(armadaOwnerDriverCabinetActive()) return false;
  if(typeof currentCustomer!=='undefined' && currentCustomer) return false;
  return true;
}
/** Логист / водитель / заказчик — частый ETag-опрос при видимой вкладке (Живые роли). */
function armadaSessionFastPollEnabled(){
  if(typeof window!=='undefined' && window.ARMADA_PUBLIC_ORDER_STANDALONE) return false;
  if(armadaOwnerDriverCabinetActive()) return false;
  try{
    if(typeof currentAdmin!=='undefined' && currentAdmin) return true;
    if(typeof DRIVER!=='undefined' && DRIVER) return true;
    if(typeof currentCustomer!=='undefined' && currentCustomer) return true;
    if(armadaCustomerPortalActive() && typeof restoreCustomerSession==='function' && restoreCustomerSession()) return true;
  }catch(_){}
  return armadaBackgroundRemoteSyncEnabled();
}
/** /z /v /a без восстановленной сессии — не мигрировать localStorage и не sync на сервер. */
function armadaDedicatedGuestNoSession(){
  let urlEntry=typeof dedicatedEntryMode==='function'?dedicatedEntryMode():null;
  if(!urlEntry&&typeof isDedicatedEntryUrl==='function'&&isDedicatedEntryUrl()){
    try{ urlEntry=typeof readEntryFromUrl==='function'?readEntryFromUrl():null; }catch(_){ urlEntry=null; }
  }
  if(!urlEntry){
    try{
      const path=(location.pathname||'').toLowerCase();
      if(/^\/z(?:\/|$)/.test(path)) urlEntry='customer';
      else if(/^\/v(?:\/|$)/.test(path)) urlEntry='driver';
      else if(/^\/o(?:\/|$)/.test(path)) urlEntry='owner';
      else if(/^\/a(?:\/|$)/.test(path)) urlEntry='admin';
    }catch(_){}
  }
  if(!urlEntry) return false;
  if(urlEntry==='customer'){
    try{
      const raw=JSON.parse(localStorage.getItem(CUSTOMER_SESSION_LS_KEY)||'null');
      if(raw&&raw.companyId) return false;
    }catch(_){}
    if(typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()==='customer') return false;
    if(typeof restoreCustomerSession!=='function') return true;
    return !restoreCustomerSession();
  }
  if(urlEntry==='driver'){
    if(typeof restoreDriverSession!=='function') return true;
    return !restoreDriverSession();
  }
  if(urlEntry==='admin'){
    if(typeof canAutoRestoreAdmin!=='function') return true;
    return !canAutoRestoreAdmin();
  }
  if(urlEntry==='owner'){
    try{
      if(sessionStorage.getItem('armada_owner_driver_session_v1')==='1'
        &&typeof armadaApiTokenRole==='function'&&armadaApiTokenRole()==='owner_driver') return false;
    }catch(_){}
    return true;
  }
  return false;
}
function armadaStripOrderComparableVolatile(o){
  if(!o||typeof o!=='object') return o;
  const c=structuredClone(o);
  delete c.updatedAt;
  delete c.customerDriverDocsConfirmPhotosSig;
  if(c.customerDriverDocsConfirm&&typeof c.customerDriverDocsConfirm==='object'){
    const cc={...c.customerDriverDocsConfirm};
    delete cc.at;
    c.customerDriverDocsConfirm=cc;
  }
  if(c.docs&&typeof c.docs==='object'){
    const docs={};
    Object.keys(c.docs).forEach(k=>{
      const d=c.docs[k];
      if(d&&typeof d==='object'){
        const dc={...d};
        delete dc.updatedAt;
        docs[k]=dc;
      }else docs[k]=d;
    });
    c.docs=docs;
  }
  return c;
}
/** Снимок state для сравнения «реально изменилось» (без эпохи и служебных полей). */
function armadaStateComparableSig(){
  const raw=typeof snapshot==='function'?snapshot():{};
  const s=structuredClone(raw);
  delete s.dataEpoch;
  delete s.savedAt;
  delete s.appBuild;
  delete s.adminPresence;
  delete s.opsLog;
  if(Array.isArray(s.orders)) s.orders=s.orders.map(armadaStripOrderComparableVolatile);
  if(Array.isArray(s.shifts)){
    s.shifts=s.shifts.map(sh=>{
      const c=structuredClone(sh);
      delete c.updatedAt;
      if(Array.isArray(c.orders)) c.orders=c.orders.map(armadaStripOrderComparableVolatile);
      return c;
    });
  }
  return JSON.stringify(s);
}
