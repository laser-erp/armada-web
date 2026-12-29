/* АРМАДА owner-driver-cabinet — блок 02 (часть 2): топливо, парк, документы рейса. Фаза 7.4: деление owner-driver-cabinet-part02.js, перенос без изменений. */
function ownerDriverFuelOrdersInPeriod(fromDay, toDay){
  const from=fromDay?String(fromDay).slice(0,10):null;
  const to=toDay?String(toDay).slice(0,10):null;
  return ownerDriverMyOrders().filter(o=>{
    if(typeof looksClosedOrder==='function'&&!looksClosedOrder(o)) return false;
    const day=ownerDriverOrderDayIso(o);
    if(from&&day&&day<from) return false;
    if(to&&day&&day>to) return false;
    const fl=o.fuelLiters!=null?+o.fuelLiters:null;
    const fc=o.fuelTotalCost!=null?+o.fuelTotalCost:null;
    return fl!=null||fc!=null;
  }).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
}

function ownerDriverFuelTableHtml(fromDay, toDay){
  const rows=ownerDriverFuelOrdersInPeriod(fromDay, toDay);
  if(!rows.length) return '<p class="hint">За период нет рейсов с данными по топливу.</p>';
  const fmtN=typeof fmt==='function'?fmt:x=>String(x);
  const body=rows.map(o=>{
    const day=ownerDriverFormatDay(ownerDriverOrderDayIso(o)||o.createdAt);
    const route=typeof routeText==='function'?routeText(o):`${o.loading||''} → ${o.unloading||''}`;
    const liters=o.fuelLiters!=null?fmtN(o.fuelLiters):'—';
    const cost=o.fuelTotalCost!=null?fmtN(o.fuelTotalCost):(o.fuelLiters!=null&&o.fuelPricePerLiter!=null?fmtN(o.fuelLiters*+o.fuelPricePerLiter):'—');
    return `<tr><td>№${esc(o.sequentialNumber)}</td><td>${esc(day)}</td><td>${esc(route)}</td><td>${liters}</td><td>${cost} ₽</td></tr>`;
  }).join('');
  return `<table class="owner-driver-data-table owner-driver-fuel-table"><thead><tr>
    <th>№</th><th>Дата</th><th>Маршрут</th><th>Литры</th><th>Сумма</th>
  </tr></thead><tbody>${body}</tbody></table>`;
}

function ownerDriverFleetVehicles(){
  const co=ownerDriverOwnCompany();
  const sid=ownerDriverSpaceId();
  if(!co||typeof fleetVehiclesForCompany!=='function') return [];
  return fleetVehiclesForCompany(co.id).filter(v=>{
    if(!v||!v.plate) return false;
    if(sid&&v.spaceId&&v.spaceId!==sid){
      if(v.companyId===co.id) return true;
      return false;
    }
    return true;
  }).sort((a,b)=>String(a.plate||'').localeCompare(String(b.plate||''),'ru'));
}

function ownerDriverResolveVehicleId(){
  const list=ownerDriverFleetVehicles();
  if(!list.length) return null;
  if(ownerDriverSelectedVehicleId&&list.some(v=>v.id===ownerDriverSelectedVehicleId)) return ownerDriverSelectedVehicleId;
  const plate=(state.shift&&state.shift.vehiclePlate)||'';
  const hit=plate?list.find(v=>v.plate===plate):null;
  return (hit||list[0]).id;
}

function ownerDriverFuelDayIso(){
  return new Date().toISOString().slice(0,10);
}

function ownerDriverOrderDayIso(o){
  if(!o) return '';
  // БАГ #290: день по подаче (vehicleAt → date → …), МСК, как в «Итоге дня»/очереди водителя, а не по createdAt.
  if(typeof orderServiceDayKey==='function'){
    const k=orderServiceDayKey(o);
    if(k) return k;
  }
  const raw=o.closedAt||o.endAt||o.createdAt;
  return raw?String(raw).slice(0,10):'';
}

/** Итоги топлива по закрытым рейсам (поля при закрытии заказа). */
function ownerDriverFuelAggregate(fromDay, toDay){
  let liters=0;
  let cost=0;
  let trips=0;
  const from=fromDay?String(fromDay).slice(0,10):null;
  const to=toDay?String(toDay).slice(0,10):null;
  ownerDriverMyOrders().forEach(o=>{
    if(typeof looksClosedOrder==='function'&&!looksClosedOrder(o)) return;
    const day=ownerDriverOrderDayIso(o);
    if(from&&day&&day<from) return;
    if(to&&day&&day>to) return;
    const fl=o.fuelLiters!=null?+o.fuelLiters:null;
    const fc=o.fuelTotalCost!=null?+o.fuelTotalCost:null;
    if(fl==null&&fc==null) return;
    if(fl!=null&&!Number.isNaN(fl)) liters+=fl;
    if(fc!=null&&!Number.isNaN(fc)) cost+=fc;
    else if(fl!=null&&o.fuelPricePerLiter!=null) cost+=fl*(+o.fuelPricePerLiter);
    trips+=1;
  });
  const r2=typeof round2==='function'?round2:x=>Math.round(x*100)/100;
  return {liters:r2(liters), cost:r2(cost), trips};
}

function ownerDriverTripDocsHtml(o){
  if(!ownerDriverDocsModuleEnabled()||!o||!o.id) return '';
  const id=esc(o.id);
  const sid=ownerDriverSpaceId();
  const tn=sid&&typeof billingCanUseTnPrint==='function'?billingCanUseTnPrint(sid):{ok:true};
  let html=`<div class="owner-driver-trip-docs">
    <button type="button" class="secondary od-doc-print" data-id="${id}" data-kind="application">Накладная</button>`;
  if(typeof orderDocShareBtnHtml==='function') html+=orderDocShareBtnHtml('application', o.id);
  if(tn.ok) html+=`<button type="button" class="secondary od-doc-print" data-id="${id}" data-kind="paperTn">ТН</button>${typeof orderDocShareBtnHtml==='function'?orderDocShareBtnHtml('paperTn', o.id):''}`;
  const et=sid&&typeof billingCanUseEtrn==='function'?billingCanUseEtrn(sid):{ok:false};
  if(et.ok){
    html+=`<button type="button" class="secondary od-doc-etrn" data-id="${id}">ЭТрН</button>`;
  }
  html+='</div>';
  return html;
}

function ownerDriverWireTripDocs(root){
  if(!root) return;
  root.querySelectorAll('.od-doc-print').forEach(b=>{
    b.onclick=()=>{
      const orderId=b.dataset.id;
      const kind=b.dataset.kind;
      if(orderId&&kind&&typeof printOrderDoc==='function') printOrderDoc(orderId, kind, b.dataset.audience||'customer');
    };
  });
  root.querySelectorAll('.od-doc-etrn').forEach(b=>{
    b.onclick=()=>{
      const orderId=b.dataset.id;
      if(!orderId||typeof openEtrnPrint!=='function') return;
      const o=(state.orders||[]).find(x=>x.id===orderId);
      if(o&&!o.etrn&&typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, {silent:true});
      if(typeof upsertOrder==='function') upsertOrder(o);
      openEtrnPrint(orderId);
    };
  });
}

