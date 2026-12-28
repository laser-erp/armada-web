/* Календарь списка заявок (неделя/месяц, отметки, управление) — перенесено из admin.js без изменений, фаза 7.4. */
function adminCalMondayKey(d){
  const x=new Date(d);
  const day=(x.getDay()+6)%7;
  x.setDate(x.getDate()-day);
  const y=x.getFullYear();
  const m=String(x.getMonth()+1).padStart(2,'0');
  const dd=String(x.getDate()).padStart(2,'0');
  return `${y}-${m}-${dd}`;
}
function adminCalWeekStartKey(cal){
  if(cal.weekStart) return cal.weekStart;
  const anchor=cal.from||dayKeyFromIso(new Date().toISOString());
  return adminCalMondayKey(new Date(String(anchor)+'T12:00:00'));
}
function adminCalShiftWeek(delta){
  const cal=ensureAdminOrdersCal();
  const start=adminCalWeekStartKey(cal);
  const d=new Date(start+'T12:00:00');
  d.setDate(d.getDate()+7*delta);
  cal.weekStart=adminCalMondayKey(d);
  renderAdmin();
}
function adminOrdersCalMarkedSet(groups){
  const marked=new Set((groups||[]).map(g=>g.dayKey).filter(k=>k && k!=='без-даты'));
  allOrders().forEach(o=>{
    if(!canAdminSeeOrder(o) || !matchesOwnerFilter(o)) return;
    const k=typeof confirmedBookingDayKey==='function'?confirmedBookingDayKey(o):'';
    if(k) marked.add(k);
    const dk=typeof orderServiceDayKey==='function'?orderServiceDayKey(o):dayKeyFromIso(o.vehicleAt||o.createdAt);
    if(dk) marked.add(dk);
  });
  return marked;
}
function adminOrdersCalMonthCellsHtml(cal, marked){
  const y=cal.year, m=cal.month;
  const first=new Date(y,m,1);
  let startPad=(first.getDay()+6)%7;
  const dim=new Date(y,m+1,0).getDate();
  const todayKey=dayKeyFromIso(new Date().toISOString());
  const a=cal.from?(cal.to && cal.to<cal.from?cal.to:cal.from):null;
  const b=cal.from?(cal.to && cal.to>cal.from?cal.to:(cal.to||cal.from)):null;
  let cells='';
  for(let i=0;i<startPad;i++) cells+=`<button type="button" class="mute" disabled>·</button>`;
  for(let day=1;day<=dim;day++){
    const key=`${y}-${String(m+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const cls=[
      marked.has(key)?'has':'',
      key===todayKey?'today':'',
      a && key===a?'edge':'',
      b && key===b?'edge':'',
      a && b && key>a && key<b?'in':''
    ].filter(Boolean).join(' ');
    cells+=`<button type="button" class="${cls}" data-admin-cal-day="${esc(key)}">${day}</button>`;
  }
  return cells;
}
function adminOrdersCalCompactHtml(groups){
  const cal=ensureAdminOrdersCal();
  const marked=adminOrdersCalMarkedSet(groups);
  const weekStart=adminCalWeekStartKey(cal);
  const startD=new Date(weekStart+'T12:00:00');
  const todayKey=dayKeyFromIso(new Date().toISOString());
  const a=cal.from?(cal.to && cal.to<cal.from?cal.to:cal.from):null;
  const b=cal.from?(cal.to && cal.to>cal.from?cal.to:(cal.to||cal.from)):null;
  const days=[];
  for(let i=0;i<7;i++){
    const d=new Date(startD);
    d.setDate(d.getDate()+i);
    const key=dayKeyFromIso(d.toISOString());
    const wd=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][d.getDay()];
    const cls=[
      marked.has(key)?'has':'',
      key===todayKey?'today':'',
      a && key===a?'edge':'',
      b && key===b?'edge':'',
      a && b && key>a && key<b?'in':''
    ].filter(Boolean).join(' ');
    days.push(`<button type="button" class="admin-cal-week-day ${cls}" data-admin-cal-day="${esc(key)}" title="${esc(wd)}"><span class="admin-cal-week-dn">${d.getDate()}</span>${marked.has(key)?'<span class="admin-cal-week-dot" aria-hidden="true"></span>':''}</button>`);
  }
  const y=cal.year, m=cal.month;
  const title=new Date(y,m,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  const monthCells=adminOrdersCalMonthCellsHtml(cal, marked);
  const showReset=!!(cal.from || cal.showAll===false);
  return `<div class="drv-cal drv-cal--compact${typeof adminCalMobileOpenClass==='function'?adminCalMobileOpenClass():''}" id="admin-orders-cal">
    ${typeof adminOrdersCalMobileLineHtml==='function'?adminOrdersCalMobileLineHtml(cal):''}
    <div class="drv-cal-strip">
      <button type="button" class="admin-cal-week-nav" id="admin-cal-week-prev" aria-label="Предыдущая неделя">‹</button>
      <div class="admin-cal-week-days">${days.join('')}</div>
      <button type="button" class="admin-cal-week-nav" id="admin-cal-week-next" aria-label="Следующая неделя">›</button>
      <div class="admin-cal-month-pop">
        <button type="button" class="admin-cal-month-btn" id="admin-cal-month-toggle" aria-label="Календарь на месяц" aria-expanded="false">📅</button>
        <div class="admin-cal-month-panel" id="admin-cal-month-panel" hidden>
          <div class="drv-cal-head">
            <button type="button" id="admin-cal-prev" aria-label="Предыдущий месяц">‹</button>
            <h3>${esc(title)}</h3>
            <button type="button" id="admin-cal-next" aria-label="Следующий месяц">›</button>
          </div>
          <div class="drv-cal-week">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w=>`<span>${w}</span>`).join('')}</div>
          <div class="drv-cal-grid">${monthCells}</div>
        </div>
      </div>
    </div>
    <div class="drv-cal-meta">
      <span class="period">${esc(adminOrdersPeriodLabel(cal))}</span>
      <button type="button" id="admin-cal-reset"${showReset?'':' hidden'}>Сбросить</button>
    </div>
  </div>`;
}
function adminOrdersCalHtml(groups, opts){
  const compact=opts&&opts.compact!=null?!!opts.compact:adminParkListCompactActive();
  if(compact) return adminOrdersCalCompactHtml(groups);
  const cal=ensureAdminOrdersCal();
  const marked=adminOrdersCalMarkedSet(groups);
  const y=cal.year, m=cal.month;
  const title=new Date(y,m,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  const cells=adminOrdersCalMonthCellsHtml(cal, marked);
  const showReset=!!(cal.from || cal.showAll===false);
  return `<div class="drv-cal" id="admin-orders-cal">
    <div class="drv-cal-head">
      <button type="button" id="admin-cal-prev" aria-label="Предыдущий месяц">‹</button>
      <h3>${esc(title)}</h3>
      <button type="button" id="admin-cal-next" aria-label="Следующий месяц">›</button>
    </div>
    <div class="drv-cal-week">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w=>`<span>${w}</span>`).join('')}</div>
    <div class="drv-cal-grid">${cells}</div>
    <div class="drv-cal-meta">
      <span class="period">${esc(adminOrdersPeriodLabel(cal))}</span>
      <button type="button" id="admin-cal-reset"${showReset?'':' hidden'}>Сбросить</button>
    </div>
  </div>`;
}
function wireAdminOrdersCalControls(){
  ensureAdminOrdersCalDelegated();
  const monthBtn=$('admin-cal-month-toggle');
  const monthPanel=$('admin-cal-month-panel');
  if(monthBtn&&monthPanel){
    monthBtn.onclick=e=>{
      e.stopPropagation();
      const open=monthPanel.hidden;
      monthPanel.hidden=!open;
      monthBtn.setAttribute('aria-expanded', open?'true':'false');
    };
    if(!monthBtn.dataset.calPopWired){
      monthBtn.dataset.calPopWired='1';
      document.addEventListener('click',e=>{
        if(monthPanel.hidden) return;
        if(e.target.closest('.admin-cal-month-pop')) return;
        monthPanel.hidden=true;
        monthBtn.setAttribute('aria-expanded','false');
      });
    }
  }
}
