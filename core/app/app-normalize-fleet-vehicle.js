/* Общий код приложения (app.js): normalizeFleetVehicle, fleetVehicleById, lastKnownOdometerForPlate … — перенесено из app.js без изменений, фаза 7.4. */
function normalizeFleetVehicle(v){
  if(!v) return null;
  let plate=String(v.plate||'').trim();
  if(!plate) return null;
  const pru=typeof globalThis!=='undefined'?globalThis.armadaPlateRu:null;
  if(pru&&typeof pru.parseRuPlateInput==='function'){
    const parsed=pru.parseRuPlateInput(plate,{silent:true});
    if(parsed.ok) plate=parsed.plate;
  }
  let trailerPlate=v.hasTrailer?String(v.trailerPlate||'').trim():'';
  if(v.hasTrailer&&trailerPlate&&pru){
    const tr=pru.parseRuPlateInput(trailerPlate,{silent:true});
    if(tr.ok) trailerPlate=tr.plate;
  }
  const out={
    id:v.id||uuid(),
    plate,
    consumptionPer100Km:(+v.consumptionPer100Km>0)?+v.consumptionPer100Km:20,
    makeModel:String(v.makeModel||'').trim(),
    payloadTons:numOrNull(v.payloadTons),
    stsMaxMassKg:numOrNull(v.stsMaxMassKg),
    stsCurbMassKg:numOrNull(v.stsCurbMassKg),
    axles:(Number.isInteger(+v.axles)&&+v.axles>=1&&+v.axles<=9)?+v.axles:null,
    loadMethods:(Array.isArray(v.loadMethods)?v.loadMethods:[]).map(x=>String(x||'').trim()).filter((x,i,a)=>x&&a.indexOf(x)===i&&(typeof CUST_LOAD_METHODS==='undefined'||CUST_LOAD_METHODS.some(m=>m.id===x))),
    bodyLengthM:numOrNull(v.bodyLengthM),
    bodyWidthM:numOrNull(v.bodyWidthM),
    bodyHeightM:numOrNull(v.bodyHeightM),
    loadingFloorHeightM:numOrNull(v.loadingFloorHeightM),
    bodyTypeId:v.bodyTypeId?String(v.bodyTypeId).trim():null,
    hasTrailer:!!v.hasTrailer,
    trailerPlate:v.hasTrailer?trailerPlate:'',
    spaceId:v.spaceId||null,
    companyId:v.companyId||null,
    companyName:v.companyName||null,
    currentOdometer:numOrNull(v.currentOdometer),
    stsSeries:String(v.stsSeries||'').trim(),
    stsNumber:String(v.stsNumber||'').trim(),
    vin:String(v.vin||'').trim()||null,
    stsPhoto:docPhotoOrNull(v.stsPhoto),
    osagoValidUntil:String(v.osagoValidUntil||'').trim(),
    diagnosticCardValidUntil:String(v.diagnosticCardValidUntil||'').trim(),
    maintenanceValidUntil:String(v.maintenanceValidUntil||'').trim(),
    assignedDriverIds:(Array.isArray(v.assignedDriverIds)?v.assignedDriverIds:[]).map(String).filter(Boolean),
    crewName:String(v.crewName||'').trim(),
    serviceIntervals:(Array.isArray(v.serviceIntervals)?v.serviceIntervals:[]).map(normalizeServiceInterval).filter(Boolean),
    maintenanceLogs:(Array.isArray(v.maintenanceLogs)?v.maintenanceLogs:[]).map(normalizeMaintenanceLog).filter(Boolean)
  };
  // масса по СТС (F.1 − G) задаёт грузоподъёмность автоматически; ручной тоннаж — только без этих полей
  if(typeof vehicleStsMassCalc==='function'){
    const stsCalc=vehicleStsMassCalc(out.stsMaxMassKg, out.stsCurbMassKg);
    if(stsCalc.state==='ok') out.payloadTons=stsCalc.tons;
  }
  if(v.modelId) out.modelId=String(v.modelId).trim();
  if(v.catalogType) out.catalogType=String(v.catalogType).trim();
  if(v.catalogCorrectedByOwner) out.catalogCorrectedByOwner=true;
  if(v.catalogBenchmark&&typeof v.catalogBenchmark==='object') out.catalogBenchmark=v.catalogBenchmark;
  if(v.crane&&typeof v.crane==='object') out.crane=v.crane;
  if(v.rates===null) out.rates=null;
  else if(v.rates&&typeof v.rates==='object') out.rates=v.rates;
  if(v.schedule&&typeof v.schedule==='object') out.schedule=v.schedule;
  if(v.location&&typeof v.location==='object') out.location=v.location;
  if(v.rating&&typeof v.rating==='object') out.rating=v.rating;
  if(typeof globalThis!=='undefined'&&globalThis.armadaFleetRates&&globalThis.armadaFleetRates.normalizeVehicleFleetMeta){
    if(out.rates===null) globalThis.armadaFleetRates.normalizeVehicleFleetMeta(Object.assign({}, out, {rates:null}));
    else globalThis.armadaFleetRates.normalizeVehicleFleetMeta(out);
  }
  return out;
}
function fleetVehicleById(id){
  return (state.vehicles||[]).find(v=>v.id===id)||null;
}
function lastKnownOdometerForPlate(plate, companyId){
  const scored=(state.orders||[])
    .filter(o=>o.vehiclePlate===plate && (!companyId || o.ownCompanyId===companyId) && (o.endOdometer!=null || o.parkingAfterOdo!=null || o.startOdometer!=null))
    .map(o=>({
      odo:o.parkingAfterOdo??o.endOdometer??o.startOdometer,
      t:new Date(o.closedAt||o.endAt||o.createdAt||0).getTime()
    }))
    .filter(x=>x.odo!=null && +x.odo>=0)
    .sort((a,b)=>b.t-a.t);
  return scored.length?+scored[0].odo:null;
}
/** Один и тот же госномер (пробелы/регистр не важны). */
function sameVehiclePlate(a,b){
  const ka=normPlateKey(a), kb=normPlateKey(b);
  return !!(ka && kb && ka===kb);
}
/** Одометр для утреннего ЕТО: стоянка прошлой смены этого водителя на этой машине. */
function previousShiftOdometerForPlate(plate, companyId, driverId){
  if(!plate) return null;
  const drvId=String(driverId||'').trim();
  const shifts=(state.shifts||[])
    .filter(s=>s && s.endedAt && !s.abandoned && sameVehiclePlate(s.vehiclePlate, plate)
      && (!companyId || !s.ownCompanyId || s.ownCompanyId===companyId)
      && (!drvId || shiftAssignedDriverId(s)===drvId)
      && (s.parkingOdometer!=null || s.lastOdometerPoint!=null || s.odometer!=null))
    .sort((a,b)=>new Date(b.endedAt)-new Date(a.endedAt));
  if(shifts.length){
    const s=shifts[0];
    const odo=s.parkingOdometer??s.lastOdometerPoint??s.odometer;
    if(odo!=null && +odo>=0) return +odo;
  }
  // Без смены этого водителя на машине — только карточка/заказы (нижняя граница), без «Как вчера»
  return null;
}
/** Подсказка одометра, если нет смены водителя: карточка авто / заказы. */
function fallbackOdometerForPlate(plate, companyId){
  if(!plate) return null;
  const list=state.vehicles||[];
  let v=companyId?list.find(x=>x.plate===plate && x.companyId===companyId):null;
  if(!v) v=list.find(x=>x.plate===plate);
  if(v && v.currentOdometer!=null && +v.currentOdometer>=0) return +v.currentOdometer;
  return lastKnownOdometerForPlate(plate, companyId);
}
