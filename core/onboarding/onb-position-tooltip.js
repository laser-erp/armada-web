/* Функции из onboarding.js (positionTooltip, renderTooltip, reposition, runStep …) — перенесено без изменений, фаза 7.4. Грузится ДО onboarding.js. */
function positionTooltip(target, placement){
  if(!tooltipEl) return;
  const margin=12;
  const edge=isMobile()?MOBILE_TOUR_EDGE:8;
  const vw=window.innerWidth;
  const vh=window.innerHeight;
  tooltipEl.style.left='';
  tooltipEl.style.right='';
  tooltipEl.style.top='';
  tooltipEl.style.bottom='';
  tooltipEl.style.width='';
  tooltipEl.style.transform='';
  tooltipEl.classList.remove('centered','onboard-tooltip--mobile-dock');

  if(!target){
    tooltipEl.classList.add('centered');
    tooltipEl.style.maxWidth=`min(360px, calc(100vw - ${edge*2}px))`;
    return;
  }
  tooltipEl.classList.remove('centered');
  const r=target.getBoundingClientRect();
  const place=pickPlacement(target, placement);
  if(isMobile()){
    tooltipEl.classList.add('onboard-tooltip--mobile-dock');
    tooltipEl.style.maxWidth='none';
    tooltipEl.style.left=edge+'px';
    tooltipEl.style.right=edge+'px';
    const th=tooltipEl.offsetHeight||200;
    if(place==='top'){
      tooltipEl.style.top=Math.max(edge, r.top-margin-th)+'px';
    }else{
      const top=r.bottom+margin;
      tooltipEl.style.top=Math.min(top, vh-th-edge)+'px';
    }
    requestAnimationFrame(()=>{
      const tr=tooltipRect();
      if(tr&&rectsOverlap(tr, r, 10)){
        if(place==='bottom') tooltipEl.style.top=Math.max(edge, r.top-margin-(tr.height||th))+'px';
        else tooltipEl.style.top=Math.min(r.bottom+margin, vh-(tr.height||th)-edge)+'px';
      }
    });
    return;
  }
  tooltipEl.style.maxWidth=`min(360px, calc(100vw - ${edge*2}px))`;
  const th=tooltipEl.offsetHeight||200;
  const tw=tooltipEl.offsetWidth||320;
  let top;
  let left;
  if(place==='top'){
    top=r.top-margin-th;
    left=r.left+(r.width/2)-(tw/2);
  } else if(place==='left'){
    top=r.top+(r.height/2)-(th/2);
    left=r.left-margin-tw;
  } else if(place==='right'){
    top=r.top+(r.height/2)-(th/2);
    left=r.right+margin;
  } else {
    top=r.bottom+margin;
    left=r.left+(r.width/2)-(tw/2);
  }
  left=Math.max(edge, Math.min(left, vw-tw-edge));
  top=Math.max(edge, Math.min(top, vh-th-edge));
  tooltipEl.style.left=left+'px';
  tooltipEl.style.top=top+'px';
  requestAnimationFrame(()=>{
    const tr=tooltipRect();
    if(tr&&rectsOverlap(tr, r, 6)){
      if(place==='bottom'||place==='right'){
        tooltipEl.style.top=Math.max(edge, r.top-margin-(tr.height||th))+'px';
      }else if(place==='top'){
        tooltipEl.style.top=Math.min(r.bottom+margin, vh-(tr.height||th)-edge)+'px';
      }
    }
  });
}

function renderTooltip(){
  if(!tooltipEl) return;
  const step=steps[stepIdx];
  const isLast=stepIdx>=steps.length-1;
  const isFirst=stepIdx===0;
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
  if(prev) prev.onclick=()=>{ stepIdx--; runStep(); };
  tooltipEl.querySelector('.onboard-next').onclick=()=>{
    if(isLast) endTour();
    else { stepIdx++; runStep(); }
  };
}

function reposition(){
  if(!tooltipEl) return;
  const step=steps[stepIdx];
  const target=resolveTarget(step);
  clearHighlights();
  if(target){
    target.classList.add('onboard-highlight');
    positionTooltip(target, stepPlacement(step));
  } else {
    positionTooltip(null);
  }
  renderTooltip();
  requestAnimationFrame(()=>{
    const t=resolveTarget(step);
    if(t) positionTooltip(t, stepPlacement(step));
  });
}

function runStep(){
  while(stepIdx<steps.length && steps[stepIdx].skipIf && steps[stepIdx].skipIf()) stepIdx++;
  if(stepIdx>=steps.length){ endTour(); return; }
  const step=steps[stepIdx];
  if(step && step.onEnter) try{ step.onEnter(); }catch(_){}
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
    let scrollRaf=0;
    const onScroll=()=>{
      if(scrollRaf) return;
      scrollRaf=requestAnimationFrame(()=>{ scrollRaf=0; reposition(); });
    };
    window.addEventListener('scroll', onScroll, { capture:true, passive:true });
  }
  reposition();
}

function endTour(skipped){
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
