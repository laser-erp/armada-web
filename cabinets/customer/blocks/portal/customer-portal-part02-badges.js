/* АРМАДА customer-portal — счётчики вкладок, общие уведомления, поиск компании, сообщения об ошибках входа, сохранение сессии. Фаза 7.4: деление customer-portal-part02.js, перенос без изменений. */
function customerOrdersTabBadgeCount(){
  if(!currentCustomer||typeof customerOrders!=='function') return 0;
  return customerOrders().filter(o=>{
    if(typeof customerEtrnT1Pending==='function'&&customerEtrnT1Pending(o)) return true;
    if(typeof customerEtrnT1WaitingPhase==='function'&&customerEtrnT1WaitingPhase(o)) return true;
    return false;
  }).length;
}
function syncCustomerOrdersTabBadge(){
  const badge=$('cust-orders-badge');
  if(!badge) return;
  const n=customerOrdersTabBadgeCount();
  if(n>0){ badge.hidden=false; badge.textContent=n>9?'9+':String(n); }
  else badge.hidden=true;
}
function renderCustomerGlobalAlerts(){
  const host=$('cust-global-alerts');
  if(!host||!currentCustomer){
    if(host){ host.hidden=true; host.innerHTML=''; }
    return;
  }
  const html=typeof customerEtrnT1BannerHtml==='function'?customerEtrnT1BannerHtml({ compact:true }):'';
  if(html){
    host.innerHTML=html;
    host.hidden=false;
    if(typeof wireCustomerEtrnT1==='function') wireCustomerEtrnT1(host);
  }else{
    host.hidden=true;
    host.innerHTML='';
  }
}

function findCustomerPortalCompany(phone, pin, scope){
  const ph=formatPhone(phone);
  const p=String(pin||'').trim();
  if(!ph||p.length<4) return null;
  // 14.12: вход заказчика по ИНН (10/12 цифр) + PIN — без телефона
  const rawDigits=String(phone||'').replace(/\D/g,'');
  const innLogin=(rawDigits.length===10||rawDigits.length===12)?rawDigits:'';
  const sc=resolvePortalScope(scope||getPortalScope());
  return (state.companies||[]).find(c=>{
    if(sc&&sc.companyId && c.id!==sc.companyId) return false;
    if(sc&&sc.spaceId && c.spaceId!==sc.spaceId) return false;
    return companyHasRole(c,'customer') && c.portalEnabled
      && (formatPhone(c.portalPhone)===ph || (innLogin && String(c.inn||'').trim()===innLogin))
      && String(c.portalPin)===p;
  })||null;
}
function customerPortalLoginFailMessage(phone, pin, apiFail){
  const wrongCreds='Неверный телефон или PIN';
  const portalOff='Неверный телефон или PIN, либо доступ в портал не включён — уточните у перевозчика';
  if(apiFail&&apiFail.__verifyFail){
    const err=String(apiFail.error||'').toLowerCase();
    if(err==='timeout'||err==='network_error') return 'Сервер не ответил вовремя. Проверьте интернет и повторите вход.';
    if(err==='rate_limited') return 'Слишком много попыток входа. Подождите 15 минут и повторите.';
    if(err==='invalid_credentials'||err==='invalid credentials'||apiFail.status===401) return wrongCreds;
    if(/portal.*disabled|portal_disabled|portal off/i.test(err)) return portalOff;
    if(apiFail.status===403) return portalOff;
    if(apiFail.status>=500) return 'Сервер временно недоступен. Повторите через минуту.';
  }
  const ph=formatPhone(phone);
  const p=String(pin||'').trim();
  const sc=resolvePortalScope(typeof getPortalScope==='function'?getPortalScope():null);
  const inScope=(state.companies||[]).filter(c=>{
    if(sc&&sc.companyId && c.id!==sc.companyId) return false;
    if(sc&&sc.spaceId && c.spaceId!==sc.spaceId) return false;
    return companyHasRole(c,'customer');
  });
  const byPhone=inScope.find(c=>formatPhone(c.portalPhone)===ph);
  if(byPhone){
    if(!byPhone.portalEnabled) return portalOff;
    if(String(byPhone.portalPin||'')!==p) return wrongCreds;
  }
  if(navigator.onLine===false) return 'Нет связи — проверьте интернет и повторите';
  return wrongCreds;
}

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
