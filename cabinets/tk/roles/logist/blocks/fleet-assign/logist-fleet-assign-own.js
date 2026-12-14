/* АРМАДА logist / fleet-assign — назначение своего парка. Фаза 7.4: деление logist-fleet-assign.js, перенос без изменений. */
async function applyOwnFleetAssignment(o, driver, plate, firmId, opts){
  const skipDocsConfirm=opts&&opts.skipDocsConfirm;
  let drvRec=opts&&opts.driverRec?opts.driverRec:null;
  if(!drvRec&&opts&&opts.driverId){
    drvRec=(state.drivers||[]).find(d=>d&&String(d.id)===String(opts.driverId))||null;
  }
  if(!drvRec&&driver) drvRec=typeof findDriverRecord==='function'?findDriverRecord(driver, firmId):null;
  if(drvRec&&drvRec.name) driver=String(drvRec.name).trim();
  plate=resolveAssignPlate(driver, plate, firmId);
  if(!o||!driver||!plate) return {ok:false, message:'Нет водителя или авто'};
  const expected=typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):firmId;
  if(!expected) return {ok:false, message:'Нет парка для назначения'};
  if(firmId!==expected) return {ok:false, message:'Назначайте только парк своей фирмы'};
  firmId=expected;
  if(!drvRec||!fleetDriversForCompany(firmId).some(d=>d&&String(d.id)===String(drvRec.id))){
    return {ok:false, message:`Водитель ${driver} не из парка фирмы`};
  }
  const veh=fleetVehiclesForCompany(firmId).find(v=>v.plate===plate);
  if(!veh) return {ok:false, message:`Авто ${plate} не из парка фирмы`};
  const miss=typeof vehicleMissingAssignBlockParams==='function'?vehicleMissingAssignBlockParams(veh):[];
  if(miss.length){
    const hint=typeof vehicleAssignBlockHint==='function'?vehicleAssignBlockHint(veh):vehicleRequiredParamsMessage(miss);
    return {ok:false, message:`${plate} — ${hint}`};
  }
  const overloadBlock=typeof overloadAssignGuard==='function'?overloadAssignGuard(o, veh, {
    ack:opts&&opts.overloadAck,
    // настройка кабинета «разрешать с подтверждением»: после галочки повторяем назначение с overloadAck
    retry:(ack)=>{
      Promise.resolve(applyOwnFleetAssignment(o, driver, plate, firmId, Object.assign({}, opts, {overloadAck:ack}))).then(r=>{
        if(!r||!r.ok){ if(!(r&&r.overloadShown)) alert((r&&r.message)||'Не удалось назначить'); return; }
        commitOwnFleetAssignment(o, {reassign:r.reassign});
        if(typeof renderAdmin==='function') renderAdmin();
      });
    }
  }):null;
  if(overloadBlock) return overloadBlock;
  if(!vehicleFitsOrder(veh, o)){
    const soft=opts&&opts.allowMismatch;
    if(!soft&&!adminConfirmVehicleFleetMismatch(plate, o, veh)){
      return {ok:false, message:'Назначение отменено'};
    }
  }
  const prevDriver=String(o.driverName||'').trim();
  const prevPlate=String(o.vehiclePlate||'').trim();
  const wasReassign=typeof fleetCrewOrderAssignNeedsReason==='function'
    &&fleetCrewOrderAssignNeedsReason(o, driver, plate, drvRec&&drvRec.id);
  if(!skipDocsConfirm){
    if(typeof confirmIfDriverDocsIncomplete==='function'&&!(await confirmIfDriverDocsIncomplete(drvRec, driver))){
      return {ok:false, message:'Назначение отменено'};
    }
  }
  if(typeof healPhantomPortalClose==='function') healPhantomPortalClose(o);
  let crewReason='Назначение на заказ';
  if(typeof promptFleetCrewAssignReason==='function'&&typeof recordOrderFleetCrewAssign==='function'){
    const preset=opts&&opts.assignReason!=null?String(opts.assignReason).trim():'';
    const reason=preset||promptFleetCrewAssignReason(o, driver, plate);
    if(reason===null) return {ok:false, message:'Назначение отменено'};
    crewReason=reason;
  }
  if(wasReassign&&typeof detachOrderFromOtherDriverShifts==='function'){
    detachOrderFromOtherDriverShifts(o.id, driver, drvRec&&drvRec.id);
  }
  o.onExchange=false;
  o.executorType='own';
  o.driverName=driver;
  o.vehiclePlate=plate;
  o.driverPercent=driverPercent(driver, firmId);
  o.driverPhone=driverPhone(driver, firmId);
  o.ownFleetDriverId=drvRec&&drvRec.id?drvRec.id:null;
  o.driverId=drvRec&&drvRec.id?drvRec.id:null;
  if(o.driverBindNeedsManual) delete o.driverBindNeedsManual;
  o.vehicleId=veh&&veh.id?veh.id:null;
  if(opts&&opts.overloadAck) o.overloadAck=opts.overloadAck; else delete o.overloadAck; // подтверждение перегруза относится к прежней машине
  o.carrierCompanyId=null;
  o.carrierDriverId=null;
  o.carrierVehicleId=null;
  o.carrierCompanyName='';
  o.partnerSpaceId=null;
  o.executorAdminId=currentAdmin?currentAdmin.id:null;
  if(typeof clearOrderBooking==='function') clearOrderBooking(o);
  if(typeof stampConfirmedBooking==='function') stampConfirmedBooking(o, plate);
  stampOrderDriverPhone(o);
  // одна цена: при назначении заказчику — итог по тарифу, если логист не вводил цену руками
  if(typeof applyAutoPriceForClient==='function') applyAutoPriceForClient(o);
  if(typeof recordOrderFleetCrewAssign==='function'){
    recordOrderFleetCrewAssign(o, {
      driver, plate, firmId, reason: crewReason, prevDriver, prevPlate,
    });
  }
  if(typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(o);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('assign-fleet');
  return {ok:true, order:o, reassign:wasReassign};
}
function commitOwnFleetAssignment(o, opts){
  if(!o) return;
  const wasReassign=!!(opts&&opts.reassign);
  if(typeof orderTransportDocUsesEtrn==='function'&&orderTransportDocUsesEtrn(o)){
    if(wasReassign&&typeof refreshEtrnAfterDriverReassign==='function'){
      refreshEtrnAfterDriverReassign(o);
    }else if(typeof ensureEtrnForOrder==='function'){
      ensureEtrnForOrder(o, {silent:true});
    }
  }
  if(typeof publishCustomerDriverDocsConfirm==='function'){
    publishCustomerDriverDocsConfirm(o);
  }
  const push=upsertOrder(o);
  if(push&&typeof push.then==='function'){
    push.then(r=>{
      if(!r||!r.ok) console.warn('assign push', r);
    });
  }else if(typeof persistOrderAssignmentImmediate!=='function'&&typeof persist==='function'){
    persist();
  }
}
