/* БАГИ №182 («ок» Евгения 09.11): срок входа истёк — сказать прямо и что сделать, а не молчать на старых данных. */
const ARMADA_SESSION_EXPIRED_TEXT='В целях безопасности мы вышли из вашей учётной записи. Войдите снова для продолжения работы.';
function armadaShowSessionExpiredNotice(){
  if(typeof document==='undefined'||!document.body) return false;
  // только тому, кто был внутри кабинета (на экране входа 401 — норма)
  let inside=false;
  try{
    inside=!!((typeof currentAdmin!=='undefined'&&currentAdmin)||(typeof DRIVER!=='undefined'&&DRIVER)||(typeof currentCustomer!=='undefined'&&currentCustomer));
  }catch(_){}
  if(!inside) return false;
  if(document.getElementById('armada-session-expired')) return true;
  const el=document.createElement('div');
  el.id='armada-session-expired';
  el.setAttribute('role','alert');
  el.style.cssText='position:fixed;top:0;left:0;right:0;z-index:9999;background:#b3261e;color:#fff;padding:10px 16px;font:600 14px/1.4 system-ui,sans-serif;text-align:center';
  el.textContent=ARMADA_SESSION_EXPIRED_TEXT;
  document.body.appendChild(el);
  return true;
}
function armadaHideSessionExpiredNotice(){
  const el=typeof document!=='undefined'&&document.getElementById('armada-session-expired');
  if(el&&el.parentNode) el.parentNode.removeChild(el);
}

/** №182 (Евгений 09.11): срок входа истёк — логиста выводим сразу (без вопроса «Выйти?») и показываем экран входа с причиной. */
function armadaHandleSessionExpired(){
  let inside=false;
  try{ inside=!!(typeof currentAdmin!=='undefined'&&currentAdmin); }catch(_){}
  if(inside){
    try{
      if(typeof stopPresenceHeartbeat==='function') stopPresenceHeartbeat();
      currentAdmin=null;
      if(typeof clearAdminSession==='function') clearAdminSession();
      if(typeof clearAdminPinOk==='function') clearAdminPinOk();
      if(typeof setArmadaApiToken==='function') setArmadaApiToken('');
      if(typeof armadaStateEtagClear==='function') armadaStateEtagClear();
      if(typeof updateAdminChrome==='function') updateAdminChrome();
      if(typeof getEntryMode==='function'&&getEntryMode()==='admin'&&typeof goEntryLanding==='function') goEntryLanding('admin');
      else if(typeof armadaGoPublicLanding==='function') armadaGoPublicLanding();
    }catch(e){ console.warn('session expired logout', e); }
    // после выхода currentAdmin=null — полосу показываем без проверки «внутри»
    return armadaShowSessionExpiredBanner();
  }
  return armadaShowSessionExpiredNotice();
}
function armadaShowSessionExpiredBanner(){
  if(typeof document==='undefined'||!document.body) return false;
  if(document.getElementById('armada-session-expired')) return true;
  const el=document.createElement('div');
  el.id='armada-session-expired';
  el.setAttribute('role','alert');
  el.style.cssText='position:fixed;top:0;left:0;right:0;z-index:9999;background:#b3261e;color:#fff;padding:10px 16px;font:600 14px/1.4 system-ui,sans-serif;text-align:center';
  el.textContent=ARMADA_SESSION_EXPIRED_TEXT;
  document.body.appendChild(el);
  return true;
}
