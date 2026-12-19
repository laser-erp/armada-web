/* Функции из onboarding.js (positionTooltip, renderTooltip, reposition, runStep …) — перенесено без изменений, фаза 7.4. Грузится ДО onboarding.js.
   17.12 (task-49): при каждом шаге цель прокручивается в кадр (scrollIntoView block:center), подсвечивается
   и тултип ставится рядом так, чтобы не перекрывать цель; скрытая/отсутствующая цель ведёт к fallback-разделу.
   Для целей внутри stacking-контейнеров (сайдбар/топбар) контейнер поднимается над оверлеем (.onboard-elevate). */
let onbElevated=[];
let onbSettleTimer=0;
let onbScrollHandler=null;

function onbClearElevated(){
  onbElevated.forEach(el=>{ try{ if(el&&el.classList) el.classList.remove('onboard-elevate'); }catch(_){} });
  onbElevated=[];
}

/** Поднимаем над оверлеем (z-index 10000) предков цели, которые образуют stacking context. */
function onbElevateAncestors(target){
  onbClearElevated();
  let p=target&&target.parentElement;
  while(p && p!==document.body && p!==document.documentElement){
    let cs=null;
    try{ cs=typeof getComputedStyle==='function'?getComputedStyle(p):null; }catch(_){ cs=null; }
    if(cs){
      const stacking=cs.zIndex!=='auto' || cs.transform!=='none' || cs.filter!=='none' || cs.perspective!=='none'
        || cs.position==='fixed' || cs.position==='sticky' || (parseFloat(cs.opacity)<1);
      const known=/\b(admin-sidebar|admin-topbar|cust-side|cust-topbar|driver-tabbar|driver-nav|owner-driver-nav)\b/.test(String(p.className||''))
        || ['admin-sidebar','admin-topbar','cust-side'].includes(String(p.id||''));
      if((stacking||known) && !p.classList.contains('onboard-elevate')){
        p.classList.add('onboard-elevate');
        onbElevated.push(p);
      }
    }
    p=p.parentElement;
  }
}

function onbRect(el){
  if(!el) return null;
  try{ return el.getBoundingClientRect(); }catch(_){ return null; }
}
function onbClamp(v,min,max){ return Math.max(min, Math.min(v, max)); }
function onbOverlapArea(a, b){
  if(!a||!b) return 0;
  const x=Math.max(0, Math.min(a.left+a.width, b.right)-Math.max(a.left, b.left));
  const y=Math.max(0, Math.min(a.top+a.height, b.bottom)-Math.max(a.top, b.top));
  return x*y;
}
function onbSpotFits(s, vw, vh, edgeX, edgeY){
  return !!s && s.left>=edgeX-0.5 && s.top>=edgeY-0.5 && s.left+s.width<=vw-edgeX+0.5 && s.top+s.height<=vh-edgeY+0.5;
}
function onbSpotOverlaps(s, r, gap){
  if(!s||!r) return false;
  return !(s.left+s.width+gap<r.left || s.left-gap>r.right || s.top+s.height+gap<r.top || s.top-gap>r.bottom);
}
/** Позиция тултипа для конкретного размещения (без учёта границ экрана). */
function onbTooltipSpot(target, place, tw, th, edge, gap, dock){
  const r=onbRect(target);
  if(!r) return null;
  if(dock){
    const p=(place==='top')?'top':'bottom';
    const top=(p==='top')?r.top-gap-th:r.bottom+gap;
    return { left:edge, top, width:tw, height:th, place:p }; // width = vw - 2*edge
  }
  let top, left;
  if(place==='top'){ top=r.top-gap-th; left=r.left+(r.width/2)-(tw/2); }
  else if(place==='left'){ top=r.top+(r.height/2)-(th/2); left=r.left-gap-tw; }
  else if(place==='right'){ top=r.top+(r.height/2)-(th/2); left=r.right+gap; }
  else { top=r.bottom+gap; left=r.left+(r.width/2)-(tw/2); }
  return { left, top, width:tw, height:th, place:place||'bottom' };
}
/** Размеры тултипа после применения dock/ширины. */
function onbMeasureTooltip(dock, edge){
  if(!tooltipEl) return { w:320, h:200 };
  tooltipEl.style.left=''; tooltipEl.style.right=''; tooltipEl.style.top=''; tooltipEl.style.bottom=''; tooltipEl.style.transform='';
  tooltipEl.classList.remove('centered');
  if(dock){
    tooltipEl.classList.add('onboard-tooltip--mobile-dock');
    tooltipEl.style.maxWidth='none';
    tooltipEl.style.left=edge+'px'; tooltipEl.style.right=edge+'px';
  }else{
    tooltipEl.classList.remove('onboard-tooltip--mobile-dock');
    tooltipEl.style.maxWidth=`min(360px, calc(100vw - ${edge*2}px))`;
    tooltipEl.style.left='0px'; tooltipEl.style.top='0px';
  }
  const vw=window.innerWidth||390;
  return {
    w: dock ? (vw-edge*2) : (tooltipEl.offsetWidth||320),
    h: tooltipEl.offsetHeight||200
  };
}

