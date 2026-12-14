/* Общий код приложения (app.js): etoFieldsComplete, isEtoDone, stampShiftOwner — перенесено из app.js без изменений, фаза 7.4. */
function etoFieldsComplete(shift){
  if(!shift) return false;
  const L=shift.light||{};
  return !!(shift.vehiclePlate && shift.odometer!=null && shift.fuelLiters!=null
    && (shift.gur||shift.powerSteeringLevel)
    && (shift.coolant||shift.coolantLevel)
    && (L.lowBeam&&L.brake&&L.turn)
    && (shift.oil||shift.engineOilLevel));
}
/** ЕТО засчитывается только в календарный день прохождения */
function isEtoDone(shift){
  if(!shift) return false;
  if(shift.lockEto && etoFieldsComplete(shift)) return true;
  if(shift.completedAt && isSameLocalDay(shift.completedAt)) return true;
  // Незавершённый осмотр только в день открытия смены
  if(!isSameLocalDay(shift.startedAt)) return false;
  // completedAt с другой «локальной» датой не должен ломать уже заполненный осмотр сегодня
  return etoFieldsComplete(shift) || !!(shift.vehiclePlate && shift.odometer!=null && shift.fuelLiters!=null
    && (shift.gur||shift.powerSteeringLevel)
    && (shift.coolant||shift.coolantLevel)
    && (shift.oil||shift.engineOilLevel));
}
/* invalidateStaleEto → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
/** Привязать смену к водителю и фирме (как заказ с source=driver). */
function stampShiftOwner(shift, driverName, vehiclePlate){
  if(!shift) return shift;
  const name=String(driverName||shift.driverName||'').trim();
  const plate=String(vehiclePlate||shift.vehiclePlate||'').trim();
  if(!name && !plate) return shift;
  // Фирма: авто смены → компания выбранного водителя → домашний профиль
  let companyId=null;
  if(plate){
    const veh=(state.vehicles||[]).find(v=>v.plate===plate);
    if(veh && veh.companyId) companyId=veh.companyId;
  }
  if(!companyId && name && DRIVER && DRIVER_COMPANY_ID && samePersonName(name, DRIVER)) companyId=DRIVER_COMPANY_ID;
  const rec=name?findDriverRecord(name, companyId):null;
  const bind=name?resolveDriverOrderBinding(name, plate):{ownerAdminId:null,ownerAdminName:null,spaceId:null,ownCompanyId:null,ownCompanyName:null};
  if(name) shift.driverName=name;
  if(rec&&rec.id) shift.driverId=String(rec.id);
  if(rec||bind.ownerAdminId){
    shift.ownerAdminId=(rec&&rec.ownerAdminId)||bind.ownerAdminId||shift.ownerAdminId||null;
    shift.ownerAdminName=(rec&&rec.ownerAdminName)||bind.ownerAdminName||shift.ownerAdminName||null;
  }
  shift.spaceId=(rec&&rec.spaceId)||bind.spaceId||shift.spaceId||null;
  shift.ownCompanyId=companyId||(rec&&rec.companyId)||bind.ownCompanyId||shift.ownCompanyId||null;
  shift.ownCompanyName=(rec&&rec.companyName)||bind.ownCompanyName||shift.ownCompanyName||null;
  if(shift.ownCompanyId && !shift.ownCompanyName){
    const co=findCompanyById(shift.ownCompanyId);
    if(co) shift.ownCompanyName=co.name;
  }
  if(shift.ownCompanyId && !shift.spaceId){
    const co=findCompanyById(shift.ownCompanyId);
    if(co && co.spaceId) shift.spaceId=co.spaceId;
  }
  if(shift.spaceId && !shift.ownerAdminId){
    const adm=(state.admins||[]).find(a=>a.spaceId===shift.spaceId);
    if(adm){ shift.ownerAdminId=adm.id; shift.ownerAdminName=adm.name; }
  }
  return shift;
}
