/* Функции из onboarding.js (userSuffix, storageKey, serverOnboardingDone, done …) — перенесено без изменений, фаза 7.4. Грузится ДО onboarding.js. */

function userSuffix(){
  try{
    if(typeof currentAdmin!=='undefined'&&currentAdmin&&currentAdmin.id) return 'adm_'+String(currentAdmin.id);
    if(typeof currentDriver!=='undefined'&&currentDriver&&currentDriver.id) return 'drv_'+String(currentDriver.id);
    if(typeof currentCustomer!=='undefined'&&currentCustomer&&currentCustomer.companyId) return 'cust_'+String(currentCustomer.companyId);
  }catch(_){}
  return '';
}
function storageKey(base){
  const s=userSuffix();
  return s?base+'_'+s:base;
}
function serverOnboardingDone(key){
  try{
    if(key===KEYS.admin&&typeof currentAdmin!=='undefined'&&currentAdmin){
      if(currentAdmin.onboardingDone) return true;
      if(typeof state!=='undefined'){
        const a=(state.admins||[]).find(x=>x&&x.id===currentAdmin.id);
        if(a&&a.onboardingDone) return true;
      }
    }
    if(key===KEYS.driver&&typeof currentDriver!=='undefined'&&currentDriver){
      if(currentDriver.onboardingDone) return true;
      if(typeof state!=='undefined'){
        const d=(state.drivers||[]).find(x=>x&&(x.id===currentDriver.id||(typeof samePersonName==='function'&&samePersonName(x.name,currentDriver.name))));
        if(d&&d.onboardingDone) return true;
      }
    }
    if(key===KEYS.customer&&typeof currentCustomer!=='undefined'&&currentCustomer&&typeof state!=='undefined'){
      const c=(state.companies||[]).find(x=>x&&x.id===currentCustomer.companyId);
      if(c&&c.portalOnboardingDone) return true;
    }
  }catch(_){}
  return false;
}
function done(key){
  try{
    const sk=storageKey(key);
    if(localStorage.getItem(sk)==='1') return true;
    if(serverOnboardingDone(key)) return true;
    if(!userSuffix()&&localStorage.getItem(key)==='1') return true;
  }catch(_){}
  return false;
}
function stampOnboardingDone(key, skipped){
  const at=new Date().toISOString();
  try{
    if(key===KEYS.admin&&typeof currentAdmin!=='undefined'&&currentAdmin){
      currentAdmin.onboardingDone=true;
      if(skipped) currentAdmin.onboardingSkipped=true;
      currentAdmin.onboardingDoneAt=at;
      if(typeof state!=='undefined'){
        const a=(state.admins||[]).find(x=>x&&x.id===currentAdmin.id);
        if(a){
          a.onboardingDone=true;
          if(skipped) a.onboardingSkipped=true;
          a.onboardingDoneAt=at;
        }
      }
    }
    if(key===KEYS.driver&&typeof currentDriver!=='undefined'&&currentDriver){
      currentDriver.onboardingDone=true;
      if(skipped) currentDriver.onboardingSkipped=true;
      currentDriver.onboardingDoneAt=at;
      if(typeof state!=='undefined'){
        const d=(state.drivers||[]).find(x=>x&&(x.id===currentDriver.id||(typeof samePersonName==='function'&&samePersonName(x.name,currentDriver.name))));
        if(d){
          d.onboardingDone=true;
          if(skipped) d.onboardingSkipped=true;
          d.onboardingDoneAt=at;
        }
      }
    }
    if(key===KEYS.customer&&typeof currentCustomer!=='undefined'&&currentCustomer&&typeof state!=='undefined'){
      const c=(state.companies||[]).find(x=>x&&x.id===currentCustomer.companyId);
      if(c){
        c.portalOnboardingDone=true;
        c.portalOnboardingDoneAt=at;
      }
    }
  }catch(_){}
}
function persistOnboardingDone(key, opts){
  stampOnboardingDone(key, !!(opts&&opts.skipped));
  try{
    if(typeof persistLocalOnly==='function') persistLocalOnly();
    else if(typeof persist==='function') persist();
  }catch(_){}
  try{
    if(key===KEYS.admin&&typeof patchAdminPayload==='function'&&typeof ensureArmadaApiToken==='function'){
      const a=(state.admins||[]).find(x=>x&&x.id===currentAdmin.id);
      if(a){
        const rev=a._entityRev!=null?Number(a._entityRev):null;
        ensureArmadaApiToken({}).then(()=>patchAdminPayload(a, rev))
          .then(r=>r&&r.data&&typeof applyTenantApiPayload==='function'?applyTenantApiPayload(r.data):null)
          .catch(()=>{});
      }
    }
    if(key===KEYS.driver&&typeof persistDriverCardImmediate==='function'){
      persistDriverCardImmediate({}).catch(()=>{});
    }
    if(key===KEYS.customer&&typeof persistCompanyImmediate==='function'&&currentCustomer&&currentCustomer.companyId){
      persistCompanyImmediate(currentCustomer.companyId).catch(()=>{});
    }
  }catch(_){}
  try{
    if(typeof persist==='function') persist();
  }catch(_){}
}
function mark(key, opts){
  const sk=storageKey(key);
  try{ localStorage.setItem(sk,'1'); }catch(_){}
  persistOnboardingDone(key, opts);
}
function tourDisabled(){
  try{
    if(new URLSearchParams(location.search).get('notour')==='1') return true;
  }catch(_){}
  return false;
}

function onbEsc(s){
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function isMobile(){ return window.matchMedia && window.matchMedia('(max-width:799px)').matches; }

/* Позиционирование тура вынесено в onb-tour-positioning.js (разделение >200 строк). */