function positionTooltip(target, placement, opts){
  if(!tooltipEl) return;
  opts=opts||{};
  const edge=isMobile()?MOBILE_TOUR_EDGE:8;
  const edgeY=opts.edgeY!=null?opts.edgeY:8;
  const vw=window.innerWidth||1440;
  const vh=window.innerHeight||900;
  if(!target){
    tooltipEl.style.left=''; tooltipEl.style.right=''; tooltipEl.style.top=''; tooltipEl.style.bottom=''; tooltipEl.style.transform='';
    tooltipEl.classList.remove('onboard-tooltip--mobile-dock');
    tooltipEl.classList.add('centered');
    tooltipEl.style.maxWidth=`min(360px, calc(100vw - ${edge*2}px))`;
    return;
  }
  const dock=isMobile();
  const dim=onbMeasureTooltip(dock, edge);
  const tw=dim.w, th=dim.h;
  const r=onbRect(target);
  if(!r){ tooltipEl.classList.add('centered'); return; }
  const gap=opts.gap!=null?opts.gap:12;
  const ovGap=Math.min(gap,4);
  const preferred=placement||'bottom';
  const prefs=[];
  const add=p=>{ if(p&&!prefs.includes(p)) prefs.push(p); };
  add(preferred);
  if(dock){ add('bottom'); add('top'); }
  else { add('bottom'); add('top'); add('right'); add('left'); }
  const spots=prefs.map(p=>onbTooltipSpot(target,p,tw,th,edge,gap,dock)).filter(Boolean);
  let chosen=null;
  // 1) полностью в экране и не перекрывает цель
  for(const s of spots){
    if(onbSpotFits(s,vw,vh,edge,edgeY) && !onbSpotOverlaps(s,r,ovGap)){ chosen=s; break; }
  }
  // 2) полностью в экране (перекрытие допустимо, если иначе никак) — минимальная площадь перекрытия
  if(!chosen){
    let best=null, bestArea=Infinity;
    for(const s of spots){
      if(!onbSpotFits(s,vw,vh,edge,edgeY)) continue;
      const a=onbOverlapArea(s,r);
      if(a<bestArea){ bestArea=a; best=s; }
    }
    if(best) chosen=best;
  }
  // 3) запасной вариант — прижать предпочтительную позицию к экрану
  if(!chosen){
    const s=onbTooltipSpot(target, dock?(preferred==='top'?'top':'bottom'):preferred, tw, th, edge, gap, dock);
    s.left=onbClamp(s.left, edge, Math.max(edge, vw-tw-edge));
    s.top=onbClamp(s.top, edgeY, Math.max(edgeY, vh-th-edgeY));
    chosen=s;
  }
  tooltipEl.style.maxWidth=dock?'none':`min(360px, calc(100vw - ${edge*2}px))`;
  if(dock){
    tooltipEl.classList.add('onboard-tooltip--mobile-dock');
    tooltipEl.style.left=edge+'px';
    tooltipEl.style.right=edge+'px';
    tooltipEl.style.top=Math.round(chosen.top)+'px';
  }else{
    tooltipEl.classList.remove('onboard-tooltip--mobile-dock');
    tooltipEl.style.left=Math.round(chosen.left)+'px';
    tooltipEl.style.top=Math.round(chosen.top)+'px';
  }
}

/** Ближайший предыдущий/следующий шаг с учётом skipIf (чтобы «Назад» не застревал на пропущенном шаге). */
function onbPrevStepIndex(){
  let i=stepIdx-1;
  while(i>=0){
    const s=steps[i];
    if(!(s && s.skipIf && s.skipIf())) return i;
    i--;
  }
  return -1;
}
function onbNextStepIndex(){
  let i=stepIdx+1;
  while(i<steps.length){
    const s=steps[i];
    if(!(s && s.skipIf && s.skipIf())) return i;
    i++;
  }
  return -1;
}

