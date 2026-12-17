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

function clearHighlights(){
  document.querySelectorAll('.onboard-highlight').forEach(el=>el.classList.remove('onboard-highlight'));
  if(typeof onbClearElevated==='function') onbClearElevated();
}

function destroyTour(){
  clearHighlights();
  if(overlayEl){ overlayEl.remove(); overlayEl=null; }
  if(tooltipEl){ tooltipEl.remove(); tooltipEl=null; }
  window.removeEventListener('resize', reposition);
  if(typeof onbScrollHandler!=='undefined' && onbScrollHandler){ window.removeEventListener('scroll', onbScrollHandler, true); onbScrollHandler=null; }
  if(typeof onbSettleTimer!=='undefined' && onbSettleTimer){ clearTimeout(onbSettleTimer); onbSettleTimer=0; }
  if(!welcomeEl) document.body.classList.remove('onboard-active');
}

/** Элемент реально виден (не display:none/hidden/нулевой rect). */
function onbIsVisible(el){
  if(!el || !el.isConnected) return false;
  try{
    if(el.hidden) return false;
    if(el.closest && el.closest('[hidden]')) return false;
    const cs=typeof getComputedStyle==='function'?getComputedStyle(el):null;
    if(cs && (cs.display==='none' || cs.visibility==='hidden' || cs.visibility==='collapse' || parseFloat(cs.opacity)===0)) return false;
    const r=el.getBoundingClientRect();
    return !!r && r.width>0.5 && r.height>0.5;
  }catch(_){ return false; }
}

/** Селектор/функция/id → элемент. Поддерживает CSS-селекторы (для целей и fallback). */
function onbResolveSelector(sel){
  if(!sel) return null;
  try{
    if(typeof sel==='function') return sel()||null;
    if(typeof sel==='object' && sel.nodeType===1) return sel;
    const s=String(sel).trim();
    if(!s) return null;
    if(/^[A-Za-z0-9_-]+$/.test(s)) return document.getElementById(s) || document.querySelector('#'+s);
    return document.querySelector(s);
  }catch(_){ return null; }
}

/** Кандидаты цели: target + fallback/fallbackTarget(s)/fallbacks. */
function onbStepCandidates(step){
  const out=[];
  const add=v=>{ if(v==null) return; if(Array.isArray(v)) v.forEach(add); else out.push(v); };
  if(step){
    add(step.target);
    add(step.fallback);
    add(step.fallbackTarget);
    add(step.fallbackTargets);
    add(step.fallbacks);
  }
  return out;
}

/** Цель шага: первый ВИДИМЫЙ кандидат (target → fallback-раздел). Если все скрыты — первый найденный. */
function resolveTarget(step){
  if(!step) return null;
  const cands=onbStepCandidates(step);
  let first=null;
  for(const c of cands){
    const el=onbResolveSelector(c);
    if(!el) continue;
    if(!first) first=el;
    if(onbIsVisible(el)) return el;
  }
  return first;
}
function stepPlacement(step){
  const p=step&&step.placement;
  return typeof p==='function'?p():p;
}
function tooltipRect(){
  if(!tooltipEl) return null;
  return tooltipEl.getBoundingClientRect();
}
function rectsOverlap(a, b, gap){
  gap=gap==null?8:gap;
  return !(a.right+gap<b.left || a.left-gap>b.right || a.bottom+gap<b.top || a.top-gap>b.bottom);
}
function pickPlacement(target, preferred){
  if(!target) return 'center';
  const r=target.getBoundingClientRect();
  const vh=window.innerHeight;
  const above=r.top;
  const below=vh-r.bottom;
  let place=preferred||'bottom';
  if(isMobile()){
    if(place==='left'||place==='right') place='bottom';
    const th=tooltipEl?(tooltipEl.offsetHeight||220):220;
    if(place==='bottom'&&below<th+MOBILE_TOUR_EDGE+12&&above>below) place='top';
    if(place==='top'&&above<th+MOBILE_TOUR_EDGE+12&&below>=above) place='bottom';
    return place;
  }
  if(place==='bottom'&&below<160&&above>below) place='top';
  if(place==='top'&&above<160&&below>=above) place='bottom';
  return place;
}
