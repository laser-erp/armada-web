/* Вторая половина core/app/app-admin-logist-exchange-browse-enabled.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-admin-logist-exchange-browse-enabled.js. */
function vehiclePodborHooks(){
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  return {
    vehicleSpec:null,
    missingBlock:typeof vehicleMissingAssignBlockParams==='function'?vehicleMissingAssignBlockParams:null,
    bodyMatch:typeof vehicleBodyTypeMatchesOrder==='function'?vehicleBodyTypeMatchesOrder:null,
    methodMatch:typeof vehicleLoadMethodsMatchOrder==='function'?vehicleLoadMethodsMatchOrder:null,
    vehicleHeightMForPodbor:bh&&bh.vehicleHeightMForPodbor?spec=>bh.vehicleHeightMForPodbor(spec):null
  };
}
function adminFleetPoolForOrder(vehicles, order){
  const fitO=orderForVehicleFitCheck(order);
  const hooks=vehiclePodborHooks();
  const matched=typeof fleetVehiclesMatchingOrder==='function'
    ?fleetVehiclesMatchingOrder(vehicles, fitO, hooks)
    :[];
  return {matched};
}
function orderForVehicleFitCheck(o){
  if(typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.orderForVehicleFitCheck) return armadaVehiclePodbor.orderForVehicleFitCheck(o);
  return o;
}
function orderVehicleWeightUnknown(o){
  if(typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.orderVehicleWeightUnknown) return armadaVehiclePodbor.orderVehicleWeightUnknown(o);
  return !(+(o&&o.reqPayloadTons)>0);
}
function sortFleetVehiclesByClosestPayload(vehicles){
  if(typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.sortFleetVehiclesByClosestPayload) return armadaVehiclePodbor.sortFleetVehiclesByClosestPayload(vehicles);
  return (vehicles||[]).slice();
}
function fleetVehiclesMatchingOrder(vehicles, order){
  const hooks=vehiclePodborHooks();
  if(typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.fleetVehiclesMatchingOrder){
    return armadaVehiclePodbor.fleetVehiclesMatchingOrder(vehicles, order, hooks);
  }
  return (vehicles||[]).filter(v=>vehicleFitsOrder(v, order));
}
/** ТС подходит, если каждое указанное требование закрыто его характеристикой. */
function vehicleFitsOrder(v, o){
  if(typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.vehicleFitsOrderCore){
    return armadaVehiclePodbor.vehicleFitsOrderCore(v, o, vehiclePodborHooks());
  }
  if(!v || !o) return false;
  return false;
}
function readOrderRequirementsFromCreate(){
  return {
    reqPayloadTons:numOrNull(($('create-req-pay')||{}).value),
    reqLengthM:numOrNull(($('create-req-l')||{}).value),
    reqWidthM:numOrNull(($('create-req-w')||{}).value),
    reqHeightM:numOrNull(($('create-req-h')||{}).value)
  };
}
function readCreateCargoFromForm(){
  const kind=(($('create-cargo-kind')||{}).value||'').trim();
  return {
    cargoDescription:(($('create-cargo-desc')||{}).value||'').trim(),
    cargoKind:kind||null
  };
}
function fillCreateCargoKindSelect(){
  const sel=$('create-cargo-kind');
  if(!sel) return;
  const cur=sel.value;
  const kinds=typeof CARGO_KINDS!=='undefined'?CARGO_KINDS:[];
  sel.innerHTML=`<option value="">— не указан —</option>`+
    kinds.map(t=>`<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');
  if(cur && kinds.some(t=>t.id===cur)) sel.value=cur;
}
function wireCreateAddressFields(){
  const bumpRoute=()=>{
    if(typeof scheduleCreateRouteEstimate==='function') scheduleCreateRouteEstimate();
  };
  const attach=(id)=>{
    const el=$(id);
    if(!el || el.dataset.addrHooked) return;
    el.dataset.addrHooked='1';
    if(typeof wireAddressAutocomplete==='function'){
      wireAddressAutocomplete(el, { onSelect:bumpRoute, onBlur:bumpRoute, minLen:3 });
    }
  };
  attach('create-load');
  attach('create-unload');
}
/** Пространство фирмы заказа: spaceId, иначе через компанию или админа. */
function orderSpaceId(o){
  if(!o) return null;
  if(o.spaceId) return o.spaceId;
  if(o.ownCompanyId){
    const co=findCompanyById(o.ownCompanyId);
    if(co && co.spaceId) return co.spaceId;
  }
  if(o.ownerAdminId){
    const adm=(state.admins||[]).find(a=>a.id===o.ownerAdminId);
    if(adm && adm.spaceId) return adm.spaceId;
  }
  return null;
}