function renderTooltip(){
  if(!tooltipEl) return;
  const step=steps[stepIdx];
  if(!step) return;
  const prevIdx=onbPrevStepIndex();
  const nextIdx=onbNextStepIndex();
  const isLast=nextIdx<0;
  const isFirst=prevIdx<0;
  tooltipEl.innerHTML=`
      <div class="onboard-tooltip-inner">
        <div class="onboard-meta">${stepIdx+1} из ${steps.length}</div>
        <h3 class="onboard-title">${onbEsc(step.title)}</h3>
        <div class="onboard-body">${step.body}</div>
        <div class="onboard-actions">
          <button type="button" class="onboard-skip ghost">Пропустить</button>
          <div class="onboard-nav">
            ${!isFirst?'<button type="button" class="onboard-prev secondary">Назад</button>':''}
            <button type="button" class="onboard-next primary">${isLast?'Готово':'Далее'}</button>
          </div>
        </div>
      </div>`;
  tooltipEl.querySelector('.onboard-skip').onclick=()=>endTour(true);
  const prev=tooltipEl.querySelector('.onboard-prev');
  if(prev) prev.onclick=()=>{ const i=onbPrevStepIndex(); if(i<0) return; stepIdx=i; runStep(); };
  tooltipEl.querySelector('.onboard-next').onclick=()=>{
    const i=onbNextStepIndex();
    if(i<0){ endTour(); return; }
    stepIdx=i; runStep();
  };
}

/** Нижнее меню закреплено (absolute/fixed bottom) — его нельзя двигать scrollIntoView: оно уедет в середину экрана. */
function onbPinnedBottomNav(target){
  try{
    const nav=target && target.closest && target.closest('.driver-nav,.driver-tabbar,.owner-driver-nav');
    if(!nav) return false;
    const cs=getComputedStyle(nav);
    return cs.position==='absolute'||cs.position==='fixed'||cs.position==='sticky';
  }catch(_){ return false; }
}

/** Прокрутить цель в кадр (по центру) — для всех шагов; для высокой цели центрируем, затем onbFitTarget поправит. */
function onbScrollTargetIntoView(target){
  if(!target || typeof target.scrollIntoView!=='function' || onbPinnedBottomNav(target)) return;
  try{
    target.scrollIntoView({block:'center', inline:'nearest', behavior:'auto'});
  }catch(_){
    try{ target.scrollIntoView(); }catch(__){}
  }
}

/** Ближайший прокручиваемый предок цели (или null → window). */
function onbScrollParent(el){
  let p=el&&el.parentElement;
  while(p && p!==document.body && p!==document.documentElement){
    try{
      const cs=getComputedStyle(p);
      if(cs && /(auto|scroll|overlay)/.test(cs.overflowY) && p.scrollHeight>p.clientHeight+2) return p;
    }catch(_){}
    p=p.parentElement;
  }
  return null;
}
function onbScrollByDelta(target, delta){
  if(!target || !delta) return;
  const sp=onbScrollParent(target);
  if(sp){ try{ sp.scrollTop += delta; }catch(_){} }
  else { try{ window.scrollBy(0, delta); }catch(_){} }
}

/** Видимая область прокрутки цели: scroll-контейнер (например, #cust-portal-scroll под топбаром) или окно. */
function onbViewportFor(target){
  const sp=onbScrollParent(target);
  const vh=window.innerHeight||900;
  if(sp){
    const r=onbRect(sp);
    if(r) return { top: Math.max(0, Math.round(r.top)), bottom: Math.min(vh, Math.round(r.bottom)) };
  }
  return { top: 0, bottom: vh };
}

/** После первичной прокрутки: если тултип всё ещё перекрывает цель — подвинуть скролл так, чтобы оба поместились.
 *  Учитываем верх видимой области (на /z это топбар 56/64 px): шапка секции не должна уезжать под него. */
function onbFitTarget(target){
  if(!tooltipEl || !target || onbPinnedBottomNav(target)) return;
  const tr=onbRect(tooltipEl);
  const r=onbRect(target);
  if(!tr || !r) return;
  if(!rectsOverlap(tr, r, 4)) return;
  const vp=onbViewportFor(target);
  const gap=12;
  const th=tr.height||tooltipEl.offsetHeight||220;
  const bottomEdge=8;
  const availTop=vp.top+4;
  const availBottom=vp.bottom-bottomEdge;
  let desiredTop;
  let forcePlace='bottom';
  let tight=null;
  if(availTop + r.height + gap + th <= availBottom + 1){
    // цель + тултип помещаются: цель в верхнюю часть видимой области, тултип снизу
    desiredTop=availTop;
  }else if(vp.top + r.height + 6 + th <= vp.bottom - 1){
    // почти помещается (высокая карточка на телефоне): цель к верху видимой области, тултип снизу с зазором 6
    desiredTop=vp.top;
    tight={ gap:6, edgeY:2 };
  }else{
    // выше видимой области — прижимаем к верху, тултип снизу (минимальное перекрытие)
    desiredTop=vp.top;
  }
  const delta=r.top-desiredTop;
  if(Math.abs(delta)>=2) onbScrollByDelta(target, delta);
  const step=steps[stepIdx];
  const place=forcePlace||(step?stepPlacement(step):'bottom');
  requestAnimationFrame(()=>{
    if(!tooltipEl) return;
    const t=resolveTarget(step);
    const cur=t||target;
    positionTooltip(cur, place, tight);
  });
}

