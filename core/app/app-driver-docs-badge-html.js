/* Общий код приложения (app.js): driverDocsBadgeHtml, driverCompanyLabel, fleetDriverEligibleForAssign … — перенесено из app.js без изменений, фаза 7.4. */
function driverDocsBadgeHtml(miss){
  if(!miss||!miss.length) return '<span class="drv-docs-badge ok">док. ок</span>';
  const filled=Math.max(0, DRIVER_DOCS_CHECK_COUNT-miss.length);
  const title=miss.map(m=>String(m).replace(/"/g,'&quot;')).join(', ');
  return `<span class="drv-docs-badge info" title="${title}">Заполнено ${filled} из ${DRIVER_DOCS_CHECK_COUNT}</span>`;
}
/** Название фирмы водителя для UI (company по id → companyName → space → админ). */
function driverCompanyLabel(d){
  if(!d) return '';
  const cid=d.companyId||null;
  if(cid){
    const co=findCompanyById(cid);
    if(co&&(co.name||'').trim()) return String(co.name).trim();
  }
  const cn=String(d.companyName||'').trim();
  if(cn) return cn;
  if(d.spaceId){
    const oc=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(d.spaceId):null;
    if(oc&&(oc.name||'').trim()) return String(oc.name).trim();
    const sp=findSpaceById(d.spaceId);
    if(sp&&(sp.name||'').trim()) return String(sp.name).trim();
  }
  const adm=d.ownerAdminId&&(state.admins||[]).find(a=>a.id===d.ownerAdminId);
  if(adm&&adm.spaceId){
    const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(adm.spaceId):null;
    if(co&&(co.name||'').trim()) return String(co.name).trim();
    const sp=findSpaceById(adm.spaceId);
    if(sp&&(sp.name||'').trim()) return String(sp.name).trim();
  }
  const home=(state.admins||[]).find(a=>samePersonName(a.name, d.name));
  if(home&&home.spaceId){
    const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(home.spaceId):null;
    if(co&&(co.name||'').trim()) return String(co.name).trim();
  }
  return '';
}
/* driverSessionCompanyLabel → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
/** Парк конкретной «нашей фирмы» — то, что уходит в заявку. */
function fleetDriverEligibleForAssign(d, companyId){
  if(!d||d.companyId!==companyId) return false;
  const ownerId=String(d.ownerAdminId||'').trim();
  if(ownerId){
    const adm=(state.admins||[]).find(a=>a&&a.id===ownerId);
    if(adm){
      // Водитель-собственник (запись привязана к руководителю кабинета) назначается;
      // «зеркала» прочих админов в список назначения не пускаем (23.12: пустой список у ООО «Армада»).
      const co=typeof findCompanyById==='function'?findCompanyById(companyId):null;
      const sid=String(d.spaceId||(co&&co.spaceId)||'');
      const sp=(state.spaces||[]).find(x=>x&&String(x.id)===sid);
      if(!sp||String(sp.adminId||'')!==ownerId) return false;
    }
  }
  const name=String(d.name||'').trim();
  if(/^rp\s+логист\b/i.test(name)) return false;
  return true;
}
function fleetDriversForCompany(companyId){
  if(!companyId) return [];
  return (state.drivers||[]).filter(d=>fleetDriverEligibleForAssign(d, companyId));
}
function fleetVehiclesForCompany(companyId){
  if(!companyId) return [];
  return (state.vehicles||[]).filter(v=>v.companyId===companyId);
}
function fleetDriversAssignedToVehicle(v){
  if(!v) return [];
  const ids=new Set((v.assignedDriverIds||[]).map(String));
  if(!ids.size) return [];
  return fleetDriversForCompany(v.companyId).filter(d=>d.id&&ids.has(String(d.id)));
}
function vehicleForDriver(d){
  if(!d) return null;
  if(d.vehicleId){
    const hit=fleetVehicleById(d.vehicleId);
    if(hit) return hit;
  }
  const did=d.id?String(d.id):'';
  if(!did||!d.companyId) return null;
  return (state.vehicles||[]).find(v=>v.companyId===d.companyId
    && (v.assignedDriverIds||[]).map(String).includes(did))||null;
}
function vehicleCrewSummary(v){
  if(!v) return '';
  const drv=fleetDriversAssignedToVehicle(v);
  if(!drv.length) return '';
  const names=drv.map(d=>d.name).join(', ');
  if(v.crewName) return `${v.crewName}: ${names}`;
  if(drv.length===1) return names;
  return `Экипаж: ${names}`;
}
/* setVehicleCrew → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-crew-works.js (фаза 7.3) */
/* primaryDriverForVehicle → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-crew-works.js (фаза 7.3) */
function migrateFleetCrewLinks(){
  (state.vehicles||[]).forEach(v=>{
    if(!v||!v.id) return;
    const ids=new Set((v.assignedDriverIds||[]).map(String));
    (state.drivers||[]).forEach(d=>{
      if(!d||d.companyId!==v.companyId||d.vehicleId!==v.id) return;
      if(!d.id) d.id=uuid();
      ids.add(String(d.id));
    });
    if(ids.size) v.assignedDriverIds=[...ids];
  });
}
function vehicleBusyAt(plate, atIso, exceptOrderId){
  const want=String(plate||'').trim();
  if(!want) return false;
  const at=atIso?Date.parse(atIso):Date.now();
  const placeholder=n=>!n || n==='—' || n==='-' || n==='Биржа' || n==='Диспетчер';
  return (state.orders||[]).some(o=>{
    if(!o || o.cancelledAt || looksClosedOrder(o)) return false;
    if(exceptOrderId && o.id===exceptOrderId) return false;
    const used=String(o.vehiclePlate||'').trim();
    const booked=String(o.bookedPlate||'').trim();
    const usedHit=!placeholder(used) && used===want;
    const bookedHit=booked===want && o.bookStatus!=='rejected';
    if(!usedHit && !bookedHit) return false;
    if(o.startOdometer!=null) return true;
    const start=Date.parse(o.vehicleAt||o.createdAt||0);
    const free=Date.parse(o.freeAt||0);
    if(Number.isFinite(free) && Number.isFinite(at) && at<free) return true;
    if(Number.isFinite(start) && Number.isFinite(at) && Math.abs(at-start)<3*3600*1000) return true;
    return false;
  });
}
/* availableFleetForCustomer → cabinets/customer/blocks/portal/customer-portal-helpers.js (фаза 7.3) */
/* freeOwnFleetForOrder → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-crew-works.js (фаза 7.3) */
function myCatalogDrivers(){
  if(!currentAdmin) return [];
  if(isSuperAdmin()){
    const f=state.adminOwnerFilter||'all';
    if(f&&f!=='all'&&f!=='_none'){
      const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(f):null;
      return co?fleetDriversForCompany(co.id):[];
    }
    if(f==='all') return state.drivers||[];
  }
  const co=currentOwnCompany();
  if(co) return fleetDriversForCompany(co.id);
  const sid=currentSpaceId();
  if(sid) return (state.drivers||[]).filter(d=>d.spaceId===sid || d.ownerAdminId===currentAdmin.id);
  return driversOwnedByAdminId(currentAdmin.id);
}
function myCatalogVehicles(){
  if(isSuperAdmin()){
    const f=state.adminOwnerFilter||'all';
    if(f&&f!=='all'&&f!=='_none'){
      const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(f):null;
      return co?fleetVehiclesForCompany(co.id):[];
    }
    if(f==='all') return state.vehicles||[];
  }
  const co=currentOwnCompany();
  if(co) return fleetVehiclesForCompany(co.id);
  const sid=currentSpaceId();
  if(!sid) return state.vehicles||[];
  return (state.vehicles||[]).filter(v=>!v.spaceId || v.spaceId===sid);
}
function adminOwnerOptionsHtml(selectedId){
  const list=(state.admins||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
  const sel=selectedId|| (currentAdmin&&currentAdmin.id) || (list[0]&&list[0].id) || '';
  return list.map(a=>`<option value="${esc(a.id)}" ${a.id===sel?'selected':''}>${esc(a.name)}</option>`).join('');
}
function resolveAdminOwner(adminId){
  const adm=(state.admins||[]).find(a=>a.id===adminId);
  if(adm){
    const co=ownCompanyForAdminId(adm.id);
    return {
      ownerAdminId:adm.id, ownerAdminName:adm.name, spaceId:adm.spaceId||null,
      companyId:co?co.id:null, companyName:co?co.name:null
    };
  }
  if(currentAdmin){
    const co=currentOwnCompany();
    return {
      ownerAdminId:currentAdmin.id, ownerAdminName:currentAdmin.name, spaceId:currentAdmin.spaceId||null,
      companyId:co?co.id:null, companyName:co?co.name:null
    };
  }
  return {ownerAdminId:null, ownerAdminName:null, spaceId:null, companyId:null, companyName:null};
}
