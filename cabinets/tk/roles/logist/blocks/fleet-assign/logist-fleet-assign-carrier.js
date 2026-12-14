/* АРМАДА logist / fleet-assign — внешний перевозчик из справочника, выбор водителя из поля. Фаза 7.4: деление logist-fleet-assign.js, перенос без изменений. */
function partnerSpaceIdForCarrierCard(carrierCo){
  if(!carrierCo) return null;
  if(carrierCo.partnerSpaceId) return carrierCo.partnerSpaceId;
  if(typeof carrierSpaceIdForPortalOrder==='function'){
    const sid=carrierSpaceIdForPortalOrder(carrierCo, null);
    if(sid) return sid;
  }
  return carrierCo.spaceId||null;
}
function adminExternalCarrierCard(o, carrierCo){
  carrierCo=carrierCo||(o&&o.carrierCompanyId?findCompanyById(o.carrierCompanyId):null);
  if(!carrierCo||!companyHasRole(carrierCo,'carrier')) return null;
  if(o&&o.ownCompanyId&&carrierCo.id===o.ownCompanyId) return null;
  if(carrierCo.partnerSpaceId) return carrierCo;
  const dr=(carrierCo.drivers||[]).length;
  const vh=(carrierCo.vehicles||[]).length;
  if(dr&&vh&&o&&carrierCo.spaceId&&o.spaceId===carrierCo.spaceId) return carrierCo;
  return null;
}
function applyCarrierDirectoryAssignment(o, carrierCo, driverName, plate, opts){
  if(!o||!carrierCo) return {ok:false, message:'Нет карточки перевозчика'};
  const ext=adminExternalCarrierCard(o, carrierCo);
  if(!ext) return {ok:false, message:'Это не партнёр из справочника'};
  const drvNm=String(driverName||'').trim();
  const pl=String(plate||'').trim();
  if(!drvNm||!pl) return {ok:false, message:'Нет водителя или авто партнёра'};
  const drList=ext.drivers||[];
  const vhList=ext.vehicles||[];
  const drv=drList.find(d=>d&&samePersonName(d.name, drvNm.replace(/^\[Перевозчик\]\s*/i,'')))
    ||drList.find(d=>d&&samePersonName(d.name, drvNm));
  const veh=vhList.find(v=>v&&v.plate===pl);
  if(!drv) return {ok:false, message:'Водитель не из карточки перевозчика'};
  if(!veh) return {ok:false, message:'Авто не из карточки перевозчика'};
  const miss=typeof vehicleMissingAssignBlockParams==='function'?vehicleMissingAssignBlockParams(veh):[];
  if(miss.length){
    const hint=typeof vehicleAssignBlockHint==='function'?vehicleAssignBlockHint(veh):vehicleRequiredParamsMessage(miss);
    return {ok:false, message:`${veh.plate} — ${hint}`};
  }
  // партнёр: перегруз по СТС (уровень 1) не блокируем — предупреждение и overloadAck {partner:true}; тяжеловесное (уровень 2) — запрет
  const partnerOverload=typeof overloadPartnerGuard==='function'?overloadPartnerGuard(o, veh):null;
  if(partnerOverload&&partnerOverload.ok===false) return partnerOverload;
  const displayDrv=/^\[Перевозчик\]/i.test(drvNm)?drvNm:`[Перевозчик] ${drv.name}`;
  o.onExchange=false;
  o.executorType='carrier';
  o.carrierCompanyId=ext.id;
  o.carrierCompanyName=ext.name;
  o.carrierDriverId=drv.id||null;
  o.carrierVehicleId=veh.id||null;
  o.partnerSpaceId=partnerSpaceIdForCarrierCard(ext);
  o.driverName=displayDrv;
  o.vehiclePlate=veh.plate;
  o.driverPhone=formatPhone(drv.phone||o.driverPhone||'');
  o.driverPercent=0;
  o.ownFleetDriverId=null;
  o.driverId=drv.id||null;
  o.vehicleId=veh.id||null;
  if(partnerOverload&&partnerOverload.overloadAck) o.overloadAck=partnerOverload.overloadAck; else delete o.overloadAck;
  o.executorAdminId=currentAdmin?currentAdmin.id:null;
  if(typeof clearOrderBooking==='function') clearOrderBooking(o);
  if(typeof stampConfirmedBooking==='function') stampConfirmedBooking(o, veh.plate);
  stampOrderDriverPhone(o);
  if(typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(o);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('assign-carrier-partner');
  return {ok:true, order:o, reassign:false};
}
function adminDetailDriverPickFromField(firmId){
  const raw=String(($('d-driver-name')||{}).value||'').trim();
  if(!raw) return {name:'', rec:null};
  const list=fleetDriversForCompany(firmId);
  const byId=list.find(d=>d&&String(d.id)===raw);
  if(byId) return {name:String(byId.name||'').trim(), rec:byId};
  const rec=typeof findDriverRecord==='function'?findDriverRecord(raw, firmId):null;
  return {name:rec?String(rec.name||'').trim():raw, rec};
}
