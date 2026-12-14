/* АРМАДА driver-cabinet — календарь истории: период, фильтр, выбор дня, разметка. Фаза 7.4: деление driver-cabinet-part16.js, перенос без изменений. */
function ensureDriverHistCal(){
  if(!state.driverHistCal || typeof state.driverHistCal!=='object'){
    const now=new Date();
    state.driverHistCal={
      year:now.getFullYear(),
      month:now.getMonth(), // 0-11
      from:null,
      to:null
    };
  }
  return state.driverHistCal;
}
/* driverHistDayLabel → cabinets/shared/shared-day-label.js (фаза 7.2, БАГИ №158) */
function driverHistPeriodLabel(cal){
  if(!cal || !cal.from) return 'Все дни';
  if(!cal.to || cal.to===cal.from) return driverHistDayLabel(cal.from);
  const a=cal.from<cal.to?cal.from:cal.to;
  const b=cal.from<cal.to?cal.to:cal.from;
  return driverHistDayLabel(a)+' — '+driverHistDayLabel(b);
}
function driverHistFilterDays(days, cal){
  if(!cal || !cal.from) return days;
  const a=cal.to && cal.to<cal.from?cal.to:cal.from;
  const b=cal.to && cal.to>cal.from?cal.to:(cal.to||cal.from);
  return days.filter(d=>d.dayKey && d.dayKey!=='без-даты' && d.dayKey>=a && d.dayKey<=b);
}
function driverHistSelectDay(dayKey){
  const cal=ensureDriverHistCal();
  if(!dayKey || dayKey==='без-даты') return;
  if(!cal.from || cal.to){
    // новый выбор: один день
    cal.from=dayKey;
    cal.to=null;
  } else if(cal.from===dayKey){
    // повтор по тому же дню — остаётся один день
    cal.to=null;
  } else {
    // второй другой день — период
    cal.to=dayKey;
  }
  // в выбранном диапазоне сразу раскрыть дни
  const a=cal.to && cal.to<cal.from?cal.to:cal.from;
  const b=cal.to && cal.to>cal.from?cal.to:(cal.to||cal.from);
  if(!state.driverHistOpen || typeof state.driverHistOpen!=='object') state.driverHistOpen={};
  driverHistoryDayBundles().forEach(d=>{
    if(d.dayKey>=a && d.dayKey<=b) state.driverHistOpen[d.id]=true;
  });
  showShifts();
}
function driverHistCalHtml(days){
  const cal=ensureDriverHistCal();
  const marked=new Set((days||[]).map(d=>d.dayKey).filter(k=>k && k!=='без-даты'));
  const y=cal.year, m=cal.month;
  const title=new Date(y,m,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  const first=new Date(y,m,1);
  let startPad=(first.getDay()+6)%7; // пн=0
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
    cells+=`<button type="button" class="${cls}" data-cal-day="${esc(key)}">${day}</button>`;
  }
  return `<div class="drv-cal">
    <div class="drv-cal-head">
      <button type="button" id="hist-cal-prev" aria-label="Предыдущий месяц">‹</button>
      <h3>${esc(title)}</h3>
      <button type="button" id="hist-cal-next" aria-label="Следующий месяц">›</button>
    </div>
    <div class="drv-cal-week">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w=>`<span>${w}</span>`).join('')}</div>
    <div class="drv-cal-grid">${cells}</div>
    <div class="drv-cal-meta">
      <span class="period">${esc(driverHistPeriodLabel(cal))}</span>
      <button type="button" id="hist-cal-reset"${cal.from?'':' hidden'}>Сбросить</button>
    </div>
  </div>`;
}
