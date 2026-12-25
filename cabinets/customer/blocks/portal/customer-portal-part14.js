/* АРМАДА customer-portal — блок 14 */
async function submitCustomerOrderAfterGuard(co, carrier, spaceId, load, unload, contactName, contactPhone, loadingContactName, loadingContactPhone, unloadingContactName, unloadingContactPhone, shipper, cargoText, payloadTons, vehicleAt, draft, offered, min, err, pricePending, bookedPlate, quote){
  const customerCo=co||resolveCustomerPortalCompany();
  if(!customerCo||!customerCo.id){
    showCustomerSubmitError('Не найдена компания заказчика. Выйдите и войдите в портал снова.');
    return;
  }
  // 16.12: грузополучатель и реквизиты ГО/ГП для ЭЗЗ/ЭТрН (+ даты сверки с ФНС)
  const consignee=(typeof readCustomerConsigneeFields==='function')?readCustomerConsigneeFields():{
    consigneeSameAsCustomer:false, consigneeName:'', consigneeInn:'', consigneeKpp:'', consigneeOgrn:'',
    consigneeAddress:'', consigneePhone:'', consigneeContactName:'', consigneeVerifiedAt:'',
    consigneeVerifyStatus:'', consigneeVerifySource:'', consigneeCompanyId:'', consigneeDirector:''
  };
  let carrierResolved=carrier;
  if(!carrierResolved||!carrierResolved.id){
    carrierResolved=resolveCustomerPortalCarrier();
  }
  if(!carrierResolved||!carrierResolved.id){
    showCustomerSubmitError('Перевозчик для портала не найден — обновите страницу или обратитесь к диспетчеру.');
    return;
  }
  const portalSpaceId=typeof carrierSpaceIdForPortalOrder==='function'
    ?carrierSpaceIdForPortalOrder(carrierResolved, customerCo)
    :spaceId;
  const spaceAdm=typeof ownerAdminForSpaceId==='function'?ownerAdminForSpaceId(portalSpaceId)
    :typeof ownerAdminRecordForSpace==='function'?ownerAdminRecordForSpace(portalSpaceId)
    :(state.admins||[]).find(a=>a.spaceId===portalSpaceId&&!a.isSuper)
    ||(state.admins||[]).find(a=>a.spaceId===portalSpaceId);
  const now=new Date().toISOString();
  const loadingNote=(($('cust-load-note')||{}).value||'').trim();
  const unloadingNote=(($('cust-unload-note')||{}).value||'').trim();
  const order={
    id:uuid(), dayNumber:1,
    createdAt:now, placedAt:now, source:'customer_portal', customerSubmitted:true,
    ownerAdminId:spaceAdm&&spaceAdm.id||null,
    ownerAdminName:spaceAdm&&spaceAdm.name||'',
    spaceId:portalSpaceId,
    customer:customerCo.name, customerId:customerCo.id, customerInn:customerCo.inn||'',
    ownCompanyId:carrierResolved.id, ownCompanyName:carrierResolved.name,
    contactName:contactName||contactPhone||'',
    contactPhone:contactPhone||customerCo.portalPhone||'',
    loadingContactName, loadingContactPhone,
    unloadingContactName, unloadingContactPhone,
    shipperSameAsCustomer:shipper.shipperSameAsCustomer!==false,
    shipperName:shipper.shipperName||'',
    shipperInn:shipper.shipperInn||'',
    shipperPhone:shipper.shipperPhone||'',
    shipperKpp:shipper.shipperKpp||'',
    shipperOgrn:shipper.shipperOgrn||'',
    shipperAddress:shipper.shipperAddress||'',
    shipperDirector:shipper.shipperDirector||'',
    shipperVerifiedAt:shipper.shipperVerifiedAt||'',
    shipperVerifyStatus:shipper.shipperVerifyStatus||'',
    shipperVerifySource:shipper.shipperVerifySource||'',
    shipperCompanyId:shipper.shipperCompanyId||'',
    consigneeSameAsCustomer:consignee.consigneeSameAsCustomer===true,
    consigneeName:consignee.consigneeName||'',
    consigneeInn:consignee.consigneeInn||'',
    consigneeKpp:consignee.consigneeKpp||'',
    consigneeOgrn:consignee.consigneeOgrn||'',
    consigneeAddress:consignee.consigneeAddress||'',
    consigneePhone:consignee.consigneePhone||'',
    consigneeContactName:consignee.consigneeContactName||'',
    consigneeDirector:consignee.consigneeDirector||'',
    consigneeVerifiedAt:consignee.consigneeVerifiedAt||'',
    consigneeVerifyStatus:consignee.consigneeVerifyStatus||'',
    consigneeVerifySource:consignee.consigneeVerifySource||'',
    consigneeCompanyId:consignee.consigneeCompanyId||'',
    transportDocMode:'etrn',
    cargoDescription:cargoText||'',
    cargoPlaces:draft.cargoPlaces||null,
    cargoVolumeM3:draft.cargoVolumeM3||null,
    cargoVolumeFromBody:!!(($('cust-cargo-volume')||{}).dataset.manual!=='1' && draft.cargoVolumeM3>0),
    cargoWeightKg:customerCargoWeightKg(),
    cargoItems:Array.isArray(customerChat.data&&customerChat.data.cargoItems)?customerChat.data.cargoItems.map(it=>({...it})):[],
    cargoPackaging:draft.cargoPackaging||null,
    cargoFragile:!!draft.cargoFragile,
    cargoTempFromC:draft.cargoTempFromC,
    cargoTempToC:draft.cargoTempToC,
    loadingAddressNote:loadingNote||'',
    unloadingAddressNote:unloadingNote||'',
    loadingAddress:load, unloadingAddress:unload,
    routePoints:typeof defaultRoutePoints==='function'?defaultRoutePoints(load, unload, {
      loadingContactName, loadingContactPhone,
      unloadingContactName, unloadingContactPhone
    }):defaultRoutePoints(load, unload),
    vehicleAt,
    vehiclePlate:'—', driverName:'Диспетчер', driverPercent:0,
    executorType:'logist', onExchange:false,
    fulfillment:draft.fulfillment||'logist',
    bookedPlate:bookedPlate||null,
    bookStatus:bookedPlate?'requested':null,
    bookConfirmedAt:null,
    exchangeListedAt:null, wasOnExchange:false,
    partnerSpaceId:null,
    reqPayloadTons:payloadTons,
    reqBodyType:draft.reqBodyType||null,
    vehicleTypeIds:draft.vehicleTypeIds||[],
    loadingMethods:draft.loadingMethods||[],
    unloadingMethods:draft.unloadingMethods||[],
    loadMatchAll:!!draft.loadMatchAll,
    unloadMatchAll:!!draft.unloadMatchAll,
    cargoKind:draft.cargoKind||null,
    tripMode:draft.tripMode||null,
    routeKm:draft.routeKm||null,
    whenNeeded:draft.whenNeeded||null,
    pricingUrgency:draft.pricingUrgency||'standard',
    reqLengthM:numOrNull((($('cust-req-l')||{}).value)),
    reqWidthM:numOrNull((($('cust-req-w')||{}).value)),
    reqHeightM:numOrNull((($('cust-req-h')||{}).value)),
    cargoHeightOversizeLegal:!!customerOrderHeightOversizeHint(),
    estimateKm:draft.routeKm||draft.estimateKm||null,
    estimateWorkHours:draft.estimateWorkHours,
    emptyKmBefore:0,
    pricePending:!!pricePending || offered==null,
    priceForClient:offered||null,
    customerPriceOffer:(draft.priceOffer!=null&&offered>0)?Math.round(offered):null, // цену назвал заказчик — при назначении не перезаписываем
    orderPricingMode:draft.orderPricingMode||'shift',
    cityShiftCode:draft.cityShiftCode||'7+1',
    tripPrice:draft.tripPrice>0?Math.round(draft.tripPrice):null,
    tripKmLimit:draft.tripKmLimit>0?draft.tripKmLimit:null,
    tripLoadingMinutesLimit:draft.tripLoadingMinutesLimit>0?draft.tripLoadingMinutesLimit:null,
    tripUnloadingMinutesLimit:draft.tripUnloadingMinutesLimit>0?draft.tripUnloadingMinutesLimit:null,
    priceQuoteSummary:quote&&quote.summary||null,
    priceTariffCarrierId:carrierResolved&&carrierResolved.id||null,
    priceTariffCarrierName:carrierResolved&&carrierResolved.name||null,
    rateCash:offered||null,
    paymentForm:typeof orderDefaultPaymentForm==='function'?orderDefaultPaymentForm(customerCo,carrierResolved):(typeof customerCarrierPaymentForm==='function'?customerCarrierPaymentForm(carrierResolved):'withoutVat'),
    transportApp:null
  };
  if(offered){
    const payForm=typeof orderDefaultPaymentForm==='function'?orderDefaultPaymentForm(customerCo,carrierResolved):(typeof customerCarrierPaymentForm==='function'?customerCarrierPaymentForm(carrierResolved):'withoutVat');
    const t=fillRatesFrom(payForm, offered);
    order.paymentForm=payForm;
    order.rateWithoutVat=t.withoutVat;
    order.rateWithVat=t.withVat;
    order.rateCash=t.cash;
    order.freight=payForm==='withVat'?t.withVat:(payForm==='withoutVat'?t.withoutVat:t.cash);
    const feePct=quote&&quote.logistFeePercent>0?+quote.logistFeePercent:0;
    if(draft.fulfillment!=='direct' && feePct>0){
      order.priceForCarrier=Math.round(offered/(1+feePct/100));
    }
  }
  ensureRoutePoints(order);
  applyOrderSchedule(order);
  if(typeof ensureOrderDocs==='function') ensureOrderDocs(order);
  if(typeof ensureCustomerFrameworkContract==='function') ensureCustomerFrameworkContract(customerCo, carrierResolved);
  const pushFn=typeof portalPostCustomerOrder==='function'?portalPostCustomerOrder:null;
  let pushResult={ ok:false, err:'no_api' };
  if(pushFn){
    try{
      pushResult=await pushFn(order)||{ ok:false };
    }catch(e){
      pushResult={ ok:false, message:e&&e.message?String(e.message):'send_failed' };
    }
  }
  if(!pushResult.ok){
    const errTxt=String(pushResult.message||pushResult.err||'');
    // БАГИ №157: код billing_guard важнее текста сервера («Подписка приостановлена») — заказчику подписку перевозчика не показываем
    const errCode=String(pushResult.err||pushResult.error||'');
    let msg='Не удалось отправить заявку. Проверьте интернет и нажмите «Повторить».';
    if(pushResult.offline) msg='Нет связи с сервером. Заявка не отправлена — черновик сохранён, нажмите «Повторить».';
    else if(/not_customer_role/i.test(errTxt)) msg='Нет доступа заказчика на сервере. Выйдите и войдите в портал снова.';
    else if(/billing_guard|suspended/i.test(errCode)||/billing_guard|suspended/i.test(errTxt)) msg=typeof customerPortalCarrierBillingGuardMessage==='function'?customerPortalCarrierBillingGuardMessage(pushResult):CUSTOMER_PORTAL_CARRIER_UNAVAILABLE_MSG;
    else if(errTxt&&errTxt!=='no_api') msg=errTxt;
    showCustomerSubmitError(msg, { retry:true });
    return;
  }
  const saved=pushResult.order||order;
  if(pushResult.orderNumber!=null) saved.sequentialNumber=pushResult.orderNumber;
  await upsertOrder(saved);
  bumpDataEpoch('customer-portal-order');
  // 16.12: ГО/ГП — в справочник заказчика (список на его компании; не блокирует отправку)
  if(typeof customerPartiesSaveAfterSubmit==='function'){
    try{ await customerPartiesSaveAfterSubmit(); }catch(_){}
  }
  if(err) showCustomerSubmitError('');
  const chatErr=$('cust-chat-error'); if(chatErr) chatErr.textContent='';
  const inChat=customerOrderMode()==='chat';
  if(inChat){
    customerChatAfterOrderSubmit(saved, null);
    resetCustomerOrderFormFields();
  }else{
    customerFormAfterOrderSubmit(saved, null);
    resetCustomerOrderFormFields();
  }
  if(typeof customerPrefillRouteFromLastOrder==='function') customerPrefillRouteFromLastOrder({reset:true, ignoreDraft:true});  // 16.12: следующая заявка — с адресами/контактами прошлой
  renderCustomerPortal();
}

