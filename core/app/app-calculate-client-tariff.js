/* Общий код приложения (app.js): calculateClientTariff, applyClientTariff, applyPerKmCash … — перенесено из app.js без изменений, фаза 7.4. */
function calculateClientTariff(o, fin){
  const storageCash=overnightStorageCash(o);
  const fleetBreak=fleetClientTariffForOrder(o);
  if(fleetBreak){
    const {fq, modeLabel}=fleetBreak;
    const totalCash=round2(fq.total+storageCash);
    const parts=[`[${modeLabel}] ${fmt(fq.base)} ₽`];
    if(fq.surchargeLabels&&fq.surchargeLabels.length) parts.push(fq.surchargeLabels.join(', '));
    if(storageCash>0) parts.push(`хранение ${o.overnightNights}×${fmt(o.overnightStorageRateCash)} = ${fmt(storageCash)} ₽`);
    return {
      totalCash, storageCash, isCity:packageKmOf(o)>0,
      packageKm:packageKmOf(o), excessKm:0, podachaHoursCharged:0, podachaCoveredByHour:true,
      summary:parts.join(' + ')||'—'
    };
  }
  const base=Object.assign({}, DEFAULT_FINANCE, fin||state.finance||{});
  const typeId=typeof tariffTypeIdForOrder==='function'?tariffTypeIdForOrder(o):'';
  const hasType=!!(typeId&&base.byType&&base.byType[typeId]);
  const s=hasType&&typeof financeForOrderType==='function'?financeForOrderType(o, base):base;
  const perKm=hasType?(+s.defaultRatePerKmCash||80):((o.ratePerKmCash>0?+o.ratePerKmCash:+s.defaultRatePerKmCash)||80);
  const perHour=hasType?(+s.defaultRatePerHourWork||0):((o.ratePerHourWork>0?+o.ratePerHourWork:+s.defaultRatePerHourWork)||0);
  if(!(perKm>0||perHour>0||storageCash>0)) return null;
  const emptyBefore=o.emptyKmBefore||0;
  const packageKm=packageKmOf(o);
  const threshold=Math.max(1, s.cityKmThreshold||100);
  const minWork=Math.max(0, s.minWorkHours||0);
  const basePodacha=Math.max(0, s.podachaHours||1);
  const emptyKmLimit=Math.max(0, s.podachaEmptyKmLimit||20);
  const workEntered=o.workHours??o.estimateWorkHours??0;
  const workHoursCharged=perHour>0?Math.max(+workEntered||0, minWork):0;
  const workCash=round2(workHoursCharged*perHour);
  let podachaHoursCharged=0;
  let podachaCoveredByHour=true;
  let podachaExtraReason='';
  if(perHour>0 && basePodacha>0){
    const oneHourCash=round2(basePodacha*perHour);
    const emptyBeforeCost=round2(emptyBefore*perKm);
    const overKm=emptyBefore>emptyKmLimit;
    const overSum=emptyBefore>0 && emptyBeforeCost>oneHourCash;
    if(overKm || overSum){
      podachaHoursCharged=basePodacha*2;
      podachaCoveredByHour=false;
      if(overKm && overSum) podachaExtraReason=`нулевой до ${emptyBefore} км (>${emptyKmLimit} км и >1 ч подачи) → 2 ч`;
      else if(overKm) podachaExtraReason=`нулевой до ${emptyBefore} км > ${emptyKmLimit} км → 2 ч подачи`;
      else podachaExtraReason=`нулевой до ${emptyBefore} км (${fmt(emptyBeforeCost)} ₽) > 1 ч подачи → 2 ч`;
    } else {
      podachaHoursCharged=basePodacha;
      podachaCoveredByHour=true;
    }
  }
  const podachaHourCash=round2(podachaHoursCharged*perHour);
  const excessKm=packageKm>threshold?(packageKm-threshold):0;
  const perKmKad=+s.ratePerKmOutsideKad||0;
  const outsideKad=o.tripMode==='intercity' && perKmKad>0;
  const excessRate=outsideKad?perKmKad:perKm;
  const excessKmCash=round2(excessKm*excessRate);
  const totalCash=round2(workCash+podachaHourCash+excessKmCash+storageCash);
  if(!(totalCash>0)) return null;
  const parts=[];
  if(workCash>0) parts.push(`работа ${workHoursCharged} ч = ${fmt(workCash)} ₽`);
  if(podachaHourCash>0){
    parts.push(`подача ${podachaHoursCharged} ч = ${fmt(podachaHourCash)} ₽`);
    if(emptyBefore>0){
      parts.push(podachaCoveredByHour
        ? `нулевой до ${emptyBefore} км покрыт подачей (≤${emptyKmLimit} км)`
        : podachaExtraReason);
    }
  }
  if(packageKm>0){
    if(excessKmCash>0) parts.push(outsideKad
      ? `за КАД ${excessKm} км × ${fmt(excessRate)} = ${fmt(excessKmCash)} ₽ (парк → доставка → парк ${packageKm} км)`
      : `сверх пакета ${threshold} км: ${excessKm} км × ${fmt(excessRate)} = ${fmt(excessKmCash)} ₽ (парк → доставка → парк ${packageKm} км)`);
    else parts.push(`км в пакете: ${packageKm} ≤ ${threshold} (парк → доставка → парк)`);
  }
  if(storageCash>0) parts.push(`хранение ${o.overnightNights}×${fmt(o.overnightStorageRateCash)} = ${fmt(storageCash)} ₽`);
  const modeLabel=(perHour>0||perKm>0)?'пакет':'хранение';
  return {
    totalCash, storageCash, isCity:packageKm>0 && packageKm<=threshold,
    packageKm, excessKm, podachaHoursCharged, podachaCoveredByHour,
    summary:`[${modeLabel}] ${parts.join(' + ')||'—'}`
  };
}
function applyClientTariff(o){
  // 25.12 (БАГ 250): закрытый заказ без режима оплаты — не пересчитываем ставку по дефолтному тарифу
  // (иначе правка только скидки меняла rateCash: 10000 → 9200); сохраняем ставки как есть.
  if(typeof looksClosedOrder==='function' && looksClosedOrder(o) && !String((o&&(o.orderPricingMode||o.pricingMode))||'').trim()){
    if(!o.paymentForm) o.paymentForm='cash';
    o.freight=selectedRate(o);
    return true;
  }
  if(orderHasExplicitShiftPricing(o)&&orderPricingModeLocal(o)==='shift'){
    const cash=+(o.rateCash??0);
    if(cash>0){
      if(!o.paymentForm) o.paymentForm='cash';
      o.freight=selectedRate(o);
      return true;
    }
  }
  // 25.12: есть цена заказчику и форма оплаты — ставки производные от них, а не от дефолтного тарифа.
  if(+o.priceForClient>0 && o.paymentForm && typeof orderClientRatePair==='function'){
    const t=orderClientRatePair(+o.priceForClient, o.paymentForm);
    if(t){
      if(t.cash!=null) o.rateCash=t.cash;
      if(t.withoutVat!=null) o.rateWithoutVat=t.withoutVat;
      if(t.withVat!=null) o.rateWithVat=t.withVat;
      o.freight=selectedRate(o);
      return true;
    }
  }
  const b=calculateClientTariff(o, financeForOrder(o));
  if(!b) return applyPerKmCash(o);
  const t=fillRatesFrom('cash', b.totalCash);
  o.rateCash=t.cash; o.rateWithoutVat=t.withoutVat; o.rateWithVat=t.withVat;
  if(!o.paymentForm) o.paymentForm='cash';
  o.freight=selectedRate(o);
  return true;
}
function applyPerKmCash(o){
  const per=+o.ratePerKmCash;
  const km=billableKm(o);
  const t=amountsFromPerKmCash(per, km);
  if(!t) return false;
  o.rateCash=t.cash; o.rateWithoutVat=t.withoutVat; o.rateWithVat=t.withVat;
  if(!o.paymentForm) o.paymentForm='cash';
  o.freight=selectedRate(o);
  return true;
}
