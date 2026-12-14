/* АРМАДА driver-cabinet — блок 17 */
function showShifts(){
  openDriverPanel('shifts-panel','btn-shifts');
  const allDays=driverHistoryDayBundles();
  const cal=ensureDriverHistCal();
  const days=driverHistFilterDays(allDays, cal);
  if(!allDays.length){
    $('shifts-list').innerHTML=`<div class="empty">Пока нет истории смен и заказов</div>`;
    return;
  }
  const shiftsN=days.reduce((n,d)=>n+d.shifts.length,0);
  const ordersN=typeof driverHistUniqueOrderCount==='function'?driverHistUniqueOrderCount(days):days.reduce((n,d)=>n+d.count,0);
  const kmN=days.reduce((n,d)=>n+(d.km!=null?d.km:0),0);
  const kmPeriodDisp={ km: kmN, hint: days.some(d=>d.kmHint)?'проверьте одометр ЕТО':'' };
  let html=driverHistCalHtml(allDays);
  html+=`<div class="drv-hist-stats">
    <div class="m"><span>Смен</span><b>${shiftsN}</b></div>
    <div class="m"><span>Заказов</span><b>${ordersN}</b></div>
    <div class="m"><span>Км</span>${typeof driverDayKmHtml==='function'?driverDayKmHtml(kmPeriodDisp):`<b class="accent">${esc(fmt(kmN))}</b>`}</div>
  </div>`;
  html+=`<div class="drv-section-label">${cal.from?'Выбранный период':'По дням'}</div>`;
  if(!days.length){
    html+=`<div class="empty">Нет смен и заказов за выбранные дни</div>`;
  } else {
    html+=days.map(d=>{
      const open=!!state.driverHistOpen[d.id];
      const shiftNote=d.openShift?'смена открыта':(d.shifts.length?`смен: ${d.shifts.length}`:'без смены');
      return `<div class="drv-hist-day" data-hist-day="${esc(d.id)}">
        <div class="drv-hist-day-top">
          <h3>${esc(d.label)}</h3>
          <span class="tog" aria-hidden="true">${open?'▼':'▶'}</span>
        </div>
        <div class="meta">${esc(d.plate)} · ${esc(shiftNote)}</div>
        <div class="tot">
          <span>Заказов: <b>${d.count}</b></span>
          <span>Км: ${typeof driverDayKmHtml==='function'?driverDayKmHtml({km:d.km,hint:d.kmHint}):`<b>${esc(d.km!=null?fmt(d.km):'—')}</b>`}</span>
          <span>ЗП: <b>${d.pay?esc(fmt(d.pay))+' ₽':'—'}</b></span>
        </div>
        ${open?`<div class="drv-hist-details">${d.orders.length?d.orders.map(o=>driverOrderCardHtml(o,{compact:true})).join(''):`<div class="empty">Нет заказов за день</div>`}</div>`:''}
      </div>`;
    }).join('');
  }
  $('shifts-list').innerHTML=html;
  const prev=$('hist-cal-prev');
  const next=$('hist-cal-next');
  const reset=$('hist-cal-reset');
  if(prev) prev.onclick=()=>{ const c=ensureDriverHistCal(); c.month--; if(c.month<0){ c.month=11; c.year--; } showShifts(); };
  if(next) next.onclick=()=>{ const c=ensureDriverHistCal(); c.month++; if(c.month>11){ c.month=0; c.year++; } showShifts(); };
  if(reset) reset.onclick=()=>{ const c=ensureDriverHistCal(); c.from=null; c.to=null; showShifts(); };
  document.querySelectorAll('#shifts-list [data-cal-day]').forEach(btn=>{
    btn.onclick=e=>{ e.stopPropagation(); driverHistSelectDay(btn.dataset.calDay); };
  });
  document.querySelectorAll('#shifts-list [data-hist-day]').forEach(card=>{
    card.onclick=e=>{
      if(e.target.closest('button,a,input,select,textarea')) return;
      const id=card.dataset.histDay;
      state.driverHistOpen[id]=!state.driverHistOpen[id];
      showShifts();
    };
  });
  wireDriverOrderCards($('shifts-list'));
}

/** Ключ календарного дня (локально). */
