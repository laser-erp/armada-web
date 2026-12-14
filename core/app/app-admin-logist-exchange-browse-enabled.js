/* Общий код приложения (app.js): adminLogistExchangeBrowseEnabled, adminDocsEtrnUiEnabled, adminDocsTnPrintUiEnabled … — перенесено из app.js без изменений, фаза 7.4. */
function adminLogistExchangeBrowseEnabled(){
  const sid=typeof currentSpaceId==='function'?currentSpaceId():null;
  if(!sid) return false;
  if(typeof cabinetModuleEnabledForUi==='function'){
    const sp=typeof findSpaceById==='function'?findSpaceById(sid):null;
    if(sp&&!cabinetModuleEnabledForUi('exchange',sp)) return false;
  }
  if(typeof getBillingForSpace!=='function') return false;
  const b=getBillingForSpace(sid);
  return !!(b&&b.exchangeEnabled);
}
function adminDocsEtrnUiEnabled(spaceOpt){
  if(typeof cabinetFunctionEnabledForUi!=='function') return true;
  let sp=spaceOpt;
  if(!sp&&typeof currentSpaceId==='function'&&typeof findSpaceById==='function'){
    const sid=currentSpaceId();
    sp=sid?findSpaceById(sid):null;
  }
  if(!sp) return true;
  return cabinetFunctionEnabledForUi('docs','etrn_flow',sp);
}
function adminDocsTnPrintUiEnabled(spaceOpt){
  if(typeof cabinetFunctionEnabledForUi!=='function') return true;
  let sp=spaceOpt;
  if(!sp&&typeof currentSpaceId==='function'&&typeof findSpaceById==='function'){
    const sid=currentSpaceId();
    sp=sid?findSpaceById(sid):null;
  }
  if(!sp) return true;
  return cabinetFunctionEnabledForUi('docs','tn_print',sp);
}
/** Доступ: супер — любой; биржа — админам с тарифом; иначе только свои (owner/space фирмы) / партнёр. */
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
function numOrNull(raw){
  const n=+String(raw??'').replace(',','.');
  return (n>0 && !Number.isNaN(n))?n:null;
}
function vehicleSpecText(v){
  if(!v) return '';
  const bits=[];
  if(v.bodyTypeId && typeof bodyTypeInputLabel==='function') bits.push(bodyTypeInputLabel(v.bodyTypeId));
  if(v.payloadTons>0) bits.push(v.payloadTons+'т');
  if([v.bodyLengthM,v.bodyWidthM,v.bodyHeightM].every(x=>x>0))
    bits.push(`${v.bodyLengthM}×${v.bodyWidthM}×${v.bodyHeightM}м`);
  if(v.hasTrailer){
    bits.push(v.trailerPlate?`прицеп ${v.trailerPlate}`:'+ прицеп');
  }
  return bits.join(' · ');
}
function orderTempRangeText(o){
  if(!o) return null;
  const fmt=v=>{
    const n=+v;
    if(!Number.isFinite(n)) return '';
    return (n>0?'+':'')+n;
  };
  const from=o.cargoTempFromC;
  const to=o.cargoTempToC;
  if(from!=null || to!=null){
    const f=from!=null?fmt(from):'';
    const t=to!=null?fmt(to):'';
    if(f&&t) return f+'…'+t+'°C';
    if(f) return f+'°C';
    if(t) return 'до '+t+'°C';
  }
  if(o.cargoTempC!=null && o.cargoTempC!=='') return o.cargoTempC+'°C';
  return null;
}
function orderReqText(o){
  if(!o) return '';
  const bits=[];
  if(o.tripMode) bits.push(tripModeLabel(o.tripMode));
  const vtLabels=Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds.length
    ?o.vehicleTypeIds.map(id=>typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(id):id).filter(Boolean)
    :[];
  if(vtLabels.length) bits.push(vtLabels.join(', '));
  else if(o.reqBodyType) bits.push(bodyTypeLabel(o.reqBodyType)||o.reqBodyType);
  if(Array.isArray(o.loadingMethods)&&o.loadingMethods.length){
    bits.push('загр.: '+o.loadingMethods.map(id=>typeof custLoadMethodLabel==='function'?custLoadMethodLabel(id):id).join(', '));
  }
  if(Array.isArray(o.unloadingMethods)&&o.unloadingMethods.length){
    bits.push('выгр.: '+o.unloadingMethods.map(id=>typeof custUnloadMethodLabel==='function'?custUnloadMethodLabel(id):id).join(', '));
  }
  if(o.cargoKind) bits.push(cargoKindLabel(o.cargoKind)||o.cargoKind);
  if(o.cargoDescription) bits.push(o.cargoDescription);
  if(o.cargoPlaces>0) bits.push(o.cargoPlaces+' мест');
  if(o.cargoVolumeM3>0) bits.push(o.cargoVolumeM3+' м³');
  if(o.cargoPackaging && typeof custPackagingLabel==='function') bits.push(custPackagingLabel(o.cargoPackaging));
  if(o.cargoFragile) bits.push('хрупкий');
  const tempBit=orderTempRangeText(o);
  if(tempBit) bits.push(tempBit);
  const mass=typeof formatOrderCargoMassDisplay==='function'?formatOrderCargoMassDisplay(o):'';
  if(mass) bits.push(mass);
  const payloadMin=typeof formatOrderVehiclePayloadMinDisplay==='function'?formatOrderVehiclePayloadMinDisplay(o):'';
  if(payloadMin) bits.push(payloadMin);
  if(o.routeKm>0) bits.push('~'+o.routeKm+' км');
  if([o.reqLengthM,o.reqWidthM,o.reqHeightM].every(x=>x>0))
    bits.push(`кузов ≥ ${o.reqLengthM}×${o.reqWidthM}×${o.reqHeightM}м`);
  else {
    if(o.reqLengthM>0) bits.push('Д≥'+o.reqLengthM+'м');
    if(o.reqWidthM>0) bits.push('Ш≥'+o.reqWidthM+'м');
    if(o.reqHeightM>0) bits.push('В≥'+o.reqHeightM+'м');
  }
  return bits.join(' · ');
}