/* customer-order-chat: чат/черновик/режим → cabinets/customer/blocks/orders-chat/customer-order-chat.js */

function wireCustomerAddressFields(){
  const bumpRoute=()=>{
    if(typeof customerRouteBump==='function') customerRouteBump();
  };
  const attach=(id)=>{
    const el=$(id);
    if(!el || el.dataset.addrHooked) return;
    el.dataset.addrHooked='1';
    if(typeof wireAddressAutocomplete==='function'){
      wireAddressAutocomplete(el, { onSelect:bumpRoute, onBlur:bumpRoute });
    }
  };
  attach('cust-load');
  attach('cust-unload');
}
function wireCustomerPricingModeUi(){
  const sel=$('cust-pricing-mode');
  const trip=$('cust-pricing-trip-fields');
  const shift=$('cust-pricing-shift-fields');
  const hourly=$('cust-pricing-hourly-hint');
  const sync=()=>{
    const m=(sel&&sel.value)||'shift';
    if(trip) trip.style.display=m==='trip'?'':'none';
    if(shift) shift.style.display=m==='shift'?'':'none';
    if(hourly) hourly.style.display=m==='hourly'?'':'none';
    if(typeof updateCustomerPricePreview==='function') updateCustomerPricePreview();
  };
  if(sel&&!sel._pricingWired){
    sel._pricingWired=1;
    sel.onchange=sync;
  }
  sync();
}
