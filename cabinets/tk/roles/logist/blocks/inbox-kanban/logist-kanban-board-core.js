/* АРМАДА logist / inbox-kanban — карточка: заголовок, маршрут, сортировка, назначение (константы колонок и kanbanAssignOrderId — здесь, грузятся первыми). Фаза 7.4: деление logist-kanban-board.js, перенос без изменений. */
function adminKanbanCardTitle(o){
  if(!o) return 'Новая заявка';
  if(adminOrderHasSeq(o)) return `№${o.sequentialNumber}`;
  return o.id?'Новая':'Новая заявка';
}
const ADMIN_KANBAN_COLUMNS=[
  {id:'inbox', title:'Входящие'},
  {id:'assigned', title:'Назначен'},
  {id:'exchange', title:'На бирже'},
  {id:'progress', title:'В работе'},
  {id:'closed', title:'Закрыт'}
];
const ADMIN_KANBAN_COL_ACCENT={
  inbox:'var(--accent,#E01F26)',
  assigned:'#1D4ED8',
  exchange:'#5B2FC2',
  progress:'#B87400',
  closed:'#1B6B3F'
};
const ADMIN_REGION_CITY = { '77': 'Москва', '78': 'СПб', '47': 'Лен. обл.', '50': 'МО', '23': 'Краснодар', '66': 'Екатеринбург', '52': 'Нижний Новгород' };
const ADMIN_ADDRESS_AREA_RE = /^(муниципальный округ|муниципальное образование|посёлок|поселок|город|деревня|село|станица|хутор|район|округ|вн\.тер\.г\.)/i;
const ADMIN_ADDRESS_HOUSE_RE = /^(д\.?|дом|литера|лит\.?|к\.?|корп\.?|корпус|офис|этаж|помещ\.?|квартира|кв\.?)\s/i;
/** Город и улица из адреса: «78, ... Автобусная, д 5» → «Санкт-Петербург, Автобусная». Регион-код не показываем. */
function adminKanbanPlaceCompact(raw){
  const parts=String(raw||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(!parts.length) return '';
  let city='';
  if(/^\d{2,3}$/.test(parts[0])){
    city=ADMIN_REGION_CITY[parts[0]]||'';
    parts.shift();
  }else if(/^(Санкт-Петербург|СПб|Москва|Ленинградская|Московская)/i.test(parts[0])){
    city=parts.shift();
  }
  let street=parts.find(p=>!ADMIN_ADDRESS_AREA_RE.test(p)&&!ADMIN_ADDRESS_HOUSE_RE.test(p)&&!/^\d+$/.test(p))||'';
  street=street.replace(/^на\s+/i,'');
  return [city, street].filter(Boolean).join(', ');
}
function adminKanbanRouteCompact(o){
  if(o&&o.routeBrief && !/^\d{2,3}\s*→\s*\d{2,3}$/.test(String(o.routeBrief).trim())) return String(o.routeBrief);
  if(typeof ensureRoutePoints!=='function') return typeof routeText==='function'?routeText(o):'';
  const pts=ensureRoutePoints(o);
  const from=(pts[0]&&pts[0].address)||o.loadingAddress||'';
  const to=(pts[pts.length-1]&&pts[pts.length-1].address)||o.unloadingAddress||'';
  const fromCity=adminKanbanPlaceCompact(from)||String(from).split(',')[0].trim()||'—';
  const toCity=adminKanbanPlaceCompact(to)||String(to).split(',')[0].trim()||'—';
  return `${fromCity} → ${toCity}`;
}
const ADMIN_KANBAN_CLOSED_DAYS=7;
let kanbanAssignOrderId=null;
function adminKanbanSortKey(o){
  const t=o.vehicleAt||o.createdAt||'';
  return new Date(t).getTime()||0;
}
function adminKanbanIncludeClosed(o){
  if(!looksClosedOrder(o)) return false;
  if(state.adminKanbanClosedExpanded) return true;
  const at=o.closedAt||o.endAt||o.createdAt;
  if(!at) return true;
  return (Date.now()-new Date(at).getTime())<=ADMIN_KANBAN_CLOSED_DAYS*86400000;
}
function adminKanbanOrderHasAssignFleet(o){
  if(typeof adminOrderUsesMyFleet==='function'&&!adminOrderUsesMyFleet(o)) return false;
  if(typeof companyHasOwnPark==='function'&&!companyHasOwnPark(currentOwnCompany())) return false;
  const myCo=currentOwnCompany();
  const firmId=typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):(myCo&&myCo.id);
  if(!firmId) return false;
  const drvList=fleetDriversForCompany(firmId);
  const allVeh=fleetVehiclesForCompany(firmId)||[];
  return !!(drvList.length&&allVeh.length);
}
function adminKanbanAssignReassignMode(o){
  if(!o||looksClosedOrder(o)||o.cancelledAt||o.onExchange||o.startOdometer!=null||o.departOdometer!=null) return false;
  if(typeof isLogistInboxOrder==='function'&&isLogistInboxOrder(o)) return false;
  if(typeof orderHasDriverVehicleAssigned==='function'&&!orderHasDriverVehicleAssigned(o)) return false;
  return true;
}
function adminKanbanAssignControlsHtml(o, opts){
  opts=opts||{};
  const reassign=!!opts.reassign;
  if(!adminKanbanOrderHasAssignFleet(o)) return '';
  const myCo=currentOwnCompany();
  const firmId=typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):(myCo&&myCo.id);
  const drvList=fleetDriversForCompany(firmId);
  const allVeh=fleetVehiclesForCompany(firmId)||[];
  const bookedPlate=String(o.bookedPlate||'').trim();
  const curPlate=String(o.vehiclePlate||'').trim();
  const platePack=adminFleetPlateOptionsForOrder(o, firmId, {bookedPlate, currentPlate:curPlate});
  const curDrv=String(o.driverName||'').trim();
  const drvSelected=reassign&&curDrv&&drvList.some(d=>samePersonName(d.name, curDrv));
  const drvOpts=`<option value=""${!drvSelected?' selected':''}>— выберите водителя —</option>`+drvList.map(d=>{
    const sel=reassign&&curDrv&&samePersonName(d.name, curDrv)?' selected':'';
    return `<option value="${esc(d.name)}"${sel}>${esc(d.name)}</option>`;
  }).join('');
  const btnLabel=reassign?'Сохранить назначение':'Назначить';
  const dimIcon=adminKanbanAssignDimIconHtml(o, firmId, allVeh);
  return `<div class="kanban-assign-box ex-assign-box">
    ${dimIcon?`<p class="kanban-assign-dim-row">${dimIcon}</p>`:''}
    <label for="ex-drv-${o.id}">Водитель</label>
    <select id="ex-drv-${o.id}">${drvOpts}</select>
    <label for="ex-plate-${o.id}">ТС</label>
    <select id="ex-plate-${o.id}"><option value="">— авто —</option>${platePack.html||''}</select>
    ${platePack.hintHtml||''}
    <button type="button" class="primary ex-assign" data-id="${esc(o.id)}">${btnLabel}</button>
  </div>`;
}
function adminKanbanAssignDimIconHtml(o, firmId, allVeh){
  const list=allVeh||fleetVehiclesForCompany(firmId)||[];
  const incomplete=list.filter(v=>v&&v.plate&&typeof vehicleFleetParamsIncomplete==='function'&&vehicleFleetParamsIncomplete(v));
  if(!incomplete.length) return '';
  const tip=incomplete.map(v=>{
    const block=typeof vehicleAssignBlockHint==='function'?vehicleAssignBlockHint(v):'';
    return [v.plate, block].filter(Boolean).join(' — ');
  }).filter(Boolean).join('\n');
  if(!tip) return '';
  return `<span class="kanban-dim-warn" title="${esc(tip)}" aria-label="Предупреждение по габаритам">⚠</span>`;
}
function adminKanbanDriverLineHtml(o){
  const name=String(o.driverName||'').trim();
  const ok=name&&name!=='Диспетчер'&&name!=='Биржа'&&name!=='—';
  const plate=String(o.vehiclePlate||'').trim();
  const txt=ok?`${name}${plate?` · ${plate}`:''}`:'не назначен';
  return `<p class="kanban-card-driver">Водитель: ${esc(txt)}</p>`;
}
function adminKanbanCardDimWarnHtml(o){
  if(!adminKanbanOrderHasAssignFleet(o)) return '';
  const myCo=currentOwnCompany();
  const firmId=typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):(myCo&&myCo.id);
  return adminKanbanAssignDimIconHtml(o, firmId, null);
}
