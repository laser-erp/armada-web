/* Вторая половина core/app/app-calculate-client-tariff.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-calculate-client-tariff.js. */
/**
 * Правило 12.10: тариф перевозчика меняют после завершения открытых заказов;
 * новый тариф — только для заказов, созданных после смены. Уже созданные не пересчитываем.
 * Ручной пересчёт в карточке — applyClientTariff / updatePerKmPreview.
 */
function recalculateOrderTariffsForCompany(companyId){
  void companyId;
  return 0;
}
function recalculateAllOrderTariffs(){
  // совместимость: пересчёт по всем нашим фирмам
  return ownCompaniesList().reduce((n,co)=>n+recalculateOrderTariffsForCompany(co.id), 0);
}
/* wireRateAutoFill → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js (фаза 7.3) */
function draftTariffFromDom(order){
  const num=el=>{ const v=($(el)?.value||'').trim().replace(',','.'); return v===''?null:Number(v); };
  const d=Object.assign({}, order);
  const per=num('d-perkm'); d.ratePerKmCash=(per!=null&&per>0)?per:null;
  const hour=num('d-perhour'); d.ratePerHourWork=(hour!=null&&hour>0)?hour:null;
  const est=(($('d-estimate-km')||{}).value||'').replace(/\D/g,''); d.estimateKm=est?+est:null;
  const eh=num('d-estimate-hours'); d.estimateWorkHours=(eh!=null&&eh>0)?eh:null;
  const wh=num('d-work-hours'); d.workHours=(wh!=null&&wh>0)?wh:null;
  const after=(($('d-empty-after')||{}).value||'').replace(/\D/g,'');
  if(after!=='') d.emptyKmAfter=+after;
  const stor=num('d-overnight-rate'); d.overnightStorageRateCash=(stor!=null&&stor>0)?stor:null;
  const nightsRaw=(($('d-overnight-nights')||{}).value||'').replace(/\D/g,'');
  d.overnightNights=nightsRaw?+nightsRaw:null;
  return d;
}
function updatePerKmPreview(order){
  const box=$('perkm-preview'); if(!box) return;
  const d=draftTariffFromDom(order||{});
  const ready=typeof adminOrderTariffCalcReady!=='function'||adminOrderTariffCalcReady(d);
  if(!ready){ box.hidden=true; box.innerHTML=''; return; }
  box.hidden=false;
  const b=calculateClientTariff(d, financeForOrder(d));
  const total=totalOrderKm(d);
  const pkg=packageKmOf(d);
  const storage=overnightStorageCash(d);
  box.innerHTML=`
    <div class="calc-row"><span>Цепочка км</span><span>${total!=null?`${total} (до ${d.emptyKmBefore||0} + груз ${d.loadedKm||0} + после ${d.emptyKmAfter||0})`:'—'}</span></div>
    <div class="calc-row"><span>Км в пакете</span><span>${pkg} (парк → доставка → парк)</span></div>
    ${b?`
      <div class="hint">${esc(b.summary)}</div>
      ${storage>0?`<div class="calc-row"><span>Хранение (в сумме)</span><span>${fmt(storage)} руб</span></div>
      <div class="hint">ЗП и подушка считаются без хранения</div>`:''}
      <div class="calc-row"><span>Сумма нал (расчёт)</span><span>${fmt(b.totalCash)} руб</span></div>
      <div class="calc-row"><span>Сумма без НДС</span><span>${fmt(fillRatesFrom('cash', b.totalCash).withoutVat)} руб</span></div>
      <div class="calc-row"><span>Сумма с НДС</span><span>${fmt(fillRatesFrom('cash', b.totalCash).withVat)} руб</span></div>
    `:`<div class="hint">Задайте руб/час (пакет) и/или руб/км сверх пакета / хранение — появится сумма</div>`}
  `;
}
/* wirePerKmInputs → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js (фаза 7.3) */
function variableShare(driverPercent){ return driverPercent/100 + 0.05; } /* 16.12: подушка 5% — как в боте (Google «Основная»: (O+P+Q)*1/20) */
function fixedCosts(fuelCost, rent, bonus){ return (fuelCost||0)+(rent||0)+(bonus||0); }
function breakEvenRate(fixed, driverPercent){
  const den=1-variableShare(driverPercent);
  if(den<=0.01) return null;
  return round2(fixed/den);
}
function recommendedRate(fixed, driverPercent, markupPercent){
  const den=1-variableShare(driverPercent)-(markupPercent||0)/100;
  if(den<=0.01) return null;
  return round2(fixed/den);
}
function totalCostAtRate(rate, fuelCost, rent, driverPercent, bonus){
  const pay=rate*driverPercent/100+bonus;
  const cush=rate*0.05;
  return round2((fuelCost||0)+rent+pay+cush);
}
/** Км в metrics(): у закрытого заказа — как dayTotal (все участки), иначе tripKmForFuel. */
function metricsTripKm(o){
  if(o && o.closedAt){
    const t=dayTotal(o);
    if(t!=null) return t>DRIVER_DAY_KM_MAX?null:t;
  }
  const k=tripKmForFuel(o);
  if(k!=null && k>DRIVER_DAY_KM_MAX) return null;
  return k;
}
function metrics(o){
  const cons=vehicle(o.vehiclePlate, o.ownCompanyId).consumptionPer100Km;
  const km=metricsTripKm(o);
  const fuelLitersCalc=km==null?null:round2(km*cons/100);
  const price=o.fuelPricePerLiter;
  const fuelCostCalc=(fuelLitersCalc!=null && price!=null)?round2(fuelLitersCalc*price):(o.fuelTotalCost??null);
  const rate=selectedRate(o);
  // 28.12: база ЗП — та же, что в Бухгалтерии (payrollOrderBase: percentBase, бот → priceForClient).
  const payBase=typeof payrollOrderPayBase==='function'?payrollOrderPayBase(o):payrollRate(o);
  const cushion=payBase==null?null:round2(payBase*0.05); // 16.12: 5% как в боте (было 10%)
  const bonus=o.salaryBonus||0;
  const percent=o.driverPercent??driverPercent(o.driverName||DRIVER, o.ownCompanyId);
  const driverPay=payBase==null?null:round2(payBase*percent/100+bonus);
  const rent=o.vehicleRent||0;
  const fuel=fuelCostCalc||0;
  const fixed=round2(fixedCosts(fuel, rent, bonus));
  const markup=financeForOrder(o).markupPercent??15;
  const be=breakEvenRate(fixed, percent);
  const rec=recommendedRate(fixed, percent, markup);
  const totalCost=payBase==null?null:totalCostAtRate(payBase, fuel, rent, percent, bonus);
  const netProfit=(rate!=null && driverPay!=null && cushion!=null)?round2(rate-driverPay-cushion-fuel-rent):null;
  // 16.12: как в боте — ставка без НДС / ОБЩИЙ пробег за день (T=(O+P+Q)/M), было / loadedKm
  const costPerKmNoVat=(o.rateWithoutVat!=null && km>0)?round2(o.rateWithoutVat/km):null;
  return {km,fuelLitersCalc,fuelCostCalc,rate,cushion,driverPay,costPerKmNoVat,netProfit,cons,percent,fixedCosts:fixed,totalCost,breakEvenRate:be,recommendedRate:rec,markupPercent:markup};
}
