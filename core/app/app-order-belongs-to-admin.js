/* Общий код приложения (app.js): orderBelongsToAdmin, isMyFirmOrder, adminFleetCompanyId … — перенесено из app.js без изменений, фаза 7.4. */
function orderBelongsToAdmin(o, adminId){
  if(!o || !adminId) return false;
  if(o.ownerAdminId===adminId) return true;
  const adm=(state.admins||[]).find(a=>a.id===adminId);
  const co=ownCompanyForAdminId(adminId);
  if(o.customerSubmitted && co && o.ownCompanyId && o.ownCompanyId===co.id) return true;
  // Водитель из парка этой фирмы + заказ на фирму — виден админу фирмы
  // (даже если ownerAdminId ошибочно чужой из‑за старого бага входа)
  if(co && o.ownCompanyId===co.id){
    const oid=orderAssignedDriverId(o);
    if(oid && fleetDriversForCompany(co.id).some(d=>d&&String(d.id)===oid)) return true;
  }
  // Своё пространство — только если заказ на нашу фirmу (legacy: space совпал, firm чужой)
  if(adm && adm.spaceId && o.spaceId===adm.spaceId){
    if(co && o.ownCompanyId && o.ownCompanyId!==co.id) return false;
    if(!o.ownerAdminId || o.ownerAdminId===adminId) return true;
    const oid=orderAssignedDriverId(o);
    if(oid && fleetDriversForCompany(co.id).some(d=>d&&String(d.id)===oid)) return true;
  }
  // Чужой явный владелец и не наш водитель — не показываем
  if(o.ownerAdminId && o.ownerAdminId!==adminId) return false;
  if(co && o.ownCompanyId && o.ownCompanyId===co.id){
    if(!o.spaceId || (adm && o.spaceId===adm.spaceId)) return true;
    return false;
  }
  if(o.spaceId || o.ownCompanyId) return false;
  const oid=orderAssignedDriverId(o);
  if(!oid) return false;
  if(co) return fleetDriversForCompany(co.id).some(d=>d&&String(d.id)===oid);
  return driversOwnedByAdminId(adminId).some(d=>d&&String(d.id)===oid);
}
function isMyFirmOrder(o){
  if(!o || !currentAdmin) return false;
  if(typeof superAdminCabinetViewActive==='function'&&superAdminCabinetViewActive()){
    const co=typeof currentOwnCompany==='function'?currentOwnCompany():null;
    if(co&&o.ownCompanyId===co.id) return true;
    const sid=typeof catalogViewSpaceId==='function'?catalogViewSpaceId():null;
    if(sid&&typeof orderSpaceId==='function'&&orderSpaceId(o)===sid){
      return orderBelongsToAdmin(o, currentAdmin.id);
    }
    return false;
  }
  return orderBelongsToAdmin(o, currentAdmin.id);
}
/** Чей парк показывать и назначать текущему админу (не чужой firm по ownCompanyId заказа). */
function adminFleetCompanyId(o){
  const myCo=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  if(!myCo) return null;
  if(isSuperAdmin()){
    const f=state.adminOwnerFilter||'all';
    if(f&&f!=='all'&&f!=='_none'){
      const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(f):null;
      return co?co.id:null;
    }
    if(o&&o.ownCompanyId){
      const oc=findCompanyById(o.ownCompanyId);
      if(oc&&companyHasRole(oc,'own')) return o.ownCompanyId;
    }
    return myCo.id;
  }
  return myCo.id;
}
/** Назначение своим парком — только на заказы своей firmы (не Armada из кабинета Nechaev). */
function adminOrderUsesMyFleet(o){
  if(!o||!currentAdmin) return false;
  const myCo=currentOwnCompany();
  if(!myCo) return false;
  if(!isMyFirmOrder(o)) return false;
  if(isSuperAdmin()){
    const f=state.adminOwnerFilter||'all';
    if(f&&f!=='all'&&f!=='_none'){
      const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(f):null;
      return !!(co&&o.ownCompanyId===co.id);
    }
    return true;
  }
  if(o.ownCompanyId&&o.ownCompanyId!==myCo.id) return false;
  return true;
}
