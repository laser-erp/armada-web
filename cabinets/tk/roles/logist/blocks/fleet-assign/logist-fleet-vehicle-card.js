/* АРМАДА logist / fleet-assign — карточка ТС (фаза 3 B.2) */
function openVehicleCard(vehicleId){
  if(!currentAdmin){ fillAdminLoginSelect(); show('admin-pin'); return; }
  // Из кабинета («Свой автопарк») активным остаётся пункт «Свой автопарк», а не «Рабочий стол».
  state._vehicleCardFromCabinet=typeof cabinetFrameNoteEntityCard==='function'?cabinetFrameNoteEntityCard('cab:fleet'):false;
  let v=fleetVehicleById(vehicleId);
  if(!v){
    const idx=(state.vehicles||[]).findIndex(x=>x.plate===vehicleId);
    v=idx>=0?state.vehicles[idx]:null;
  }
  if(!v){ alert('Авто не найдено'); openCatalogs(); return; }
  v=normalizeFleetVehicle(v);
  const vi=(state.vehicles||[]).findIndex(x=>x.id===v.id || (x.plate===v.plate && x.companyId===v.companyId));
  if(vi>=0) state.vehicles[vi]=Object.assign(state.vehicles[vi], v);
  else return;
  v=state.vehicles[vi];
  if(v.currentOdometer==null){
    // сначала из закрытых смен, иначе из заказов
    const fromShift=(state.shifts||[])
      .filter(s=>s && s.endedAt && !s.abandoned && s.vehiclePlate===v.plate
        && (!v.companyId || !s.ownCompanyId || s.ownCompanyId===v.companyId)
        && (s.parkingOdometer!=null || s.lastOdometerPoint!=null))
      .sort((a,b)=>new Date(b.endedAt)-new Date(a.endedAt))[0];
    const guess=fromShift
      ? +(fromShift.parkingOdometer??fromShift.lastOdometerPoint)
      : lastKnownOdometerForPlate(v.plate, v.companyId);
    if(guess!=null) v.currentOdometer=guess;
  }
  const d=logistVehicleCardData(v);
  d.box.innerHTML=logistVehicleCardFormHtml(v,d);
  logistVehicleCardWire1(v,vi,d.box,d.titleEl);
  logistVehicleCardWire2(v);
  if(typeof vehicleOwnershipBind==='function') vehicleOwnershipBind(v, ()=>openVehicleCard(v.id));
}
