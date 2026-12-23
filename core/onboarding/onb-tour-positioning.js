/* Функции onboarding (clearHighlights … pickPlacement) — перенесено без изменений (разделение >200 строк). */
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
