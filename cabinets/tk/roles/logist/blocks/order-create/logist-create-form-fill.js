/* Форма заявки: сброс и заполнение из заявки — перенесено из admin.js без изменений, фаза 7.4. */
function resetCreateFormFields(){
  if($('create-exec-mode')){
    const co=currentOwnCompany();
    const hasPark=typeof companyHasOwnPark==='function' && companyHasOwnPark(co);
    const dispatcher=typeof isDispatcherCompany==='function' && isDispatcherCompany(co);
    const onExchangeNav=(state.adminFilter||'')==='exchange';
    if(onExchangeNav&&dispatcher) $('create-exec-mode').value='exchange';
    else $('create-exec-mode').value=hasPark?'own':(dispatcher?'exchange':'carrier');
  }
  ['create-customer','create-contact-name','create-contact-phone','create-load','create-unload',
    'create-loading-contact-name','create-loading-contact-phone','create-unloading-contact-name','create-unloading-contact-phone',
    'create-req-pay','create-req-l','create-req-w','create-req-h','create-customer-inn','create-cargo-desc',
    'create-trip-price','create-trip-km-limit','create-trip-load-min','create-trip-unload-min',
    'create-price-client','create-price-carrier','create-vehicle-date','create-vehicle-time'].forEach(id=>{
    const el=$(id);
    if(el) el.value='';
  });
  ['create-load','create-unload'].forEach(id=>{
    const el=$(id);
    if(el){ delete el.dataset.lat; delete el.dataset.lon; }
  });
  const cargoKindEl=$('create-cargo-kind'); if(cargoKindEl) cargoKindEl.value='';
  if($('create-customer-inn-status')) $('create-customer-inn-status').textContent='';
  if($('create-copy-hint')) $('create-copy-hint').textContent='Выберите заказ — подставим заказчика, маршрут, груз и цены. Дату подачи и водителя укажите заново.';
  if($('create-route-template-hint')) $('create-route-template-hint').textContent='';
  const routeTpl=$('create-route-template'); if(routeTpl) routeTpl.value='';
  if($('create-error')) $('create-error').textContent='';
  if(typeof resetCreatePriceState==='function') resetCreatePriceState();
  if(typeof fillCreateCargoKindSelect==='function') fillCreateCargoKindSelect();
  if($('create-pricing-mode')) $('create-pricing-mode').value='shift';
  if($('create-shift-code')) $('create-shift-code').value='7+1';
  if(typeof wireCreateOrderPricingUi==='function') wireCreateOrderPricingUi();
  createDay=1;
  highlightDay();
}
function fillCreateFormFromOrder(o){
  if(!o) return;
  const rep=typeof orderRepeatSourceFields==='function'?orderRepeatSourceFields(o):null;
  /* Евгений 23.11: номер за день не выбирают и не копируют — у нового заказа 1-й день (createDay=1 выше). */
  highlightDay();
  const ownEl=$('create-own-company');
  if(ownEl && o.ownCompanyId) ownEl.value=o.ownCompanyId;
  fillCreateFleetSelects();
  const set=(id,v)=>{ const el=$(id); if(el) el.value=v!=null&&v!==''?String(v):''; };
  set('create-customer', o.customer||'');
  set('create-customer-inn', o.customerInn||'');
  if(rep){
    set('create-contact-name', rep.contactName);
    set('create-contact-phone', rep.contactPhone);
    set('create-load', rep.loadingAddress);
    set('create-unload', rep.unloadingAddress);
    set('create-loading-contact-name', rep.loadingContactName);
    set('create-loading-contact-phone', rep.loadingContactPhone);
    set('create-unloading-contact-name', rep.unloadingContactName);
    set('create-unloading-contact-phone', rep.unloadingContactPhone);
    set('create-cargo-desc', rep.cargoDescription);
    if($('create-cargo-kind')) $('create-cargo-kind').value=rep.cargoKind||'';
    set('create-req-pay', rep.reqPayloadTons);
    set('create-req-l', rep.reqLengthM);
    set('create-req-w', rep.reqWidthM);
    set('create-req-h', rep.reqHeightM);
  }else{
    set('create-contact-name', o.contactName||'');
    set('create-contact-phone', o.contactPhone||'');
    set('create-load', typeof orderAddressByKind==='function'?orderAddressByKind(o,'loading'):(o.loadingAddress||''));
    set('create-unload', typeof orderAddressByKind==='function'?orderAddressByKind(o,'unloading'):(o.unloadingAddress||''));
    set('create-loading-contact-name', o.loadingContactName||'');
    set('create-loading-contact-phone', o.loadingContactPhone||'');
    set('create-unloading-contact-name', o.unloadingContactName||'');
    set('create-unloading-contact-phone', o.unloadingContactPhone||'');
    set('create-cargo-desc', o.cargoDescription||'');
    if($('create-cargo-kind')) $('create-cargo-kind').value=o.cargoKind||'';
    set('create-req-pay', o.reqPayloadTons??'');
    set('create-req-l', o.reqLengthM??'');
    set('create-req-w', o.reqWidthM??'');
    set('create-req-h', o.reqHeightM??'');
  }
  ['create-load','create-unload'].forEach(id=>{ const el=$(id); if(el){ delete el.dataset.lat; delete el.dataset.lon; } });
  const clientEl=$('create-price-client');
  const carrierEl=$('create-price-carrier');
  const clientAmt=o.priceForClient??o.rateCash??null;
  const carrierAmt=o.priceForCarrier??null;
  if(clientEl && clientAmt!=null && clientAmt>0){ clientEl.value=String(Math.round(clientAmt)); clientEl.dataset.auto='1'; }
  if(carrierEl && carrierAmt!=null && carrierAmt>0){ carrierEl.value=String(Math.round(carrierAmt)); carrierEl.dataset.auto='1'; }
  const FRpm=typeof window!=='undefined'?window.armadaFleetRates:null;
  const pm=FRpm&&FRpm.orderPricingMode?FRpm.orderPricingMode(o):((o.tripPrice>0)?'trip':'shift');
  if($('create-pricing-mode')) $('create-pricing-mode').value=pm;
  set('create-trip-price', o.tripPrice??'');
  set('create-trip-km-limit', o.tripKmLimit??'');
  set('create-trip-load-min', o.tripLoadingMinutesLimit??'');
  set('create-trip-unload-min', o.tripUnloadingMinutesLimit??'');
  if($('create-shift-code')) $('create-shift-code').value=String(o.cityShiftCode||'7+1');
  if(typeof wireCreateOrderPricingUi==='function') wireCreateOrderPricingUi();
  let mode='own';
  if(o.onExchange || o.executorType==='exchange') mode='exchange';
  else if(o.executorType==='carrier' || (o.carrierCompanyId && o.executorType!=='own')) mode='carrier';
  const execEl=$('create-exec-mode');
  if(execEl) execEl.value=mode;
  const carEl=$('create-carrier-company');
  if(carEl && o.carrierCompanyId) carEl.value=o.carrierCompanyId;
  fillExecutorUI();
  fillContactPickers(o.customer||'');
  fillCreateCopySelect(o.id);
  fillCreateRouteTemplateSelect('');
  const hint=$('create-copy-hint');
  if(hint) hint.textContent=`Скопировано с заказа №${o.sequentialNumber||'—'}. Проверьте дату подачи, водителя и цены.`;
  if(typeof scheduleCreateRouteEstimate==='function') scheduleCreateRouteEstimate();
  if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
  updateCreateFreeHint();
}