function reposition(){
  if(!tooltipEl) return;
  const step=steps[stepIdx];
  if(!step) return;
  const target=resolveTarget(step);
  clearHighlights();
  if(target){
    target.classList.add('onboard-highlight');
    onbElevateAncestors(target);
    positionTooltip(target, stepPlacement(step));
  } else {
    positionTooltip(null);
  }
  requestAnimationFrame(()=>{
    if(!tooltipEl) return;
    const step2=steps[stepIdx];
    if(!step2) return;
    const t=resolveTarget(step2);
    if(t) positionTooltip(t, stepPlacement(step2));
  });
}

/** Шаг: onEnter → прокрутка к цели → подсветка → тултип → доводка (перекрытие/переходы сайдбара). */
function onbEnterStep(){
  if(!tooltipEl) return;
  const step=steps[stepIdx];
  if(!step) return;
  if(step && step.onEnter) try{ step.onEnter(); }catch(_){}
  clearHighlights();
  let target=resolveTarget(step);
  if(target){
    onbScrollTargetIntoView(target);
    target.classList.add('onboard-highlight');
    onbElevateAncestors(target);
  }
  renderTooltip();
  if(target) positionTooltip(target, stepPlacement(step));
  else positionTooltip(null);
  requestAnimationFrame(()=>{
    if(!tooltipEl) return;
    const st=steps[stepIdx];
    if(!st) return;
    const t=resolveTarget(st);
    if(t){
      positionTooltip(t, stepPlacement(st));
      onbFitTarget(t);
    }
  });
  // Переходы (открытие сайдбара/смена вкладки) и шрифты: через 280 мс перепроверяем кадр.
  clearTimeout(onbSettleTimer);
  onbSettleTimer=setTimeout(()=>{
    if(!tooltipEl) return;
    const st=steps[stepIdx];
    if(!st) return;
    const t=resolveTarget(st);
    if(!t) return;
    const r=onbRect(t);
    if(!r) return;
    if(r.top<0 || r.bottom>(window.innerHeight||900) || r.left<0 || r.right>(window.innerWidth||1440)){
      onbScrollTargetIntoView(t);
    }
    clearHighlights();
    t.classList.add('onboard-highlight');
    onbElevateAncestors(t);
    positionTooltip(t, stepPlacement(st));
    onbFitTarget(t);
  }, 280);
}

function runStep(){
  while(stepIdx<steps.length && steps[stepIdx].skipIf && steps[stepIdx].skipIf()) stepIdx++;
  if(stepIdx>=steps.length){ endTour(); return; }
  if(!overlayEl){
    overlayEl=document.createElement('div');
    overlayEl.className='onboard-overlay';
    document.body.appendChild(overlayEl);
  }
  if(!tooltipEl){
    tooltipEl=document.createElement('div');
    tooltipEl.className='onboard-tooltip';
    tooltipEl.setAttribute('role','dialog');
    tooltipEl.setAttribute('aria-modal','true');
    document.body.appendChild(tooltipEl);
    window.addEventListener('resize', reposition);
    if(!onbScrollHandler){
      let scrollRaf=0;
      onbScrollHandler=()=>{
        if(scrollRaf) return;
        scrollRaf=requestAnimationFrame(()=>{ scrollRaf=0; reposition(); });
      };
      window.addEventListener('scroll', onbScrollHandler, { capture:true, passive:true });
    }
  }
  onbEnterStep();
}

function endTour(skipped){
  try{ const st=steps[stepIdx]; if(st && typeof st.onLeave==='function') st.onLeave(); }catch(_){}
  if(tourKey) mark(tourKey, skipped?{skipped:true}:undefined);
  destroyTour();
}

function startTour(key, tourSteps, opts){
  if(tourDisabled()) return;
  if(!tourSteps || !tourSteps.length) return;
  if(!opts || !opts.force){
    if(done(key)) return;
  }
  destroyWelcome();
  tourKey=key;
  steps=tourSteps;
  stepIdx=0;
  document.body.classList.add('onboard-active');
  runStep();
}

function destroyWelcome(){
  if(welcomeEl){ welcomeEl.remove(); welcomeEl=null; }
  if(!tooltipEl && !overlayEl) document.body.classList.remove('onboard-active');
}
