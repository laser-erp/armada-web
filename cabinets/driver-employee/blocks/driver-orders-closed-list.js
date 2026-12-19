/**
 * Закрытые заявки водителя — компактный список (Евгений 16.11: «бесконечный скролл, а когда их будет много?»).
 * Период (сегодня / неделя / месяц / все), группировка по дням, строка = №, время, маршрут, км;
 * нажатие — полная карточка; по 20 штук, «Показать ещё». Ждущие подписи ЭТрН — полной карточкой сверху.
 */
let driverClosedPeriod='week';
let driverClosedLimit=20;
let driverClosedOpenId='';
const DRIVER_CLOSED_PERIODS=[['today','Сегодня',1],['week','Неделя',7],['month','Месяц',31],['all','Все',0]];
function driverClosedAt(o){ return o.closedAt||o.cancelledAt||o.finishedAt||o.updatedAt||o.createdAt||''; }
function driverClosedInPeriod(o, key){
  const p=DRIVER_CLOSED_PERIODS.find(x=>x[0]===key);
  if(!p||!p[2]) return true;
  const t=new Date(driverClosedAt(o)).getTime();
  if(!t) return key==='all';
  const from=new Date(); from.setHours(0,0,0,0); from.setDate(from.getDate()-(p[2]-1));
  return t>=from.getTime();
}
function driverClosedDayLabel(iso){
  const d=new Date(iso); if(isNaN(d)) return 'Без даты';
  const today=new Date(); today.setHours(0,0,0,0);
  const day=new Date(d); day.setHours(0,0,0,0);
  const diff=Math.round((today-day)/86400000);
  if(diff===0) return 'Сегодня';
  if(diff===1) return 'Вчера';
  return d.toLocaleDateString('ru-RU',{day:'numeric',month:'long',weekday:'short'});
}
function driverClosedRouteShort(o){
  // 19.12: не обрезать адрес до города/индекса (было «78 → 78», «197375 → 195027»).
  // Убираем только ведущий код региона/индекс, сам адрес оставляем.
  const clean=a=>String(a||'').trim().replace(/^\s*(?:\d{2}|\d{5,6})\s*,\s*/,'').trim();
  const pts=(typeof ensureRoutePoints==='function'?ensureRoutePoints(o):null)||[];
  const byKind=k=>pts.find(p=>p&&p.kind===k)||null;
  const load=clean(o.loadingAddress)||clean(byKind('loading')&&byKind('loading').address)||clean(pts[0]&&pts[0].address);
  const unload=clean(o.unloadingAddress)||clean(byKind('unloading')&&byKind('unloading').address)||clean(pts[pts.length-1]&&pts[pts.length-1].address);
  if(load||unload) return `${load||'—'} → ${unload||'—'}`;
  return (typeof routeText==='function'?routeText(o):'')||'Маршрут не указан';
}
function driverClosedRowHtml(o){
  const at=driverClosedAt(o);
  const time=at?new Date(at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'';
  const km=(o.endOdometer!=null&&o.startOdometer!=null)?Math.max(0,o.endOdometer-o.startOdometer):null;
  const st=o.cancelledAt?'<span class="drv-closed-cancel">отменена</span>':(km!=null?`${km} км`:'');
  if(driverClosedOpenId===o.id){
    return `<div class="drv-closed-open"><button type="button" class="drv-closed-row is-open" data-closed-id="${esc(o.id)}">Свернуть ▲</button>${driverOrderCardHtml(o)}</div>`;
  }
  return `<button type="button" class="drv-closed-row" data-closed-id="${esc(o.id)}">
    <b>№${esc(String(o.sequentialNumber??''))}${esc(orderDayLabelSuffix(o.dayNumber))}</b>
    <span class="drv-closed-route">${esc(driverClosedRouteShort(o))}</span>
    <span class="drv-closed-meta">${esc(time)}${st?' · '+st:''}</span>
  </button>`;
}
/** HTML блока «Закрытые» (вставляется в showOrders). */
function driverClosedOrdersHtml(closed){
  if(!closed.length) return '';
  /* Закрытые, где ещё нужна подпись ЭТрН водителя, — полной карточкой сверху (кнопка «Груз сдал» должна быть видна). */
  let needSign='';
  closed=closed.filter(o=>{
    const et=(o.etrn&&typeof driverEtrnOrderCardHtml==='function')?driverEtrnOrderCardHtml(o):'';
    if(et.includes('drv-etrn-nep')||et.includes('drv-etrn-sign')){ needSign+=driverOrderCardHtml(o); return false; }
    return true;
  });
  const sorted=closed.slice().sort((a,b)=>String(driverClosedAt(b)).localeCompare(String(driverClosedAt(a))));
  const inPeriod=sorted.filter(o=>driverClosedInPeriod(o, driverClosedPeriod));
  const chips=DRIVER_CLOSED_PERIODS.map(([k,l])=>{
    const n=sorted.filter(o=>driverClosedInPeriod(o,k)).length;
    return `<button type="button" class="drv-closed-chip${k===driverClosedPeriod?' on':''}" data-closed-period="${k}">${l} · ${n}</button>`;
  }).join('');
  let html=needSign?`<div class="drv-section-label">Нужна ваша подпись</div>${needSign}`:'';
  if(!sorted.length) return html;
  html+=`<div class="drv-section-label">Закрытые</div><div class="drv-closed-chips">${chips}</div>`;
  if(!inPeriod.length) return html+`<div class="orders-hint">За этот период закрытых нет.</div>`;
  let lastDay='';
  inPeriod.slice(0, driverClosedLimit).forEach(o=>{
    const day=driverClosedDayLabel(driverClosedAt(o));
    if(day!==lastDay){ html+=`<div class="drv-closed-day">${esc(day)}</div>`; lastDay=day; }
    html+=driverClosedRowHtml(o);
  });
  const rest=inPeriod.length-driverClosedLimit;
  if(rest>0) html+=`<button type="button" class="drv-closed-more" id="drv-closed-more">Показать ещё ${Math.min(20,rest)} из ${rest}</button>`;
  return html;
}
/** Обработчики блока (после innerHTML). */
function wireDriverClosedOrders(root){
  if(!root) return;
  root.querySelectorAll('[data-closed-period]').forEach(b=>b.onclick=()=>{
    driverClosedPeriod=b.dataset.closedPeriod; driverClosedLimit=20; driverClosedOpenId=''; showOrders();
  });
  root.querySelectorAll('[data-closed-id]').forEach(b=>b.onclick=()=>{
    driverClosedOpenId=driverClosedOpenId===b.dataset.closedId?'':b.dataset.closedId; showOrders(true);
  });
  const more=root.querySelector('#drv-closed-more');
  if(more) more.onclick=()=>{ driverClosedLimit+=20; showOrders(true); };
}
