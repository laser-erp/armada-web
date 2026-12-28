/* Вторая половина core/app/app-load-driver-schedule-seen.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-load-driver-schedule-seen.js. */
function flushDriverSyncWhenOnline(){
  if(navigator.onLine===false) return;
  updateDriverNetHint();
  syncStatus='syncing';
  updateDriverNetHint();
  pushServerStateQueued()
    .then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else { syncStatus='ok'; updateDriverNetHint(); } })
    .catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB online flush'); else { syncStatus='error'; console.warn('PB online flush', err); updateDriverNetHint(); } });
  try{ pullRemoteUpdates('online'); }catch(_){}
}
/* markCloseShiftReminder → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
/* clearCloseShiftReminder → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
/** Напоминание закрыть смену — только после закрытия заказа или выбора стоянки. */
function shiftAwaitingClose(shift){
  const s=shift||state.shift||findOpenShift();
  if(!s || s.endedAt || s.abandoned) return false;
  // Не шумим постоянно: только если явно отметили «пора закрывать смену»
  const flagged=!!(state.pendingCloseShiftReminder || s.pendingCloseShiftReminder);
  if(!flagged) return false;
  if(/^closeShiftFuel|^closeShiftParking$|^closeShiftStaysLoaded$/.test(state.orderStep||'')) return false;
  if(!isEtoDone(s) && !etoFieldsComplete(s)) return false;
  if(inProgressOrder()||enRouteOrder()) return false;
  if(typeof driverOrdersBlockCloseShift==='function' && driverOrdersBlockCloseShift()) return false;
  return true;
}
/* maybeNudgeCloseShift → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
function renderDriverBanner(){
  const box=$('driver-banner'); if(!box) return;
  const enRoute=awaitingArrive();
  const pending=typeof driverPendingForBanner==='function'?driverPendingForBanner():assignedPending();
  const awaitOdo=typeof driverAwaitingOdoOrder==='function'?driverAwaitingOdoOrder():null;
  const needClose=shiftAwaitingClose();
  const etrnHtml=typeof driverEtrnBannerHtml==='function'?driverEtrnBannerHtml():'';
  if(!enRoute.length && !pending.length && !needClose && !etrnHtml && !awaitOdo){
    box.classList.remove('show','remind-close'); box.innerHTML='';
    updateDriverNetHint();
    return;
  }
  let html='';
  if(awaitOdo){
    if(state.orderStep==='departAssignedOdometer'){
      const shift=state.shift||findOpenShift();
      const eto=typeof departOdometerSameAsEto==='function'&&shift?departOdometerSameAsEto(shift):null;
      html+=`<strong>Заказ №${awaitOdo.sequentialNumber} — подтвердите выезд</strong>
        <p>${esc(routeText(awaitOdo))}<br>${eto!=null?`Нажмите «${eto} км (как при ЕТО)» внизу.`:'Введите одометр в широком поле ниже.'}</p>`;
    } else {
      html+=`<strong>Заказ №${awaitOdo.sequentialNumber} — одометр на загрузке</strong>
        <p>${esc(routeText(awaitOdo))}<br>Введите одометр по прибытию в поле ниже и нажмите «Готово».</p>`;
    }
  }
  enRoute.slice(0,1).forEach(o=>{
    html+=`<strong>Заказ №${o.sequentialNumber} — в пути на загрузку</strong>
      <p>${esc(routeText(o))}<br>На «Главной» внизу: «Прибыл на загрузку» и одометр.</p>`;
  });
  if(pending.length){
    const p=pending[0];
    html+=`<strong>Заказ №${p.sequentialNumber} назначен</strong>
      <p>${esc(routeText(p))}<br>На «Главной»: «Выехал» и одометр со стоянки.</p>`;
  }
  if(needClose){
    const s=state.shift||findOpenShift();
    const n=(s && s.orders||[]).filter(o=>o && !o.cancelled && (o.closedAt||looksClosedOrder(o))).length;
    const prev=s && localDayKey(s.startedAt) && localDayKey(s.startedAt)<localDayKey(new Date());
    html+=`<strong>Не забудьте закрыть смену</strong>
      <p>${prev?'Смена со вчера ещё открыта. ':''}${n?`Закрыто заказов: ${n}. `:''}Нажмите «Закрыть смену» и укажите одометр на стоянке.</p>
      <div class="banner-actions"><button type="button" class="primary banner-close-shift">Закрыть смену</button></div>`;
    box.classList.add('remind-close');
  } else {
    box.classList.remove('remind-close');
  }
  if(etrnHtml) html+=etrnHtml;
  box.innerHTML=html;
  box.classList.add('show');
  document.querySelectorAll('.banner-depart').forEach(b=>b.onclick=()=>beginDepart(b.dataset.id));
  document.querySelectorAll('.banner-arrive').forEach(b=>b.onclick=()=>beginArrive(b.dataset.id));
  document.querySelectorAll('.banner-close-shift').forEach(b=>b.onclick=()=>startCloseShift());
  if(typeof wireDriverEtrnBannerButtons==='function') wireDriverEtrnBannerButtons(box);
  if(typeof refreshDriverEtrnFromApi==='function') refreshDriverEtrnFromApi().then(changed=>{
    if(changed && typeof renderDriverBanner==='function') renderDriverBanner();
  });
  maybeDriverActionNotify(false);
  updateDriverNetHint();
}
function isSameLocalDay(iso, now){
  if(!iso) return false;
  const d=new Date(iso), n=now||new Date();
  if(Number.isNaN(d.getTime())) return false;
  return d.getFullYear()===n.getFullYear() && d.getMonth()===n.getMonth() && d.getDate()===n.getDate();
}
/** Календарный день Europe/Moscow (ЕТО водителя, смены). */
function moscowDayKey(iso){
  if(!iso) return '';
  const d=iso instanceof Date?iso:new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
}
