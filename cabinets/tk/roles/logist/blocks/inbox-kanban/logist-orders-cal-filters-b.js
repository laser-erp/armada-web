/* Вторая половина cabinets/tk/roles/logist/blocks/inbox-kanban/logist-orders-cal-filters.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ logist-orders-cal-filters.js. */
function adminOrdersForCalDay(orders, dayKey){
  if(!dayKey || dayKey==='без-даты') return [];
  return (orders||[]).filter(o=>{
    if(!o || o.cancelledAt) return false;
    // В верхнем блоке «по дате подачи» показываем только актуальные; закрытые остаются в группах дня.
    if(typeof looksClosedOrder==='function' && looksClosedOrder(o)) return false;
    if(typeof canAdminSeeOrder==='function' && !canAdminSeeOrder(o)) return false;
    if(typeof matchesOwnerFilter==='function' && !matchesOwnerFilter(o)) return false;
    const bookKey=typeof confirmedBookingDayKey==='function'?confirmedBookingDayKey(o):'';
    if(bookKey===dayKey) return true;
    // День подачи (vehicleAt) — как в «Итоге за день» и «Сверке дня».
    if(typeof orderServiceDayKey==='function') return orderServiceDayKey(o)===dayKey;
    const vehKey=dayKeyFromIso(o.vehicleAt);
    if(vehKey===dayKey) return true;
    return dayKeyFromIso(o.createdAt)===dayKey;
  });
}
function adminCalDayBookingsPanelHtml(dayKey, orders){
  if(!dayKey) return '';
  const list=adminOrdersForCalDay(orders, dayKey);
  const label=typeof driverHistDayLabel==='function'?driverHistDayLabel(dayKey):dayKey;
  if(!list.length){
    return `<div class="admin-cal-day-bookings" id="admin-cal-day-bookings"><h4>${esc(label)}</h4><p class="hint">На этот день нет броней и заявок по дате подачи.</p></div>`;
  }
  const rows=list.map(o=>{
    const num=typeof adminParkListNumLabel==='function'?adminParkListNumLabel(o):(o.sequentialNumber?`№ ${o.sequentialNumber}`:'Новая');
    const route=typeof routeText==='function'?routeText(o):'';
    const book=String(o.bookedPlate||'').trim();
    const bookLine=book
      ?(typeof isBookingConfirmed==='function'&&isBookingConfirmed(o)?`бронь ${book} ✓`
        :typeof isBookingRequested==='function'&&isBookingRequested(o)?`запрос брони ${book}`
        :`бронь ${book}`)
      :'';
    const when=o.vehicleAt&&typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(o.vehicleAt):'';
    return `<li><button type="button" class="admin-cal-day-open open-rates" data-id="${esc(o.id)}"><strong>${esc(num)}</strong> · ${esc(o.customer||'—')}${bookLine?` · ${esc(bookLine)}`:''}${when?` · ${esc(when)}`:''}${route?`<br><span class="hint">${esc(route)}</span>`:''}</button></li>`;
  }).join('');
  return `<div class="admin-cal-day-bookings" id="admin-cal-day-bookings"><h4>${esc(label)} — ${list.length}</h4><ul>${rows}</ul></div>`;
}
function adminOrdersSelectDay(dayKey){
  const cal=ensureAdminOrdersCal();
  if(!dayKey || dayKey==='без-даты') return;
  cal.showAll=false;
  if(!cal.from || cal.to){
    cal.from=dayKey;
    cal.to=null;
  } else if(cal.from===dayKey){
    cal.to=null;
  } else {
    cal.to=dayKey;
  }
  const a=cal.to && cal.to<cal.from?cal.to:cal.from;
  const b=cal.to && cal.to>cal.from?cal.to:(cal.to||cal.from);
  if(!state.adminExpandedGroups || typeof state.adminExpandedGroups!=='object') state.adminExpandedGroups={};
  state._adminCalPendingExpand={a,b};
  if(typeof adminCalMondayKey==='function'&&dayKey) cal.weekStart=adminCalMondayKey(new Date(dayKey+'T12:00:00'));
  const parts=String(dayKey).split('-');
  if(parts.length===3){
    cal.year=+parts[0];
    cal.month=+parts[1]-1;
  }
  renderAdmin();
}
function ensureAdminOrdersCalDelegated(){
  if(window._armadaAdminCalDelegated) return;
  window._armadaAdminCalDelegated=1;
  document.addEventListener('click',ev=>{
    if(!ev.target.closest('#admin')) return;
    const dayBtn=ev.target.closest('[data-admin-cal-day]');
    if(dayBtn && dayBtn.closest('#admin-orders-cal') && !dayBtn.disabled){
      ev.preventDefault();
      ev.stopPropagation();
      adminOrdersSelectDay(dayBtn.getAttribute('data-admin-cal-day'));
      return;
    }
    if(ev.target.closest('#admin-cal-week-prev')){ ev.preventDefault(); adminCalShiftWeek(-1); return; }
    if(ev.target.closest('#admin-cal-week-next')){ ev.preventDefault(); adminCalShiftWeek(1); return; }
    const calRoot=ev.target.closest('#admin-orders-cal');
    if(calRoot){
      if(ev.target.closest('#admin-cal-prev')){
        ev.preventDefault();
        const c=ensureAdminOrdersCal(); c.month--; if(c.month<0){ c.month=11; c.year--; } if(!c.from) c.showAll=false; renderAdmin();
        return;
      }
      if(ev.target.closest('#admin-cal-next')){
        ev.preventDefault();
        const c=ensureAdminOrdersCal(); c.month++; if(c.month>11){ c.month=0; c.year++; } if(!c.from) c.showAll=false; renderAdmin();
        return;
      }
      if(ev.target.closest('#admin-cal-reset')){
        ev.preventDefault();
        const c=ensureAdminOrdersCal(); c.from=null; c.to=null; c.showAll=true; c.weekStart=null; renderAdmin();
        return;
      }
    }
    const openDay=ev.target.closest('.admin-cal-day-open.open-rates');
    if(openDay&&openDay.dataset.id){ ev.preventDefault(); openDetail(openDay.dataset.id); }
  });
}
