/* АРМАДА customer-portal — вход и выход заказчика (openCustomerLogin, loginCustomer, logoutCustomer). Фаза 7.4: деление customer-portal-part03.js, перенос без изменений. */
function openCustomerLogin(opts){
  if(typeof readEntryFromUrl==='function'&&readEntryFromUrl()&&readEntryFromUrl()!=='customer') return;
  const clearSession=!(opts&&opts.clearSession===false);
  initPortalScopeFromPage();
  const portalScope=typeof getPortalScope==='function'?getPortalScope():null;
  const portalScoped=!!(portalScope&&(portalScope.portalSlug||portalScope.spaceId||portalScope.companyId));
  stashCustomerPortalUrlParams();
  setArmadaCustomerPortalActive(true);
  if(clearSession&&typeof armadaClearRoleSessionsExcept==='function') armadaClearRoleSessionsExcept('customer');
  if(clearSession){
    currentCustomer=null;
    clearCustomerSession();
  }else{
    currentCustomer=null;
  }
  const err=$('cust-login-error'); if(err) err.textContent='';
  const phoneEl=$('cust-login-phone'); const pinEl=$('cust-login-pin');
  // №189: повторный вызов, пока форма входа уже на экране (страница по ссылке /z/<код>/ после фоновой загрузки),
  // не стирает уже набранные телефон и PIN — иначе «Войти» отвечал «Укажите телефон».
  const loginAlreadyShown=!!document.getElementById('customer-login')?.classList.contains('show');
  if(!loginAlreadyShown){
    if(phoneEl) phoneEl.value='';
    if(pinEl) pinEl.value='';
  }
  const scopeHint=$('cust-login-scope');
  if(scopeHint){
    const label=portalScopeCarrierLabel();
    const prefs=loadCustomerPortalUrlParams();
    let extra='';
    if(prefs.vtype){
      const vLabel=typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(prefs.vtype):prefs.vtype;
      if(vLabel) extra=` · тип: ${vLabel}`;
    }
    scopeHint.textContent=label?`Портал перевозчика: ${label}${extra}`:(extra?`После входа${extra}`:'');
    scopeHint.style.display=(label||extra)?'block':'none';
  }
  // №195 (Евгений 10.11): пришёл по ссылке перевозчика — ссылка уже есть, не хватает PIN; просить ссылку бессмысленно
  const footHint=$('cust-login-foot-hint');
  if(footHint){
    const carrier=portalScoped&&typeof portalScopeCarrierLabel==='function'?String(portalScopeCarrierLabel()||'').trim():'';
    footHint.textContent=portalScoped
      ?`Нет PIN или не подходит телефон? Обратитесь ${carrier?'в '+carrier:'к тому, кто прислал ссылку'}.`
      :'Нет доступа? Попросите ссылку для входа у компании, с которой работаете.';
  }
  setCustomerLoginFormVisible(true);
  wireCustomerSessionGate();
  $('cust-login-back').onclick=()=>backFromEntryLogin();
  show('customer-login');
  applyEntrySkin('customer-login');
  if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
  if(portalScoped){
    void armadaPortalEntryLoadCarrierCatalog(portalScope).then((ok)=>{
      if(!ok) return;
      if(typeof armadaSyncEntryBranding==='function') armadaSyncEntryBranding();
      if(typeof applyEntrySkin==='function') applyEntrySkin('customer-login');
    });
  }
  if(!loginAlreadyShown) setTimeout(()=>{ try{ (phoneEl||pinEl)?.focus(); }catch(_){} }, 120);
}

async function loginCustomer(){
  const err=$('cust-login-error');
  if(typeof armadaDeferUntilBoot==='function'&&armadaDeferUntilBoot('customer',loginCustomer,t=>{ if(err) err.textContent=t; })) return;
  const rawLogin=String((($('cust-login-phone')||{}).value||'')).trim();
  const loginDigits=rawLogin.replace(/\D/g,'');
  const phone=(loginDigits.length===10||loginDigits.length===12)?loginDigits:formatPhone(rawLogin);
  const pin=(($('cust-login-pin')||{}).value||'').trim();
  if(!phone){ if(err) err.textContent='Укажите телефон или ИНН'; return; }
  if(pin.length<4){ if(err) err.textContent='PIN от 4 цифр'; return; }
  let co=null;
  let apiFail=null;
  if(navigator.onLine!==false && typeof armadaApiVerifyCustomer==='function' && API_BASE){
    if(err) err.textContent='Проверка PIN…';
    const scope=typeof getPortalScope==='function'?getPortalScope():null;
    let verified=await armadaApiVerifyCustomer(phone, pin, scope);
    if(verified&&verified.__verifyFail&&verified.status===401&&scope){
      verified=await armadaApiVerifyCustomer(phone, pin, null);
    }
    if(verified&&verified.company){
      co=verified.company;
      const local=(state.companies||[]).find(c=>c.id===co.id);
      if(local) co={...local, ...co, portalPin:local.portalPin||''};
    }else if(verified&&verified.__verifyFail){
      apiFail=verified;
      if(verified.status===429){
        if(err) err.textContent='Слишком много попыток входа. Подождите 15 минут и повторите.';
        return;
      }
      if(verified.error==='timeout'||verified.status===0){
        if(err) err.textContent='Сервер не ответил вовремя. Проверьте интернет и попробуйте снова.';
        return;
      }
    }
    if(err&&err.textContent==='Проверка PIN…') err.textContent='';
  }
  if(!co && !(state.companies||[]).length && typeof initCloudSync==='function'){
    if(err) err.textContent='Загрузка данных…';
    try{
      await Promise.race([
        initCloudSync(),
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('sync_timeout')),8000)),
      ]);
    }catch(_){}
    if(typeof initPortalScopeFromPage==='function') initPortalScopeFromPage();
    const scopeHint=$('cust-login-scope');
    if(scopeHint){
      const label=portalScopeCarrierLabel();
      scopeHint.textContent=label?`Портал перевозчика: ${label}`:'';
      scopeHint.style.display=label?'block':'none';
    }
    if(err&&err.textContent==='Загрузка данных…') err.textContent='';
  }
  if(!co) co=findCustomerPortalCompany(phone, pin);
  if(!co){
    if(err) err.textContent=customerPortalLoginFailMessage(phone, pin, apiFail);
    return;
  }
  if(typeof armadaClearRoleSessionsExcept==='function') armadaClearRoleSessionsExcept('customer');
  currentCustomer={
    companyId:co.id, name:co.name, phone:formatPhone(co.portalPhone),
    spaceId:co.spaceId||null, inn:String(co.inn||'').trim()
  };
  saveCustomerSession();
  setArmadaCustomerPortalActive(true);
  const seen=loadCustomerOrderSeen();
  customerOrders().forEach(o=>{ if(o&&o.id) seen[o.id]=customerOrderStatusTag(o); });
  saveCustomerOrderSeen(seen);
  loadCustomerOrderDraftRaw();
  showCustomerPortal();
  if(navigator.onLine!==false && typeof armadaManualServerRefresh==='function'){
    armadaManualServerRefresh('customer-login', 15000).catch(()=>{});
  }
}

async function logoutCustomer(){
  if(typeof armadaConfirm==='function'){
    const ok=await armadaConfirm({title:'Выйти из кабинета?', message:'', okLabel:'Выйти'});
    if(!ok) return;
  }
  currentCustomer=null;
  setArmadaCustomerPortalActive(false);
  clearCustomerSession();
  if(typeof armadaStateEtagClear==='function') armadaStateEtagClear();
  if(getEntryMode()==='customer') openCustomerLogin();
  else armadaGoPublicLanding();
}

