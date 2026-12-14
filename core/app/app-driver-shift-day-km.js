/* Общий код приложения (app.js): driverShiftDayKm, driverShiftKmImplausible, driverOrderTripKm … — перенесено из app.js без изменений, фаза 7.4. */
function driverShiftDayKm(shift){
  if(!shift||shift.odometer==null) return null;
  const end=shift.parkingOdometer!=null?+shift.parkingOdometer:(shift.lastOdometerPoint!=null?+shift.lastOdometerPoint:null);
  if(end==null||!(end>=0)) return null;
  const km=Math.max(0, end-+shift.odometer);
  if(km>DRIVER_DAY_KM_MAX) return null;
  return Math.round(km);
}
/** Смена: разница ЕТО→последняя отметка явно нереалистична (ошибка ЕТО). */
function driverShiftKmImplausible(shift){
  if(!shift||shift.odometer==null) return false;
  const end=shift.parkingOdometer!=null?+shift.parkingOdometer:(shift.lastOdometerPoint!=null?+shift.lastOdometerPoint:null);
  if(end==null||!(end>=0)) return false;
  return Math.max(0, end-+shift.odometer)>DRIVER_DAY_KM_MAX;
}
/** Км по одному заказу: одометры погрузки/выгрузки и порожние участки, с потолком DRIVER_DAY_KM_MAX. */
function driverOrderTripKm(o){
  if(!o) return null;
  if(o.loadedKm!=null){
    const loadedKm=+o.loadedKm;
    if(loadedKm>=0 && loadedKm<=DRIVER_DAY_KM_MAX) return Math.round(loadedKm);
    if(loadedKm>DRIVER_DAY_KM_MAX) return null;
  }
  let sum=0;
  let parts=0;
  const start=o.startOdometer!=null?+o.startOdometer:(o.departOdometer!=null?+o.departOdometer:null);
  const end=o.endOdometer!=null?+o.endOdometer:null;
  if(start!=null && end!=null){
    const loaded=end-start;
    if(loaded>=0 && loaded<=DRIVER_DAY_KM_MAX){ sum+=loaded; parts++; }
    else if(loaded>DRIVER_DAY_KM_MAX) return null;
  }
  const empty=(o.emptyKmBefore||0)+(o.emptyKmAfter||0);
  if(empty>0 && empty<=DRIVER_DAY_KM_MAX){ sum+=empty; parts++; }
  else if(empty>DRIVER_DAY_KM_MAX) return null;
  if(parts) return Math.round(sum);
  const t=typeof dayTotal==='function'?dayTotal(o):null;
  if(t!=null && t>=0 && t<=DRIVER_DAY_KM_MAX) return Math.round(t);
  return null;
}
/* driverDayKmDisplay → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
function driverDayKmHtml(disp){
  if(!disp) return '—';
  if(disp.km==null){
    const hint=disp.hint||'проверьте одометр ЕТО';
    return `<span title="${esc(hint)}">—</span>`;
  }
  const hint=disp.hint?` title="${esc(disp.hint)}"`:'';
  return `<b${hint}>${esc(fmt(disp.km))}</b>`;
}
/** Записать одометр в карточку авто (не уменьшаем уже большее значение). */
function applyVehicleOdometer(plate, companyId, odo){
  if(!plate || !(+odo>=0)) return false;
  const list=state.vehicles||[];
  let v=companyId?list.find(x=>x.plate===plate && x.companyId===companyId):null;
  if(!v) v=list.find(x=>x.plate===plate);
  if(!v) return false;
  const n=+odo;
  if(v.currentOdometer!=null && +v.currentOdometer>n) return false;
  if(v.currentOdometer!=null && +v.currentOdometer===n) return false;
  v.currentOdometer=n;
  return true;
}
/** После окончания смены — одометр стоянки в карточку этой машины. */
function syncVehicleOdometerFromShift(shift){
  if(!shift || !shift.endedAt || shift.abandoned) return false;
  const plate=shift.vehiclePlate;
  const odo=shift.parkingOdometer??shift.lastOdometerPoint;
  if(odo==null || !plate) return false;
  return applyVehicleOdometer(plate, shift.ownCompanyId||null, +odo);
}
/** Подтянуть одометр из последних закрытых смен в базе (для каждой машины). */
function healVehicleOdometersFromShifts(){
  let changed=false;
  (state.vehicles||[]).forEach(v=>{
    if(!v||!v.plate) return;
    const shifts=(state.shifts||[])
      .filter(s=>s && s.endedAt && !s.abandoned && s.vehiclePlate===v.plate
        && (!v.companyId || !s.ownCompanyId || s.ownCompanyId===v.companyId)
        && (s.parkingOdometer!=null || s.lastOdometerPoint!=null))
      .sort((a,b)=>new Date(b.endedAt)-new Date(a.endedAt));
    if(!shifts.length) return;
    const odo=shifts[0].parkingOdometer??shifts[0].lastOdometerPoint;
    if(applyVehicleOdometer(v.plate, v.companyId, +odo)) changed=true;
  });
  return changed;
}
function normPlateKey(p){
  const api=typeof globalThis!=='undefined'?globalThis.armadaPlateRu:null;
  if(api&&typeof api.normPlateKey==='function') return api.normPlateKey(p);
  return String(p||'').toLowerCase().replace(/\s+/g,'');
}
