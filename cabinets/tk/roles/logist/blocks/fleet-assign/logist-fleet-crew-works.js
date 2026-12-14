/* АРМАДА кабинет логиста (парк) — экипаж машины, свободный парк под заказ, работы ТО/чек-лист. Фаза 7.3 (часть 6): перенос из app.js без изменений. */
function setVehicleCrew(v, driverIds, crewName){
  if(!v||!v.id) return;
  const ids=(driverIds||[]).map(String).filter(Boolean);
  v.assignedDriverIds=ids;
  v.crewName=String(crewName||'').trim();
  fleetDriversForCompany(v.companyId).forEach(d=>{
    if(!d.id) d.id=uuid();
    if(ids.includes(String(d.id))) d.vehicleId=v.id;
    else if(d.vehicleId===v.id) d.vehicleId=null;
  });
}

function primaryDriverForVehicle(v){
  return fleetDriversAssignedToVehicle(v)[0]||null;
}

function freeOwnFleetForOrder(o, exceptOrderId){
  if(!o) return [];
  const firmId=typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o)
    :(o.ownCompanyId||((typeof currentOwnCompany==='function'&&currentOwnCompany())||{}).id);
  if(!firmId) return [];
  const base=fleetVehiclesForCompany(firmId).filter(v=>!vehicleBusyAt(v.plate, o.vehicleAt, exceptOrderId||o.id));
  const pool=typeof adminFleetPoolForOrder==='function'?adminFleetPoolForOrder(base, orderForVehicleFitCheck(o)):null;
  if(pool) return pool.matched;
  return fleetVehiclesMatchingOrder(base, orderForVehicleFitCheck(o));
}

function workItemHtml(w){
  const text=workText(w);
  if(!text) return '';
  const how=workHow(w);
  return `<li class="svc-work-li"><div>${esc(text)}</div>${how?`<div class="svc-how">${esc(how)}</div>`:''}</li>`;
}

function checklistItemHtml(it, opts){
  const o=opts||{};
  const text=String((it&&it.text)||workText(it)||'').trim();
  if(!text) return '';
  const how=String((it&&it.how)||workHow(it)||'').trim();
  const idAttr=o.checkId!=null?` data-check-item="${esc(o.checkId)}"`:'';
  const idxAttr=o.newIndex!=null?` data-new-check="${o.newIndex}"`:'';
  const done=!!(it&&it.done);
  return `<label class="${done?'done':''}">
    <input type="checkbox"${idAttr}${idxAttr} ${done||o.checked?'checked':''}/>
    <span><span class="svc-check-text">${esc(text)}</span>${how?`<span class="svc-how">${esc(how)}</span>`:''}</span>
  </label>`;
}

function checklistFromWorks(works, checkedSet){
  return (Array.isArray(works)?works:[])
    .map((w,i)=>{
      const item=normalizeWorkItem(w);
      if(!item) return null;
      const done=checkedSet?checkedSet.has(i)||checkedSet.has(item.text):false;
      return {id:uuid(), text:item.text, how:item.how, done};
    })
    .filter(Boolean);
}

function applyIntervalProgressFromLog(v, log){
  if(!v||!log||!log.intervalId) return;
  const prog=checklistProgress(log.checklist);
  // интервал обновляем, когда чек-лист закрыт или пунктов нет (старое поведение)
  if(log.checklist && log.checklist.length && !prog.all) return;
  const iv=(v.serviceIntervals||[]).find(x=>x.id===log.intervalId);
  if(!iv) return;
  iv.lastDate=log.date;
  if(log.odometer!=null) iv.lastOdometer=log.odometer;
}
