/* Общий код приложения (app.js): createOrderCostPreview, suggestDispatcherOrderPrice, createCarrierForPrice … — перенесено из app.js без изменений, фаза 7.4. */
function createOrderCostPreview(draft){
  if(!draft||!draft.ownCompanyId) return null;
  const km=+(draft.routeKm||draft.estimateKm||0);
  const plate=draft.vehiclePlate||'—';
  const fin=financeForCompanyId(draft.ownCompanyId);
  const cons=vehicle(plate, draft.ownCompanyId).consumptionPer100Km;
  const fuelPrice=(typeof resolveFuelPriceWithoutRefuel==='function'?resolveFuelPriceWithoutRefuel(plate,null):null)||55;
  const fuelLiters=km>0?round2(km*cons/100):null;
  const fuelCost=fuelLiters!=null&&fuelPrice!=null?round2(fuelLiters*fuelPrice):0;
  const percent=draft.driverPercent??30;
  const fixed=round2(fuelCost);
  const markup=fin.markupPercent??15;
  const be=breakEvenRate(fixed, percent);
  const rec=recommendedRate(fixed, percent, markup);
  const pseudo={
    ownCompanyId:draft.ownCompanyId,
    vehiclePlate:plate,
    driverName:draft.driverName||'Водитель',
    driverPercent:percent,
    estimateKm:km||null,
    loadedKm:km>0?km:null,
    emptyKmBefore:0,
    rateCash:rec||be||0,
    fuelPricePerLiter:fuelPrice,
    vehicleRent:0,
    salaryBonus:0
  };
  const m=metrics(pseudo);
  return {
    km, cons, fuelPrice, fuelLiters, fuelCost, fixed,
    breakEven:be, recommended:rec, markupPercent:markup, percent,
    driverPay:m.driverPay, cushion:m.cushion, totalCost:m.totalCost
  };
}
function suggestDispatcherOrderPrice(draft){
  if(!draft||!draft.ownCompanyId) return null;
  const tariff=suggestCustomerOrderPrice(draft);
  const costs=createOrderCostPreview(draft);
  const tariffMin=tariff&&tariff.minimumCash>0?tariff.minimumCash:0;
  const costRec=costs&&costs.recommended>0?costs.recommended:0;
  const totalCash=Math.max(tariffMin, costRec);
  if(!(totalCash>0)) return null;
  const t=fillRatesFrom('cash', totalCash);
  const feePct=draft.fulfillment!=='direct'?(tariff&&tariff.logistFeePercent)||+(financeForCompanyId(draft.ownCompanyId).logistFeePercent||0):0;
  const parts=[];
  if(tariff&&tariff.summary) parts.push(tariff.summary);
  if(costs&&costs.recommended>0){
    parts.push(`затраты: ГСМ ${fmt(costs.fuelCost)} ₽ + ЗП/подушка → рекомендация ${fmt(costs.recommended)} ₽ (+${Math.round(costs.markupPercent)}%)`);
  }
  return {
    minimumCash:totalCash,
    cash:t.cash,
    withoutVat:t.withoutVat,
    withVat:t.withVat,
    summary:parts.filter(Boolean).join(' · '),
    tripMode:draft.tripMode||(tariff&&tariff.tripMode)||null,
    routeKm:draft.routeKm||null,
    logistFeePercent:feePct,
    tariffMin:tariffMin||null,
    costRecommended:costRec||null,
    costs,
    tags:tariff&&tariff.tags||[],
    surchargeLabels:tariff&&tariff.surchargeLabels||[],
    multiplier:tariff&&tariff.multiplier,
    base:tariff&&tariff.base
  };
}
function createCarrierForPrice(draft){
  if(!draft) return null;
  if(draft.execMode==='carrier'&&draft.carrierCompanyId) return findCompanyById(draft.carrierCompanyId);
  return findCompanyById(draft.ownCompanyId);
}
