/* АРМАДА кабинет заказчика — цена для заказчика, русификация чата, календарь месяца, подбор парка, отмена заказчиком. Фаза 7.3 (часть 7): перенос из app.js без изменений. */
/** Ориентир / минимум для заказчика (со ставкой логиста, если «логисту»). */
function customerOrderClientPriceAmount(quote){
  if(!quote) return null;
  return quote.minimumCash;
}

function availableFleetForCustomer(companyId, reqs, atIso){
  const fitReqs=reqs?orderForVehicleFitCheck(reqs):null;
  const hooks=typeof vehiclePodborHooks==='function'?vehiclePodborHooks():{};
  const base=fleetVehiclesForCompany(companyId).filter(v=>{
    if(hooks.missingBlock&&hooks.missingBlock(v).length) return false;
    return !vehicleBusyAt(v.plate, atIso);
  });
  if(fitReqs && typeof orderHasVehicleRequirements==='function' && orderHasVehicleRequirements(fitReqs)){
    const matched=typeof fleetVehiclesMatchingOrder==='function'
      ?fleetVehiclesMatchingOrder(base, fitReqs, hooks)
      :base;
    return typeof sortFleetVehiclesByClosestPayload==='function'?sortFleetVehiclesByClosestPayload(matched):matched;
  }
  return sortFleetVehiclesByClosestPayload(base);
}

function currentCustomerCancelActor(){
  const c=typeof currentCustomer!=='undefined'?currentCustomer:null;
  if(!c||!c.companyId) return null;
  const name=String(c.name||c.companyName||c.displayName||'Заказчик').trim()||'Заказчик';
  return {id:c.companyId, name, role:'customer'};
}

function cancelOrderForCustomer(orderId, reason){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o) return false;
  if(typeof currentCustomer!=='undefined'&&currentCustomer){
    if(String(o.customerId||'')!==String(currentCustomer.companyId||'')) return false;
  }
  if(o.startOdometer!=null&&!o.cancelledAt) return false;
  applyOrderCancellation(o,{reason:reason||'Отменён заказчиком', cancelledBy:typeof currentCustomerCancelActor==='function'?currentCustomerCancelActor():null});
  bumpDataEpoch('cancelOrderCustomer');
  if(typeof portalPersistCustomerOrder==='function') portalPersistCustomerOrder(orderId);
  else if(typeof persist==='function') persist();
  return true;
}

function armadaLocalizeChatHtml(html){
  return armadaLocalizeChatVisibleText(String(html??''));
}

/** №308: название перевозчика в подписях /z — из state/API, не из HTML-заготовок. */
function syncCustomerCarrierTexts(){
  const carrier=typeof customerCarrierForForm==='function'?customerCarrierForForm():null;
  const name=(carrier&&carrier.name)?String(carrier.name).trim():'';
  ['cust-checklist-carrier','cust-orders-sub-carrier','cust-orders-sum-carrier-sub'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.textContent=name;
  });
}

function monthCalHtml(cal, marked, opt){
  opt=opt||{};
  const dayAttr=opt.dayAttr||'data-cal-day';
  const wrapId=opt.id||'';
  const y=cal.year, m=cal.month;
  const title=new Date(y,m,1).toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  const first=new Date(y,m,1);
  const startPad=(first.getDay()+6)%7;
  const dim=new Date(y,m+1,0).getDate();
  const todayKey=typeof dayKeyFromIso==='function'?dayKeyFromIso(new Date().toISOString()):'';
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
    cells+=`<button type="button" class="${cls}" ${dayAttr}="${esc(key)}">${day}</button>`;
  }
  const showReset=!!(cal.from || opt.showReset);
  return `<div class="drv-cal"${wrapId?` id="${esc(wrapId)}"`:''}>
    <div class="drv-cal-head">
      <button type="button" data-cal-prev aria-label="Предыдущий месяц">‹</button>
      <h3>${esc(title.charAt(0).toUpperCase()+title.slice(1))}</h3>
      <button type="button" data-cal-next aria-label="Следующий месяц">›</button>
    </div>
    <div class="drv-cal-week">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w=>`<span>${w}</span>`).join('')}</div>
    <div class="drv-cal-grid">${cells}</div>
    <div class="drv-cal-meta">
      <span class="period">${esc(opt.period||'Точка — подтверждённая бронь на дату подачи')}</span>
      <button type="button" data-cal-reset${showReset?'':' hidden'}>Сбросить</button>
    </div>
  </div>`;
}
