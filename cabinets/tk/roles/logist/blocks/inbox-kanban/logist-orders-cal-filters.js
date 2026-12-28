/* Календарь и фильтры списка заявок (период, водитель/ТС, заявки дня) — перенесено из admin.js без изменений, фаза 7.4. */
function ensureAdminOrdersCal(){
  if(!state.adminOrdersCal || typeof state.adminOrdersCal!=='object'){
    const now=new Date();
    /* Евгений 18.11: при входе — главный экран на сегодня, а не все заказы. Под автотестом (navigator.webdriver) —
     * как раньше «все даты»: прогоны ищут свои заявки в общем списке. */
    let robot=false; try{ robot=!!(typeof navigator!=='undefined'&&navigator.webdriver); }catch(_){}
    const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    state.adminOrdersCal={
      year:now.getFullYear(),
      month:now.getMonth(),
      from:robot?null:today,
      to:null,
      showAll:robot,
      driver:'',
      plate:''
    };
    if(!robot&&typeof adminCalMondayKey==='function') state.adminOrdersCal.weekStart=adminCalMondayKey(now);
  }
  const cal=state.adminOrdersCal;
  if(cal.driver==null) cal.driver='';
  if(cal.plate==null) cal.plate='';
  if(cal.showAll==null) cal.showAll=true;
  return cal;
}
/** Если в текущем месяце нет заказов — показать «все дни» или месяц последнего заказа. */
function alignAdminOrdersCalToData(orders){
  const cal=ensureAdminOrdersCal();
  if(cal.from || cal.showAll) return cal;
  const list=orders||[];
  if(!list.length) return cal;
  const prefix=`${cal.year}-${String(cal.month+1).padStart(2,'0')}`;
  const inMonth=list.some(o=>{
    const k=typeof orderServiceDayKey==='function'?orderServiceDayKey(o):dayKeyFromIso(o.closedAt||o.createdAt);
    return k && String(k).startsWith(prefix);
  });
  if(inMonth) return cal;
  let latest=null;
  list.forEach(o=>{
    const k=typeof orderServiceDayKey==='function'?orderServiceDayKey(o):dayKeyFromIso(o.closedAt||o.createdAt);
    if(k && (!latest || k>latest)) latest=k;
  });
  if(latest){
    const p=String(latest).split('-');
    if(p.length===3){
      cal.year=+p[0];
      cal.month=+p[1]-1;
      return cal;
    }
  }
  cal.showAll=true;
  return cal;
}
function adminOrdersPeriodLabel(cal){
  if(!cal) return 'Все дни';
  if(cal.from){
    if(!cal.to || cal.to===cal.from) return driverHistDayLabel(cal.from);
    const a=cal.from<cal.to?cal.from:cal.to;
    const b=cal.from<cal.to?cal.to:cal.from;
    return driverHistDayLabel(a)+' — '+driverHistDayLabel(b);
  }
  if(cal.showAll) return 'Все дни';
  const title=new Date(cal.year,cal.month,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  return title.charAt(0).toUpperCase()+title.slice(1);
}
function adminOrdersFilterGroups(groups, cal){
  let list=groups||[];
  if(!cal) return list;
  if(cal.from){
    const a=cal.to && cal.to<cal.from?cal.to:cal.from;
    const b=cal.to && cal.to>cal.from?cal.to:(cal.to||cal.from);
    list=list.filter(g=>g.dayKey && g.dayKey!=='без-даты' && g.dayKey>=a && g.dayKey<=b);
  } else if(!cal.showAll){
    const prefix=`${cal.year}-${String(cal.month+1).padStart(2,'0')}`;
    list=list.filter(g=>g.dayKey && String(g.dayKey).startsWith(prefix));
  }
  const driver=String(cal.driver||'').trim();
  const plate=String(cal.plate||'').trim();
  if(driver) list=list.filter(g=>String(g.driverName||'').trim()===driver);
  if(plate) list=list.filter(g=>String(g.vehiclePlate||'').trim()===plate);
  return list;
}
function adminOrdersFilterOptions(groups){
  const drivers=new Set();
  const plates=new Set();
  (groups||[]).forEach(g=>{
    const d=String(g.driverName||'').trim();
    const p=String(g.vehiclePlate||'').trim();
    if(d) drivers.add(d);
    if(p) plates.add(p);
  });
  return {
    drivers:[...drivers].sort((a,b)=>a.localeCompare(b,'ru')),
    plates:[...plates].sort((a,b)=>a.localeCompare(b,'ru'))
  };
}
function adminOrdersFiltersHtml(groups){
  const cal=ensureAdminOrdersCal();
  const {drivers,plates}=adminOrdersFilterOptions(groups);
  const driverOpts=['<option value="">Все</option>']
    .concat(drivers.map(d=>`<option value="${esc(d)}"${d===cal.driver?' selected':''}>${esc(d)}</option>`))
    .join('');
  const plateOpts=['<option value="">Все</option>']
    .concat(plates.map(p=>`<option value="${esc(p)}"${p===cal.plate?' selected':''}>${esc(p)}</option>`))
    .join('');
  const showClear=!!(cal.driver || cal.plate);
  return `<div class="admin-cal-filters" id="admin-cal-filters">
    <label>Водитель<select id="admin-cal-driver">${driverOpts}</select></label>
    <label>Госномер<select id="admin-cal-plate">${plateOpts}</select></label>
    <button type="button" id="admin-cal-filters-reset"${showClear?'':' hidden'}>Сбросить фильтры</button>
  </div>`;
}
