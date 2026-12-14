/* Функции из core/order/order-model.js (buildCreateDraftFromForm, syncOrderPricingFields) — перенесено без изменений, фаза 7.4. Грузится ДО core/order/order-model.js. */

function buildCreateDraftFromForm(){
  const ownId=(($('create-own-company')||{}).value)||(currentOwnCompany()||{}).id;
  const fin=financeForCompanyId(ownId);
  const km=createRouteKm>0?createRouteKm:null;
  const trip=km?inferTripMode(km, fin):null;
  const reqs=typeof readOrderRequirementsFromCreate==='function'?readOrderRequirementsFromCreate():{};
  const cargo=typeof readCreateCargoFromForm==='function'?readCreateCargoFromForm():{};
  const mode=createExecMode();
  const ownCo=findCompanyById(ownId);
  let plate=(($('create-plate')||{}).value||'').trim();
  let driver=(($('create-driver')||{}).value||'').trim();
  let driverPct=0;
  let carrierCoId=null;
  if(mode==='carrier'){
    carrierCoId=(($('create-carrier-company')||{}).value)||null;
    const carrierCo=findCompanyById(carrierCoId);
    const drv=(carrierCo&&carrierCo.drivers||[]).find(d=>d.id===(($('create-carrier-driver')||{}).value));
    if(drv) driver=drv.name;
    const veh=carrierOrderVehicles(carrierCo).find(v=>v.id===(($('create-carrier-vehicle')||{}).value));
    if(veh) plate=veh.plate;
  }else if(mode==='own'&&driver&&ownCo){
    driverPct=driverPercent(driver, ownCo.id);
  }
  const pricingMode=(($('create-pricing-mode')||{}).value)||'shift';
  const tripPrice=numOrNull(($('create-trip-price')||{}).value);
  const shiftCode=String((($('create-shift-code')||{}).value)||'7+1').trim();
  return {
    ownCompanyId:ownId||null,
    estimateKm:km,
    routeKm:km,
    tripMode:trip,
    fulfillment:createFulfillmentForPrice(),
    execMode:mode,
    reqPayloadTons:reqs.reqPayloadTons,
    reqBodyType:null,
    cargoKind:cargo.cargoKind||null,
    cargoDescription:cargo.cargoDescription||'',
    estimateWorkHours:fin.minWorkHours||4,
    emptyKmBefore:0,
    vehiclePlate:plate||null,
    driverName:driver||null,
    driverPercent:driverPct,
    carrierCompanyId:carrierCoId,
    ratePerKmCash:fin.defaultRatePerKmCash,
    ratePerHourWork:fin.defaultRatePerHourWork,
    orderPricingMode:pricingMode==='trip'||pricingMode==='hourly'||pricingMode==='shift'?pricingMode:'shift',
    cityShiftCode:shiftCode||'7+1',
    tripPrice:tripPrice>0?Math.round(tripPrice):null,
    tripKmLimit:numOrNull(($('create-trip-km-limit')||{}).value),
    tripLoadingMinutesLimit:numOrNull(($('create-trip-load-min')||{}).value),
    tripUnloadingMinutesLimit:numOrNull(($('create-trip-unload-min')||{}).value)
  };
}

function syncOrderPricingFields(o){
  if(!o||typeof o!=='object') return false;
  let changed=false;
  const price=numOrNull(o.price)!=null?numOrNull(o.price):numOrNull(o.priceForClient);
  const carrierPrice=numOrNull(o.carrierPrice)!=null?numOrNull(o.carrierPrice):numOrNull(o.priceForCarrier);
  if(price!=null&&o.price!==price){ o.price=price; changed=true; }
  if(price!=null&&o.priceForClient!==price){ o.priceForClient=price; changed=true; }
  if(carrierPrice!=null&&o.carrierPrice!==carrierPrice){ o.carrierPrice=carrierPrice; changed=true; }
  if(carrierPrice!=null&&o.priceForCarrier!==carrierPrice){ o.priceForCarrier=carrierPrice; changed=true; }
  const cid=o.carrierId||o.carrierCompanyId||o.ownCompanyId||null;
  if(cid&&o.carrierId!==cid){ o.carrierId=cid; changed=true; }
  if(price!=null&&carrierPrice!=null){
    const margin=Math.round((price-carrierPrice)*100)/100;
    if(o.margin!==margin){ o.margin=margin; changed=true; }
  }
  return changed;
}
