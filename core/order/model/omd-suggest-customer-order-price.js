/* Функции из core/order/order-model.js (suggestCustomerOrderPrice, createExecMode, createFulfillmentForPrice) — перенесено без изменений, фаза 7.4. Грузится ДО core/order/order-model.js. */

function suggestCustomerOrderPrice(draft){
  if(!draft||!draft.ownCompanyId) return null;
  const fin=financeForCompanyId(draft.ownCompanyId);
  const km=+(draft.routeKm||draft.estimateKm||0);
  const trip=draft.tripMode||inferTripMode(km, fin);
  const tariffPick=typeof findTariffRuleForOrder==='function'?findTariffRuleForOrder(draft, fin):null;
  if(tariffPick&&tariffPick.missingRate){
    const s=normalizeFinance(tariffPick.finance||fin);
    const perKmFallback=(+s.defaultRatePerKmCash)||80;
    const kmRateFallback=(trip==='intercity' && +s.ratePerKmOutsideKad>0)?+s.ratePerKmOutsideKad:perKmFallback;
    if(trip==='intercity' && km>0 && kmRateFallback>0){
      const kmCash=round2(km*kmRateFallback);
      const t=fillRatesFrom('cash', kmCash);
      return {
        minimumCash:kmCash,
        cash:t.cash,
        withoutVat:t.withoutVat,
        withVat:t.withVat,
        summary:`межгород ${km} км × ${fmt(kmRateFallback)} ₽/км`,
        tariffMissing:true,
        tripMode:trip,
        routeKm:km||null
      };
    }
    // 14.12 БАГИ №231: правило без почасовой ставки не должно обнулять ориентир —
    // идём по базовым ставкам ниже (как до выбора кузова), иначе «Ориентир» пропадал.
  }
  const typeFin=typeof financeForOrderType==='function'?financeForOrderType(draft, fin):fin;
  const mult=(tariffPick&&tariffPick.ruleId)?1:quoteBodyCargoMultiplier(draft, fin);
  const perKm=(+typeFin.defaultRatePerKmCash)||80;
  const kmRate=(trip==='intercity' && +typeFin.ratePerKmOutsideKad>0)?+typeFin.ratePerKmOutsideKad:perKm;
  const fr=typeof globalThis!=='undefined'?globalThis.armadaFleetRates:null;
  if(fr&&trip!=='intercity'&&draft.ownCompanyId){
    const co=findCompanyById(draft.ownCompanyId);
    const hasOwnFleetTariff=!!(co&&(
      co.ratesCorrectedByOwner||
      (Array.isArray(co.ratesByType)&&co.ratesByType.some(r=>r&&(r.companyOverride||co.ratesCorrectedByOwner)))
    ));
    const explicitFleetPricing=!!(
      (draft.tripPrice!=null&&+draft.tripPrice>0)||
      String(draft.orderPricingMode||draft.pricingMode||'').trim()||
      String(draft.cityShiftCode||draft.carrierShiftCode||draft.shiftPackageCode||draft.shiftOptionCode||'').trim()
    );
    const mode=fr.orderPricingMode?fr.orderPricingMode(draft):null;
    const fleetDraft=Object.assign({}, draft, {tripMode:'city', routeDistanceKm:km>0?km:null});
    const fleetBase=fr.carrierBaseForOrder&&co&&(hasOwnFleetTariff||explicitFleetPricing)
      ?fr.carrierBaseForOrder(fleetDraft, co):null;
    if(fleetBase>0&&(mode==='trip'||mode==='hourly'||mode==='shift'||draft.tripPrice>0)){
      let pricedBase=fleetBase;
      let displayBase=fleetBase;
      let urgencyMult=1;
      let tags=[];
      let surchargeLabels=[];
      if(fr.calculateOrderPrice&&co){
        const veh=fr.vehicleForOrderPricing?fr.vehicleForOrderPricing(fleetDraft, co.id):null;
        if(veh){
          const fq=fr.calculateOrderPrice(veh, co, fleetDraft, {distanceKm:km>0?km:null, now:quotePricingNow(draft)});
          if(fq&&fq.total>0){
            pricedBase=fq.total;
            urgencyMult=+(fq.multiplier)||1;
            tags=fq.tags||[];
            surchargeLabels=fq.surchargeLabels||[];
            if(fq.base>0) displayBase=fq.base;
          }
        }
      }
      let total=round2(pricedBase*mult);
      const extras=[];
      if(mult>1.001) extras.push(`надбавка кузов/груз/тоннаж ×${mult}`);
      if(surchargeLabels.length) extras.push(surchargeLabels.join(', '));
      const feePct=draft.fulfillment==='direct'?0:(+fin.logistFeePercent||0);
      if(feePct>0){
        total=round2(total*(1+feePct/100));
        extras.push(`ставка логиста ${feePct}%`);
      }
      const modeLabel=mode==='trip'?'рейс':mode==='hourly'?'почасовая':'смена';
      const t=fillRatesFrom('cash', total);
      return {
        minimumCash:total,
        cash:t.cash,
        withoutVat:t.withoutVat,
        withVat:t.withVat,
        summary:`[${modeLabel}] ${fmt(displayBase)} ₽`+(extras.length?' · '+extras.join(', '):''),
        recommendedCash:total,
        tripMode:trip,
        routeKm:km||null,
        multiplier:mult*urgencyMult,
        base:displayBase,
        tags,
        surchargeLabels,
        logistFeePercent:feePct
      };
    }
  }
  let base=null;
  const cityDraft=Object.assign({}, draft, {
    tripMode:trip==='intercity'?'intercity':'city',
    estimateKm:km>0?km:null,
    emptyKmBefore:draft.emptyKmBefore||0,
    estimateWorkHours:draft.estimateWorkHours||typeFin.minWorkHours||4
  });
  base=calculateClientTariff(cityDraft, typeFin);
  if(!base && trip==='intercity' && km>0 && kmRate>0){
    const kmCash=round2(km*kmRate);
    base={totalCash:kmCash, summary:`межгород ${km} км × ${fmt(kmRate)} ₽/км`};
  }
  if(!base||!(base.totalCash>0)) return null;
  let total=round2(base.totalCash*mult);
  const extras=[];
  if(mult>1.001) extras.push(`надбавка кузов/груз/тоннаж ×${mult}`);
  const feePct=draft.fulfillment==='direct'?0:(+fin.logistFeePercent||0);
  if(feePct>0){
    total=round2(total*(1+feePct/100));
    extras.push(`ставка логиста ${feePct}%`);
  }
  let legacyTags=[];
  let legacySurchargeLabels=[];
  let legacyUrgencyMult=1;
  let legacyDisplayBase=null;
  const legacyFq=fleetOrderQuoteMeta(fr, findCompanyById(draft.ownCompanyId), draft, km);
  if(legacyFq&&legacyFq.total>0){
    legacyUrgencyMult=+(legacyFq.multiplier)||1;
    legacyTags=legacyFq.tags||[];
    legacySurchargeLabels=legacyFq.surchargeLabels||[];
    if(legacyFq.base>0) legacyDisplayBase=legacyFq.base;
  }
  if(fr&&(!legacyTags.length)&&draft&&(draft.pricingUrgency||draft.vehicleAt)){
    const coLegacy=findCompanyById(draft.ownCompanyId);
    legacyTags=fr.urgencyTagsForOrder(draft, coLegacy, quotePricingNow(draft))||[];
    if(fr.surchargeLabelsFromTags) legacySurchargeLabels=fr.surchargeLabelsFromTags(legacyTags);
    else if(legacyTags.length) legacySurchargeLabels=legacyTags.map(t=>String(t));
  }
  const t=fillRatesFrom('cash', total);
  return {
    minimumCash:total,
    cash:t.cash,
    withoutVat:t.withoutVat,
    withVat:t.withVat,
    summary:[base.summary, extras.join(', ')].filter(Boolean).join(' · '),
    recommendedCash:total,
    tripMode:trip,
    routeKm:km||null,
    multiplier:mult*legacyUrgencyMult,
    base:legacyDisplayBase,
    tags:legacyTags,
    surchargeLabels:legacySurchargeLabels,
    logistFeePercent:feePct
  };
}

function createExecMode(){
  return ($('create-exec-mode')||{}).value||'own';
}

function createFulfillmentForPrice(){
  return createExecMode()==='exchange'?'logist':'direct';
}
