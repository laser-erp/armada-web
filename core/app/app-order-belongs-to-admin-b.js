/* Вторая половина core/app/app-order-belongs-to-admin.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-order-belongs-to-admin.js. */
/**
 * Привязка заказа, созданного водителем: фирма авто смены → домашний профиль водителя
 * (админ с тем же ФИО) → первая запись с ownerAdminId.
 * Видят: супер-админ + админ этой фирмы.
 */
function resolveDriverOrderBinding(driverName, vehiclePlate){
  const plate=String(vehiclePlate||'').trim();
  const nm=String(driverName||'').trim();
  let companyId=null, companyName=null, spaceId=null, ownerAdminId=null, ownerAdminName=null;
  // Активная фирма сессии водителя — главный источник (не путать с копией ФИО в другой фирме)
  if(typeof DRIVER_COMPANY_ID!=='undefined' && DRIVER_COMPANY_ID && typeof DRIVER!=='undefined' && samePersonName(DRIVER, nm)){
    companyId=DRIVER_COMPANY_ID;
    const co=findCompanyById(companyId);
    if(co){ companyName=co.name; spaceId=co.spaceId||null; }
    const rec=findDriverRecord(nm, companyId);
    if(rec){
      spaceId=rec.spaceId||spaceId;
      ownerAdminId=rec.ownerAdminId||null;
      ownerAdminName=rec.ownerAdminName||null;
      companyName=rec.companyName||companyName;
    }
  }
  const veh=plate?(state.vehicles||[]).find(v=>v.plate===plate && (!companyId || v.companyId===companyId))
    || (state.vehicles||[]).find(v=>v.plate===plate):null;
  if(veh){
    if(!companyId){
      companyId=veh.companyId||null;
      companyName=veh.companyName||companyName;
      spaceId=veh.spaceId||spaceId;
    } else if(veh.companyId===companyId){
      spaceId=spaceId||veh.spaceId||null;
    }
  }
  const homeProfiles=(state.drivers||[]).filter(d=>samePersonName(d.name, nm));
  // Домашняя запись: водитель = админ с тем же ФИО (в выбранной фирме)
  let drv=null;
  if(companyId) drv=homeProfiles.find(d=>d.companyId===companyId)||null;
  if(!drv){
    drv=homeProfiles.find(d=>{
      const adm=(state.admins||[]).find(a=>a.id===d.ownerAdminId);
      return adm && samePersonName(adm.name, nm);
    }) || null;
  }
  if(!drv) drv=homeProfiles.find(d=>d.ownerAdminId && d.spaceId) || homeProfiles[0] || null;
  if(drv){
    if(!companyId && drv.companyId){ companyId=drv.companyId; companyName=drv.companyName||companyName; }
    if(!spaceId && drv.spaceId) spaceId=drv.spaceId;
    if(!ownerAdminId){ ownerAdminId=drv.ownerAdminId||null; ownerAdminName=drv.ownerAdminName||null; }
  }
  if(companyId && !companyName){
    const co=findCompanyById(companyId);
    if(co) companyName=co.name;
  }
  if(companyId && !spaceId){
    const co=findCompanyById(companyId);
    if(co && co.spaceId) spaceId=co.spaceId;
  }
  if(spaceId && !ownerAdminId){
    const adm=(state.admins||[]).find(a=>a.spaceId===spaceId);
    if(adm){ ownerAdminId=adm.id; ownerAdminName=adm.name; }
  }
  if(!ownerAdminId && nm){
    const adm=(state.admins||[]).find(a=>samePersonName(a.name, nm));
    if(adm){
      ownerAdminId=adm.id; ownerAdminName=adm.name;
      if(!spaceId) spaceId=adm.spaceId||null;
      if(!companyId){
        const co=ownCompanyForAdminId(adm.id);
        if(co){ companyId=co.id; companyName=co.name; if(!spaceId) spaceId=co.spaceId||adm.spaceId||null; }
      }
    }
  }
  return {
    ownerAdminId, ownerAdminName, spaceId,
    ownCompanyId:companyId||null, ownCompanyName:companyName||null
  };
}
/** Проставить/починить владельца у заказов, созданных водителем. */
function migrateDriverOrderOwners(){
  let changed=false;
  (state.orders||[]).forEach(o=>{
    if(!o || o.source!=='driver') return;
    if(o.ownerAdminId && o.spaceId && o.ownCompanyId) return;
    const bind=resolveDriverOrderBinding(o.driverName||DRIVER, o.vehiclePlate);
    if(!o.ownerAdminId && bind.ownerAdminId){ o.ownerAdminId=bind.ownerAdminId; o.ownerAdminName=bind.ownerAdminName; changed=true; }
    if(!o.spaceId && bind.spaceId){ o.spaceId=bind.spaceId; changed=true; }
    if(!o.ownCompanyId && bind.ownCompanyId){ o.ownCompanyId=bind.ownCompanyId; o.ownCompanyName=bind.ownCompanyName; changed=true; }
    if(!o.executorType){ o.executorType='own'; changed=true; }
  });
  return changed;
}
/** Заказы с битым ownerAdminId — привязать к админу space. */
function migrateRepairOrderOwnersBySpace(){
  let changed=false;
  (state.orders||[]).forEach(o=>{
    if(!o) return;
    if(o.customerSubmitted||o.source==='customer_portal'){
      const carrier=o.ownCompanyId?findCompanyById(o.ownCompanyId):null;
      const portalSid=carrier?carrierSpaceIdForPortalOrder(carrier, null):null;
      if(portalSid&&o.spaceId!==portalSid){ o.spaceId=portalSid; changed=true; }
    }
    if(!o.spaceId) return;
    const admForSpace=ownerAdminForSpaceId(o.spaceId);
    if(!admForSpace) return;
    const ownerOk=o.ownerAdminId&&(state.admins||[]).some(a=>a.id===o.ownerAdminId);
    if(ownerOk) return;
    o.ownerAdminId=admForSpace.id;
    o.ownerAdminName=admForSpace.name;
    changed=true;
  });
  return changed;
}
function isPartnerOnOrder(o){
  if(!o || !currentAdmin) return false;
  const myCo=currentOwnCompany();
  const app=o.transportApp;
  if(app && myCo && (app.carrierCompanyId===myCo.id || app.customerCompanyId===myCo.id)) return true;
  if(o.partnerSpaceId && o.partnerSpaceId===currentSpaceId()) return true;
  if(o.executorAdminId && o.executorAdminId===currentAdmin.id) return true;
  return false;
}
function isPortalSubmittedOrderForAdmin(o){
  if(!o) return false;
  return !!(o.customerSubmitted||o.source==='armada_sx'||o.source==='customer_portal'||o.publicLeadId);
}
