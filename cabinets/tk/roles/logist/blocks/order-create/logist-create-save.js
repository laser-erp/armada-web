/* Форма заявки: сохранение (saveDispatcherOrder) — перенесено из admin.js без изменений, фаза 7.4. */
function saveDispatcherOrder(){
  const load=($('create-load').value||'').trim(); const unload=($('create-unload').value||'').trim();
  const customer=($('create-customer').value||'').trim();
  const contactName=($('create-contact-name').value||'').trim();
  const contactPhone=formatPhone(($('create-contact-phone').value||'').trim());
  const loadingContactName=(($('create-loading-contact-name')||{}).value||'').trim();
  const loadingContactPhone=formatPhone((($('create-loading-contact-phone')||{}).value||'').trim());
  const unloadingContactName=(($('create-unloading-contact-name')||{}).value||'').trim();
  const unloadingContactPhone=formatPhone((($('create-unloading-contact-phone')||{}).value||'').trim());
  const mode=($('create-exec-mode').value||'own');
  const vehicleAt=readVehicleAtFromDom('create');
  if(!load||!unload){ $('create-error').textContent='Заполните оба адреса'; return; }
  if(!customer){ $('create-error').textContent='Укажите заказчика'; return; }
  if(!vehicleAt){ $('create-error').textContent='Укажите дату и время подачи ТС'; return; }
  const createFieldErrors=adminCreateOrderFieldErrors();
  if(createFieldErrors.length){ $('create-error').textContent=createFieldErrors.join(' · '); return; }
  const reqsPre=readOrderRequirementsFromCreate();
  let heightOversize=false;
  if(typeof armadaFleetBodyHeight!=='undefined'&&armadaFleetBodyHeight.orderCargoHeightExceedsLegalLimit
    &&armadaFleetBodyHeight.orderCargoHeightExceedsLegalLimit({reqHeightM:reqsPre.reqHeightM})){
    heightOversize=true;
    $('create-error').textContent=armadaFleetBodyHeight.LOGIST_OVERSIZE_HEIGHT_WARN+' — проверьте высоту груза и спецпропуск (ПП № 2200)';
  }
  const ownCo=findCompanyById((($('create-own-company')||{}).value)||'');
  if(!ownCo || !companyHasRole(ownCo,'own')){ $('create-error').textContent='Выберите нашу фирму'; return; }
  if(!adminSuperUiActive()){
    const myCo=currentOwnCompany();
    if(myCo && ownCo.id!==myCo.id){ $('create-error').textContent='Можно создавать заявку только от своей фирмы'; return; }
  }
  let plate=''; let driver=''; let onExchange=false;
  let carrierCompanyId=null, carrierDriverId=null, carrierVehicleId=null, carrierCompanyName='';
  let driverPercentVal=0;
  const carrierCo=findCompanyById((($('create-carrier-company')||{}).value)||'');
  if(carrierCo && companyHasRole(carrierCo,'carrier')){
    carrierCompanyId=carrierCo.id;
    carrierCompanyName=carrierCo.name;
    const drv=(carrierCo.drivers||[]).find(d=>d.id===(($('create-carrier-driver')||{}).value));
    const veh=carrierOrderVehicles(carrierCo).find(v=>v.id===(($('create-carrier-vehicle')||{}).value));
    if(drv) carrierDriverId=drv.id;
    if(veh) carrierVehicleId=veh.id;
  }
  let driverPhoneVal='';
  if(mode==='own'){
    plate=(($('create-plate')||{}).value||'').trim();
    driver=(($('create-driver')||{}).value||'').trim();
    if(!plate){ $('create-error').textContent='Выберите автомобиль из парка фирмы'; return; }
    if(!driver){ $('create-error').textContent='Выберите водителя из парка фирмы'; return; }
    if(!fleetVehiclesForCompany(ownCo.id).some(v=>v.plate===plate)){
      $('create-error').textContent=`Авто ${plate} не относится к «${ownCo.name}»`; return;
    }
    if(!fleetDriversForCompany(ownCo.id).some(d=>samePersonName(d.name,driver))){
      $('create-error').textContent=`Водитель ${driver} не относится к «${ownCo.name}»`; return;
    }
    driverPercentVal=driverPercent(driver, ownCo.id);
    driverPhoneVal=driverPhone(driver, ownCo.id);
  } else if(mode==='carrier'){
    if(!carrierCo){ $('create-error').textContent='Выберите перевозчика'; return; }
    const drv=(carrierCo.drivers||[]).find(d=>d.id===carrierDriverId);
    const veh=carrierOrderVehicles(carrierCo).find(v=>v.id===carrierVehicleId);
    if(!drv){ $('create-error').textContent='Выберите водителя перевозчика'; return; }
    if(!veh){ $('create-error').textContent='Выберите ТС перевозчика'; return; }
    driver=`[Перевозчик] ${drv.name}`;
    plate=veh.plate;
    driverPercentVal=0;
    driverPhoneVal=formatPhone(drv.phone||'');
  } else if(mode==='exchange'){
    onExchange=true;
    driver='Биржа';
    plate='—';
    driverPercentVal=0;
  }
  const reqs=readOrderRequirementsFromCreate();
  const cargo=typeof readCreateCargoFromForm==='function'?readCreateCargoFromForm():{};
  if(mode==='exchange'){
    const wEx=typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.validateOrderCargoWeight
      ?armadaVehiclePodbor.validateOrderCargoWeight({reqPayloadTons:reqs.reqPayloadTons})
      :{ok:!!(reqs.reqPayloadTons>0)};
    if(!wEx.ok){
      $('create-error').textContent='Для биржи укажите вес груза (т) в блоке «Груз и ТС»';
      return;
    }
  }
  if(mode==='exchange'){
    const carrierPriceCreate=numOrNull(($('create-price-carrier')||{}).value);
    if(!(carrierPriceCreate>0)){
      $('create-error').textContent='Укажите цену перевозчику';
      return;
    }
  }
  if(mode==='own'){
    const veh=fleetVehiclesForCompany(ownCo.id).find(v=>v.plate===plate);
    if(veh && !vehicleFitsOrder(veh, reqs)){
      $('create-error').textContent='Выбранное авто меньше требований к ТС'; return;
    }
  }
  const seqNo=nextSequentialNumber();
  if(!currentAdmin){ $('create-error').textContent='Войдите как администратор'; return; }
  const orderSpaceId=ownCo.spaceId || currentAdmin.spaceId || null;
  const createAction=mode==='exchange'?'publish_exchange':'create_order';
  billingGuardWithServer(orderSpaceId, createAction).then(async g=>{
    if(!g.ok){ $('create-error').textContent=g.message; return; }
    await saveDispatcherOrderAfterBillingGuard(seqNo, ownCo, orderSpaceId, mode, load, unload, customer, contactName, contactPhone, loadingContactName, loadingContactPhone, unloadingContactName, unloadingContactPhone, plate, driver, driverPhoneVal, driverPercentVal, carrierCompanyId, carrierDriverId, carrierVehicleId, carrierCompanyName, vehicleAt, reqs, onExchange);
  });
}
async function saveDispatcherOrderAfterBillingGuard(seqNo, ownCo, orderSpaceId, mode, load, unload, customer, contactName, contactPhone, loadingContactName, loadingContactPhone, unloadingContactName, unloadingContactPhone, plate, driver, driverPhoneVal, driverPercentVal, carrierCompanyId, carrierDriverId, carrierVehicleId, carrierCompanyName, vehicleAt, reqs, onExchange){
  const spaceAdm=(state.admins||[]).find(a=>a.spaceId && a.spaceId===orderSpaceId) || currentAdmin;
  const customerInn=String((($('create-customer-inn')||{}).value||'')).replace(/\D/g,'');
  const priceForClient=numOrNull(($('create-price-client')||{}).value);
  const priceForCarrier=numOrNull(($('create-price-carrier')||{}).value);
  const tripPrice=numOrNull(($('create-trip-price')||{}).value);
  const pricingMode=String((($('create-pricing-mode')||{}).value)||'shift');
  const draft=typeof buildCreateDraftFromForm==='function'?buildCreateDraftFromForm():null;
  const quote=typeof suggestDispatcherOrderPrice==='function'&&draft?suggestDispatcherOrderPrice(draft):null;
  const carrier=typeof createCarrierForPrice==='function'&&draft?createCarrierForPrice(draft):ownCo;
  const payForm=(typeof customerDefaultPaymentForm==='function'&&customerDefaultPaymentForm(customer,customerInn))||(typeof customerCarrierPaymentForm==='function'?customerCarrierPaymentForm(carrier):'withoutVat');
  const offered=priceForClient!=null&&priceForClient>0?priceForClient:(quote&&quote.minimumCash>0?Math.round(quote.minimumCash):null);
  const company=upsertCompany({name:customer, inn:customerInn, roles:['customer'], spaceId:orderSpaceId});
  const order={
    id:uuid(), sequentialNumber:seqNo, dayNumber:createDay,
    createdAt:new Date().toISOString(), source:'dispatcher',
    ownerAdminId:spaceAdm.id,
    ownerAdminName:spaceAdm.name,
    spaceId:orderSpaceId,
    vehiclePlate:plate, driverName:driver, driverPhone:driverPhoneVal||'',
    customer,
    customerInn:customerInn||(company&&company.inn)||'',
    customerId:company?company.id:null,
    priceForClient:offered,
    priceForCarrier:priceForCarrier!=null&&priceForCarrier>0?priceForCarrier:null,
    orderPricingMode:pricingMode==='trip'||pricingMode==='hourly'||pricingMode==='shift'?pricingMode:'shift',
    cityShiftCode:String((($('create-shift-code')||{}).value)||'7+1').trim()||'7+1',
    tripPrice:pricingMode==='trip'&&tripPrice!=null&&tripPrice>0?Math.round(tripPrice):null,
    tripKmLimit:pricingMode==='trip'?numOrNull(($('create-trip-km-limit')||{}).value):null,
    tripLoadingMinutesLimit:pricingMode==='trip'?numOrNull(($('create-trip-load-min')||{}).value):null,
    tripUnloadingMinutesLimit:pricingMode==='trip'?numOrNull(($('create-trip-unload-min')||{}).value):null,
    ownCompanyId:ownCo.id,
    ownCompanyName:ownCo.name,
    contactName, contactPhone, contactPersonId:null,
    loadingContactName, loadingContactPhone,
    unloadingContactName, unloadingContactPhone,
    vehicleAt,
    loadingAddress:load, unloadingAddress:unload,
    routePoints:typeof defaultRoutePoints==='function'?defaultRoutePoints(load, unload, {
      loadingContactName, loadingContactPhone,
      unloadingContactName, unloadingContactPhone
    }):defaultRoutePoints(load,unload), startOdometer:null,
    driverPercent:driverPercentVal,
    executorType:mode, onExchange,
    exchangeListedAt:onExchange?new Date().toISOString():null,
    wasOnExchange:onExchange||false,
    carrierCompanyId, carrierDriverId, carrierVehicleId, carrierCompanyName,
    reqPayloadTons:reqs.reqPayloadTons,
    reqLengthM:reqs.reqLengthM,
    reqWidthM:reqs.reqWidthM,
    reqHeightM:reqs.reqHeightM,
    cargoHeightOversizeLegal:!!(typeof armadaFleetBodyHeight!=='undefined'&&armadaFleetBodyHeight.orderCargoHeightExceedsLegalLimit({reqHeightM:reqs.reqHeightM})),
    cargoDescription:(draft&&draft.cargoDescription)||'',
    cargoKind:(draft&&draft.cargoKind)||null,
    tripMode:draft&&draft.tripMode||(quote&&quote.tripMode)||null,
    routeKm:draft&&draft.routeKm||(quote&&quote.routeKm)||null,
    estimateKm:draft&&draft.routeKm||(quote&&quote.routeKm)||null,
    estimateWorkHours:draft&&draft.estimateWorkHours||null,
    paymentForm:payForm,
    transportApp:null,
    partnerSpaceId:null,
    executorAdminId:null
  };
  if(offered){
    const t=fillRatesFrom(payForm, offered);
    order.rateWithoutVat=t.withoutVat;
    order.rateWithVat=t.withVat;
    order.rateCash=t.cash;
    order.freight=payForm==='withVat'?t.withVat:(payForm==='withoutVat'?t.withoutVat:t.cash);
    if(!order.priceForCarrier&&quote&&quote.logistFeePercent>0&&mode==='exchange'){
      order.priceForCarrier=Math.round(offered/(1+quote.logistFeePercent/100));
    }
  }
  if(shouldCheckDriverDocs(driver)&&plate&&plate!=='—'){
    const drvRec=findDriverRecord(driver, ownCo.id);
    if(typeof confirmIfDriverDocsIncomplete==='function'&&!(await confirmIfDriverDocsIncomplete(drvRec, driver))) return;
  }
  stampOrderDriverPhone(order);
  if(typeof syncOrderDriverVehicleDocs==='function') syncOrderDriverVehicleDocs(order);
  if(typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(order);
  ensureRoutePoints(order); if(typeof orderTripNumberOfDay==='function') order.dayNumber=orderTripNumberOfDay(order, state.orders);
  applyOrderSchedule(order);
  upsertOrder(order).then(pushRes=>{
    if(!pushRes||!pushRes.ok){
      const errEl=$('create-error');
      if(errEl){
        errEl.textContent=pushRes&&pushRes.offline
          ?'Нет сети. Заказ не сохранён на сервере.'
          :(pushRes&&pushRes.message)||'Не удалось сохранить заказ на сервере. Попробуйте ещё раз.';
      }
      return;
    }
    show('admin'); renderAdmin();
  });
}
