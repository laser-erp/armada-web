/* АРМАДА driver-cabinet — блок 02 */
function syncDriverMainVisibility(){
  const onPanel=!!document.querySelector('#driver .driver-panel.show');
  const needBar=typeof driverNeedsMainInputBar==='function'&&driverNeedsMainInputBar();
  const homeEl=$('driver-home');
  const chat=$('chat');
  const bar=$('input-bar');
  const banner=$('driver-banner');
  const driver=$('driver');
  if(homeEl) homeEl.style.display=(onPanel&&!needBar)?'none':(DRIVER?'flex':'none');
  if(chat && DRIVER && document.querySelector('#driver.show')){
    chat.innerHTML='';
    chat.style.display='none';
    chat.setAttribute('aria-hidden','true');
  }
  if(bar) bar.style.display=(onPanel&&!needBar)?'none':'';
  if(banner&&onPanel&&!needBar) banner.classList.remove('show');
  if(driver) driver.classList.toggle('driver-home-compact', (!onPanel||needBar) && !!DRIVER);
}
function driverEtoFlowStep(){
  if(state.orderStep==='closePrevShiftParking') return true;
  return ['chooseVehicle','odometer','fuel','gur','coolant','lights','oil'].includes(state.step);
}
/** Открытая смена для UI ЕТО: sync + findOpenShift (копия из state.shifts, не устаревший state.shift). */
function driverEtoShift(){
  if(typeof syncOpenShiftRuntime==='function' && DRIVER && state.orderStep!=='closePrevShiftParking'){
    syncOpenShiftRuntime();
  }
  const open=typeof findOpenShift==='function'?findOpenShift():null;
  if(open && !open.endedAt && !open.abandoned){
    state.shift=open;
    return open;
  }
  if(state.shift && !state.shift.endedAt && !state.shift.abandoned) return state.shift;
  return null;
}
/** ЕТО «на сегодня» — тот же критерий, что строка «ЕТО на сегодня пройден» (день по Москве). */
function driverIsEtoDoneToday(shift){
  if(!shift) return false;
  const sameDay=typeof isSameMoscowDay==='function'?isSameMoscowDay:isSameLocalDay;
  if(shift.lockEto && typeof etoFieldsComplete==='function' && etoFieldsComplete(shift)) return true;
  if(shift.completedAt && sameDay(shift.completedAt)) return true;
  if(!sameDay(shift.startedAt)) return false;
  if(typeof etoFieldsComplete==='function' && etoFieldsComplete(shift)) return true;
  return !!(shift.vehiclePlate && shift.odometer!=null && shift.fuelLiters!=null
    && (shift.gur||shift.powerSteeringLevel)
    && (shift.coolant||shift.coolantLevel)
    && (shift.oil||shift.engineOilLevel));
}
function driverEtoPanelShowsDone(){
  const s=driverEtoShift();
  if(!s) return false;
  return driverIsEtoDoneToday(s) && !driverEtoFlowStep();
}
function driverEtoNeedsAttention(){
  const s=driverEtoShift();
  if(!s) return false;
  return !driverEtoPanelShowsDone();
}
function updateDriverEtoBadge(){
  const badge=$('drv-eto-badge');
  if(!badge) return;
  const need=driverEtoNeedsAttention();
  badge.hidden=!need;
  badge.textContent=driverEtoFlowStep()?'…':'!';
}
function showDriverHome(){
  hideDriverPanels();
  setDriverNav('btn-home');
  syncDriverMainVisibility();
  if(typeof renderDriverBanner==='function') renderDriverBanner();
  updateDriverChrome();
  renderDriverHome();
  updateDriverEtoBadge();
}
function showEto(){
  openDriverPanel('eto-panel','btn-eto');
  renderChat();
  renderEtoPanel();
  updateDriverEtoBadge();
}
function driverTodayLabel(){
  const d=new Date();
  const dd=String(d.getDate()).padStart(2,'0');
  const mm=String(d.getMonth()+1).padStart(2,'0');
  const yyyy=d.getFullYear();
  return `${dd}.${mm}.${yyyy}`; // 14.12 БАГИ №224: дата «13.12.2026», не «13:12:2026»
}
function driverHomeActiveOrders(){
  return (state.orders||[])
    .filter(o=>o && !looksClosedOrder(o) && !o.cancelledAt && !o.onExchange && orderBelongsToDriver(o))
    .sort((a,b)=>(a.sequentialNumber||0)-(b.sequentialNumber||0));
}
function driverHomeStats(){
  const s=(state.shift&&!state.shift.endedAt)?state.shift:(findOpenShift()||null);
  const todayKey=typeof moscowDayKey==='function'?moscowDayKey(new Date()):dayKeyFromIso(new Date().toISOString());
  const mine=(state.orders||[]).filter(o=>o && !o.cancelledAt && orderBelongsToDriver(o));
  const inShiftIds=new Set(((s&&s.orders)||[]).map(o=>o&&o.id).filter(Boolean));
  const today=mine.filter(o=>{
    if(inShiftIds.has(o.id)) return true;
    return (typeof orderServiceDayKey==='function'?orderServiceDayKey(o):dayKeyFromIso(o.closedAt||o.createdAt))===todayKey;
  });
  const done=today.filter(o=>looksClosedOrder(o));
  const active=driverHomeActiveOrders();
  const kmDisp=typeof driverDayKmDisplay==='function'?driverDayKmDisplay(s, today):{km:0,hint:''};
  // 29.12: «Км сегодня» — одно число с сервера (day-*), как в «Итоге дня»/«Сверке дня».
  if(typeof orderDaySummaryFor==='function'){
    const sum=orderDaySummaryFor(todayKey);
    if(sum && sum.totals && sum.totals.km!=null){ kmDisp.km=sum.totals.km; kmDisp.hint=''; }
  }
  let pay=0;
  today.forEach(o=>{ const p=effectivePay(o); if(p!=null) pay+=p; });
  let shiftCls='';
  let shiftVal='Нет';
  if(s){
    if(shiftAwaitingClose(s)){ shiftVal='Закрыть'; shiftCls='warn'; }
    else if(!isEtoDone(s)){ shiftVal='ЕТО'; shiftCls='warn'; }
    else if(typeof shiftLineAdmitted==='function' && !shiftLineAdmitted(s)){ shiftVal='Допуск'; shiftCls='warn'; }
    else { shiftVal='На линии'; shiftCls='ok'; }
  }
  return {s, km:kmDisp.km, kmHint:kmDisp.hint, done:done.length, activeCount:active.length, pay, shiftVal, shiftCls, active};
}
