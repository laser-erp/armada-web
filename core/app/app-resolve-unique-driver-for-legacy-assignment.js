/* Общий код приложения (app.js): resolveUniqueDriverForLegacyAssignment, migrateLegacyDriverIds, findDriverRecord … — перенесено из app.js без изменений, фаза 7.4. */
function resolveUniqueDriverForLegacyAssignment({name, companyId, spaceId, phone, vehiclePlate}){
  let list=driversMatchingLegacyName(name, companyId, spaceId);
  if(!list.length) return {driver:null, needsManual:false};
  if(list.length===1) return {driver:list[0], needsManual:false};
  const ph=normDriverPhoneDigits(phone);
  if(ph){
    const byPhone=list.filter(d=>normDriverPhoneDigits(d.phone)===ph);
    if(byPhone.length===1) return {driver:byPhone[0], needsManual:false};
    if(byPhone.length>1) list=byPhone;
  }
  if(vehiclePlate&&typeof fleetVehiclesForCompany==='function'&&companyId){
    const plate=String(vehiclePlate||'').trim();
    const veh=fleetVehiclesForCompany(companyId).find(v=>v&&String(v.plate||'').trim()===plate);
    if(veh&&veh.driverId){
      const d=list.find(x=>String(x.id)===String(veh.driverId));
      if(d) return {driver:d, needsManual:false};
    }
  }
  return {driver:null, needsManual:true};
}
function migrateLegacyDriverIds(){
  let changed=false;
  (state.orders||[]).forEach(o=>{
    if(!o||orderAssignedDriverId(o)) return;
    if(typeof orderHasDriverVehicleAssigned!=='function'||!orderHasDriverVehicleAssigned(o)) return;
    const firmId=o.ownCompanyId||null;
    const phone=o.driverPhone||(o.transportApp&&o.transportApp.driverPhone)||'';
    const r=resolveUniqueDriverForLegacyAssignment({
      name:o.driverName,
      companyId:firmId,
      spaceId:o.spaceId||null,
      phone,
      vehiclePlate:o.vehiclePlate,
    });
    if(r.driver){
      o.driverId=r.driver.id;
      o.ownFleetDriverId=r.driver.id;
      if(o.driverBindNeedsManual){ delete o.driverBindNeedsManual; changed=true; }
      changed=true;
    }else if(r.needsManual&&!o.driverBindNeedsManual){
      o.driverBindNeedsManual=true;
      changed=true;
    }
  });
  (state.shifts||[]).forEach(s=>{
    if(!s||shiftAssignedDriverId(s)||!s.driverName) return;
    const r=resolveUniqueDriverForLegacyAssignment({
      name:s.driverName,
      companyId:s.ownCompanyId||null,
      spaceId:s.spaceId||null,
      vehiclePlate:s.vehiclePlate,
    });
    if(r.driver&&String(s.driverId||'')!==String(r.driver.id)){
      s.driverId=r.driver.id;
      changed=true;
    }
  });
  return changed;
}
function findDriverRecord(name, companyId){
  const list=state.drivers||[];
  const nm=(name||'').trim();
  if(!nm || nm==='Биржа' || nm==='—' || nm.startsWith('[Перевозчик]')) return null;
  if(companyId){
    const hits=list.filter(d=>samePersonName(d.name,nm) && d.companyId===companyId);
    if(hits.length===1) return hits[0];
    if(hits.length>1) return null;
  }
  const any=list.filter(d=>samePersonName(d.name,nm));
  return any.length===1?any[0]:null;
}
function driverPhone(name, companyId){
  const d=findDriverRecord(name, companyId);
  if(d && d.phone) return formatPhone(d.phone);
  // запасной: телефон из контакта «нашей фирмы» с тем же ФИО
  const cos=(state.companies||[]).filter(c=>companyHasRole(c,'own'));
  for(const c of cos){
    if(companyId && c.id!==companyId) continue;
    for(const p of (c.contacts||[])){
      if(samePersonName(p.name, name)){
        const ph=contactPhone(p);
        if(ph) return ph;
      }
    }
  }
  return '';
}
function orderDriverPhone(o){
  if(!o) return '';
  if(o.driverPhone) return formatPhone(o.driverPhone);
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  return driverPhone(o.driverName, firmId);
}
function stampOrderDriverPhone(o){
  if(!o) return;
  const ph=orderDriverPhone(o);
  if(ph) o.driverPhone=ph;
}
function round2(v){ return Math.round(v*100)/100; }
function fmt(v){ if(v==null||v==='') return '—'; const n=+v; if(Number.isNaN(n)) return String(v); return n===Math.round(n)?String(Math.round(n)):n.toFixed(2); }
