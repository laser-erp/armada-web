/* АРМАДА logist / inbox-kanban — цены карточки заказа: режим расчёта, пара цен логиста, наценка, объём груза, высота, блок отмены (wireAdminOrderPricingModeUi … adminOrderCancelInfoHtml). Фаза 7.4j: деление logist-order-detail.js, перенос без изменений. */
function wireAdminOrderPricingModeUi(){
  const sel=$('d-pricing-mode');
  const trip=$('d-pricing-trip-fields');
  const shift=$('d-pricing-shift-fields');
  const hourly=$('d-pricing-hourly-hint');
  const sync=()=>{
    const m=(sel&&sel.value)||'';
    if(trip) trip.style.display=m==='trip'?'':'none';
    if(shift) shift.style.display=m==='shift'?'':'none';
    if(hourly) hourly.style.display=m==='hourly'?'':'none';
  };
  if(sel) sel.onchange=sync;
  sync();
}
function wireCreateOrderPricingUi(){
  const sel=$('create-pricing-mode');
  const trip=$('create-pricing-trip-fields');
  const shift=$('create-pricing-shift-fields');
  const hourly=$('create-pricing-hourly-hint');
  const sync=()=>{
    const m=(sel&&sel.value)||'shift';
    if(trip) trip.style.display=m==='trip'?'':'none';
    if(shift) shift.style.display=m==='shift'?'':'none';
    if(hourly) hourly.style.display=m==='hourly'?'':'none';
    if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
  };
  if(sel&&!sel._pricingWired){
    sel._pricingWired=1;
    sel.onchange=sync;
  }
  sync();
}
/** Задан ли в заказе режим/пакет/рейс явно (а не дефолтом «shift»/«7+1»). */
function adminOrderHasExplicitPricing(o){
  if(!o||typeof o!=='object') return false;
  if(String(o.orderPricingMode||o.pricingMode||'').trim()) return true;
  if(+o.tripPrice>0||+o.fixedTripPrice>0||+o.pricePerTrip>0) return true;
  return !!String(o.cityShiftCode||o.carrierShiftCode||o.shiftPackageCode||o.shiftOptionCode||'').trim();
}
function adminOrderLogistPricePair(o){
  const role=typeof currentAdminPricingRole==='function'?currentAdminPricingRole():'agent';
  const co=findCompanyById(o&&o.ownCompanyId)||(typeof currentOwnCompany==='function'?currentOwnCompany():null);
  const FR=typeof window!=='undefined'?window.armadaFleetRates:null;
  let carrier=null;
  let hint='';
  const rawMode=String(o&&(o.orderPricingMode||o.pricingMode)||'').trim().toLowerCase();
  const shiftCode=String(o&&(o.cityShiftCode||o.carrierShiftCode||o.shiftPackageCode||o.shiftOptionCode)||'').trim();
  const tripPrice=+(o&&(o.tripPrice??o.fixedTripPrice??o.pricePerTrip));
  const inferredMode=rawMode==='trip'||rawMode==='hourly'||rawMode==='shift'?rawMode:(tripPrice>0?'trip':(shiftCode?'shift':''));
  if(!adminOrderHasExplicitPricing(o))
    return {carrier:0, client:0, margin:0, hint:'Вид оплаты не задан'};
  if(inferredMode==='shift'&&!shiftCode)
    return {carrier:0, client:0, margin:0, hint:'Пакет смены не задан'};
  const mode=FR&&FR.orderPricingMode?FR.orderPricingMode(o):((o.tripPrice>0)?'trip':'shift');
  if(mode==='trip'&&FR&&typeof FR.orderTripPrice==='function'&&FR.orderTripPrice(o)>0){
    carrier=FR.orderTripPrice(o);
    hint='Рейс: фикс в заявке';
  }else if(FR&&typeof FR.carrierBaseForOrder==='function'){
    carrier=FR.carrierBaseForOrder(o, co);
    if(carrier>0){
      if(mode==='hourly'&&FR.hourlyMinimumConfiguredForOrder&&!FR.hourlyMinimumConfiguredForOrder(o,co)){
        hint='Почасовая: минималка не задана в тарифе (отметьте пакет «Мин.»)';
      }else{
        hint=mode==='hourly'?'Почасовая по тарифу (с минималкой пакета)':mode==='shift'?'Смена: пакет × ставка':'Тариф компании (ratesByType) · тип ТС';
      }
    }
  }
  if(!(carrier>0)&&typeof suggestCustomerOrderPrice==='function'){
    const quote=suggestCustomerOrderPrice(o);
    if(quote){
      carrier=typeof customerCarrierBaseCash==='function'?customerCarrierBaseCash(quote):null;
      if(!(carrier>0)&&quote.minimumCash>0) carrier=Math.round(quote.minimumCash/ADMIN_LOGIST_CLIENT_MARKUP);
      hint=quote.summary||hint;
    }
  }
  if(!(carrier>0)) return null;
  const client=typeof clientPriceFromCarrier==='function'
    ? clientPriceFromCarrier(carrier, role)
    : Math.round(carrier*(role==='dispatcher'?1:ADMIN_LOGIST_CLIENT_MARKUP));
  return {
    carrier:Math.round(carrier),
    client:Math.round(client),
    margin:Math.round((client-carrier)*100)/100,
    hint
  };
}
function adminOrderMarginDisplay(o, clientVal, carrierVal){
  const price=numOrNull(clientVal)!=null?numOrNull(clientVal):numOrNull(o&&o.price);
  const carr=numOrNull(carrierVal)!=null?numOrNull(carrierVal):numOrNull(o&&o.carrierPrice);
  if(price!=null&&carr!=null) return Math.round((price-carr)*100)/100;
  return o&&o.margin!=null?o.margin:null;
}
function adminRecalcCargoVolumeFromDims(){
  const l=numOrNull(($('d-req-l')||{}).value);
  const w=numOrNull(($('d-req-w')||{}).value);
  const h=numOrNull(($('d-req-h')||{}).value);
  const volEl=$('d-cargo-volume');
  if(!volEl||!(l>0&&w>0&&h>0)) return;
  volEl.value=String(Math.round(l*w*h*10)/10);
}
function adminOrderRoadHeightWarnHtml(o){
  if(typeof armadaCargoRoadHeightViolation!=='function'||typeof armadaHeightRoadWarningText!=='function') return '';
  const ids=Array.isArray(o&&o.vehicleTypeIds)?o.vehicleTypeIds:[];
  const vtid=ids[0]||'';
  let cargoH=0;
  if(o&&o.source==='armada_sx'&&o.reqHeightM>0) cargoH=+o.reqHeightM;
  else if(Array.isArray(o&&o.cargoItems)&&o.cargoItems.length){
    o.cargoItems.forEach(it=>{
      const h=+(it&&(it.reqHeightM||it.heightM)||0);
      if(h>cargoH) cargoH=h;
    });
  }
  if(!(cargoH>0)&&o&&o.reqHeightM>0) cargoH=+o.reqHeightM;
  const v=armadaCargoRoadHeightViolation(vtid, cargoH);
  if(!v) return '';
  const parts=armadaHeightRoadWarningText(v).split('\n\n');
  return `<section class="form-section admin-order-law-warn" role="alert">
    <p class="form-section-hint" style="color:var(--warn,#b45309)"><strong>${esc(parts[0]||'')}</strong></p>
    ${parts[1]?`<p class="form-section-hint">${esc(parts[1])}</p>`:''}
  </section>`;
}
function adminOrderCancelInfoHtml(o){
  if(typeof formatOrderCancelAdminLine!=='function') return '';
  const line=formatOrderCancelAdminLine(o);
  if(!line) return '';
  return `<section class="form-section admin-order-cancel-info" role="status">
    <p class="form-section-hint admin-order-cancel-info-line">${esc(line)}</p>
  </section>`;
}
/** Деньги в подсказках — с разрядами (как в «Итогах»). */
function adminOrderMoneyText(v){ return Number(v||0).toLocaleString('ru-RU'); }
/** Сумма, уже зачтённая с аванса по заказу (руб.), из кэша /payments/advances. */
function adminOrderAdvancePaidRub(o){
  return typeof orderAdvancePaidKop==='function'?Math.max(0,Math.round(orderAdvancePaidKop(o)||0))/100:0;
}
function adminOrderDueSummaryText(base,amount,advance){
  return (advance>0?`Оплачено авансом: ${adminOrderMoneyText(advance)} ₽ · `:'')+
    `К оплате: ${adminOrderMoneyText(Math.max(0,Math.round(base-amount-advance)))} ₽`;
}
/** «Скидка 10% = 1 500 ₽ · Оплачено авансом: 10 000 ₽ · К оплате: 0 ₽» по данным заказа. */
function adminOrderDiscountSummaryText(o){
  const base=+((o&&(o.priceForClient!=null?o.priceForClient:o.price))||0);
  if(!(base>0)) return '';
  const amount=typeof orderClientDiscountAmount==='function'?orderClientDiscountAmount(o):0;
  const kind=typeof orderClientDiscountKind==='function'?orderClientDiscountKind(o):'rub';
  const pct=Math.max(0,Math.min(100,+((o&&o.discountPercent)||0)));
  const advance=adminOrderAdvancePaidRub(o);
  return (amount>0?`Скидка ${kind==='pct'?fmt(pct)+'% = ':''}${adminOrderMoneyText(amount)} ₽ · `:'')+
    adminOrderDueSummaryText(base,amount,advance);
}
/** Расчёт по тарифу показываем только когда есть правило тарифа, режим оплаты или заданные ₽/час, ₽/км. */
function adminOrderTariffCalcReady(o){
  if(!o||typeof o!=='object') return false;
  if(typeof findTariffRuleForOrder==='function'){
    const fin=typeof financeForOrder==='function'?financeForOrder(o):null;
    const pick=findTariffRuleForOrder(o, fin||{});
    if(pick&&!pick.missingRate) return true;
  }
  if(typeof adminOrderHasExplicitPricing==='function'&&adminOrderHasExplicitPricing(o)) return true;
  return !!(+o.ratePerKmCash>0||+o.ratePerHourWork>0);
}
/** Живая строка скидки: переключатель ₽/% и «К оплате». */
function wireAdminOrderDiscountUi(o){
  const kindSel=$('d-discount-kind');
  const amountEl=$('d-discount-amount');
  const pctEl=$('d-discount-percent');
  const priceEl=$('d-price-client');
  const summary=$('d-discount-summary');
  if(!kindSel&&!pctEl) return;
  const sync=()=>{
    const kind=(kindSel&&kindSel.value)==='pct'?'pct':'rub';
    if(amountEl) amountEl.hidden=kind==='pct';
    if(pctEl) pctEl.hidden=kind!=='pct';
    const base=numOrNull(priceEl&&priceEl.value)||0;
    const pct=Math.max(0,Math.min(100,numOrNull(pctEl&&pctEl.value)||0));
    const amount=kind==='pct'?Math.round(base*pct/100):Math.max(0,numOrNull(amountEl&&amountEl.value)||0);
    if(!summary) return;
    if(!(base>0)){ summary.textContent=''; return; }
    const advance=adminOrderAdvancePaidRub(o);
    summary.textContent=(amount>0?`Скидка ${kind==='pct'?fmt(pct)+'% = ':''}${adminOrderMoneyText(amount)} ₽ · `:'')+
      adminOrderDueSummaryText(base,amount,advance);
  };
  [kindSel,pctEl,amountEl,priceEl].forEach(el=>{ if(!el) return; el.addEventListener('input',sync); el.addEventListener('change',sync); });
  sync();
}
