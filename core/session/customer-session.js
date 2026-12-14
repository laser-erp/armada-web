/* АРМАДА core/session — только вход заказчика (/z). */
function saveCustomerSession(){
  if(!currentCustomer){ try{ localStorage.removeItem(CUSTOMER_SESSION_KEY); }catch(_){} return; }
  try{
    localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify({
      companyId:currentCustomer.companyId,
      phone:currentCustomer.phone,
      at:new Date().toISOString()
    }));
  }catch(_){}
}

function setArmadaCustomerPortalActive(on){
  try{ globalThis.ARMADA_CUSTOMER_PORTAL_ACTIVE=!!on; }catch(_){}
}

function clearCustomerSession(){
  try{ localStorage.removeItem(CUSTOMER_SESSION_KEY); }catch(_){}
}

function customerSessionPendingRaw(){
  let raw=null;
  try{ raw=JSON.parse(localStorage.getItem(CUSTOMER_SESSION_KEY)||'null'); }catch(_){ raw=null; }
  if(!raw||!raw.companyId) return null;
  return raw;
}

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

async function loginCustomer(){
  const err=$('cust-login-error');
  if(typeof armadaDeferUntilBoot==='function'&&armadaDeferUntilBoot('customer',loginCustomer,t=>{ if(err) err.textContent=t; })) return;
  const phone=formatPhone((($('cust-login-phone')||{}).value||'').trim());
  const pin=(($('cust-login-pin')||{}).value||'').trim();
  if(!phone){ if(err) err.textContent='Укажите телефон'; return; }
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
    try{ await armadaManualServerRefresh('customer-login', 15000); }catch(_){}
  }
}
