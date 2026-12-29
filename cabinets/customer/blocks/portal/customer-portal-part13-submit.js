/* АРМАДА customer-portal — сбор ошибок формы и отправка заказа (submitCustomerOrder, submitCustomerOrderAsync). Фаза 7.4: деление customer-portal-part13.js, перенос без изменений. */
function collectCustomerPortalFormErrors(){
  const errors=[];
  const add=msg=>{ if(msg&&!errors.includes(msg)) errors.push(msg); };
  if(!currentCustomer) return ['Войдите снова'];
  if(!(($('cust-load')||{}).value||'').trim()) add('Укажите адрес загрузки');
  if(!(($('cust-unload')||{}).value||'').trim()) add('Укажите адрес выгрузки');
  const vehicleAt=readCustomerVehicleAt();
  if(!vehicleAt) add('Укажите дату и время подачи ТС');
  else if(typeof validateVehicleAtNotPast==='function'){
    const chk=validateVehicleAtNotPast(vehicleAt);
    if(!chk.ok) add(chk.msg);
  }
  add(customerWeightValidationError());
  if(!(($('cust-cargo-text')||{}).value||'').trim()) add('Укажите, что за груз');
  if(customerOrderMode()==='chat'){
    const items=customerChat.data&&customerChat.data.cargoItems;
    if(!items||!items.length) add('Добавьте хотя бы один груз в чате');
  }
  if(!customerSelectedVehicleTypes().length) add('Выберите хотя бы один тип ТС');
  customerOrderCargoDimsErrors().forEach(add);
  add(customerRouteContactPhoneError('cust-loading-contact-phone','телефон на погрузке'));
  add(customerRouteContactPhoneError('cust-unloading-contact-phone','телефон на выгрузке'));
  const shipper=readCustomerShipperFields();
  if(!shipper.shipperSameAsCustomer && !shipper.shipperName) add('Укажите грузоотправителя (кто подписывает ЭТрН на погрузке)');
  if(!shipper.shipperSameAsCustomer && !shipper.shipperPhone) add('Укажите телефон грузоотправителя для подписи ЭТрН');
  // 16.12: ГО/ГП — ИНН/КПП/ОГРН проверяем по формату, если заполнены; сам ГП необязателен для отправки заявки
  // (без ИНН ГП ЭТрН не оформить — предупреждение в форме/чек-листе, но заявка уйдёт).
  const innOk=(v)=>!v||(typeof isValidInn==='function'?isValidInn(v):/^(\d{10}|\d{12})$/.test(v));
  if(!shipper.shipperSameAsCustomer){
    if(shipper.shipperInn && !innOk(shipper.shipperInn)) add('Проверьте ИНН грузоотправителя');
    if(shipper.shipperKpp && !/^\d{9}$/.test(shipper.shipperKpp)) add('Проверьте КПП грузоотправителя');
    if(shipper.shipperOgrn && !/^(\d{13}|\d{15})$/.test(shipper.shipperOgrn)) add('Проверьте ОГРН грузоотправителя');
  }
  const consignee=(typeof readCustomerConsigneeFields==='function')?readCustomerConsigneeFields():{};
  if(consignee.consigneeInn && !innOk(consignee.consigneeInn)) add('Проверьте ИНН грузополучателя');
  if(consignee.consigneeKpp && !/^\d{9}$/.test(consignee.consigneeKpp)) add('Проверьте КПП грузополучателя');
  if(consignee.consigneeOgrn && !/^(\d{13}|\d{15})$/.test(consignee.consigneeOgrn)) add('Проверьте ОГРН грузополучателя');
  return errors;
}
function submitCustomerOrder(){
  submitCustomerOrderAsync().catch(e=>{
    const msg=e&&e.message?String(e.message):'Не удалось отправить заявку. Проверьте интернет и попробуйте ещё раз.';
    if(typeof showCustomerSubmitError==='function') showCustomerSubmitError(msg);
  });
}
async function submitCustomerOrderAsync(){
  // №308: при отправке закрываем обучающий тур, чтобы он не перекрывал форму/успех и не появлялся снова
  if(typeof custCpDismissOnboarding==='function') custCpDismissOnboarding();
  const err=$('cust-form-error');
  if(customerChat.data&&Object.keys(customerChat.data).length) customerChatApplyToForm();
  const formErrors=collectCustomerPortalFormErrors();
  if(formErrors.length){
    showCustomerSubmitError(formErrors.join(' · '));
    return;
  }
  const co=resolveCustomerPortalCompany();
  const carrier=resolveCustomerPortalCarrier();
  const load=(($('cust-load')||{}).value||'').trim();
  const unload=(($('cust-unload')||{}).value||'').trim();
  const loadingContactName=(($('cust-loading-contact-name')||{}).value||'').trim();
  const loadingContactPhone=formatPhone((($('cust-loading-contact-phone')||{}).value||'').trim());
  const unloadingContactName=(($('cust-unloading-contact-name')||{}).value||'').trim();
  const unloadingContactPhone=formatPhone((($('cust-unloading-contact-phone')||{}).value||'').trim());
  const shipper=readCustomerShipperFields();
  const contactName=loadingContactName||loadingContactPhone||'';
  const contactPhone=loadingContactPhone||'';
  const cargoText=(($('cust-cargo-text')||{}).value||'').trim();
  syncCustomerPayloadTons();
  const payloadTons=customerWeightTons();
  const vehicleAt=readCustomerVehicleAt();
  const vtypes=customerSelectedVehicleTypes();
  const cargo=customerSelectedCargoKind();
  if(cargo==='food' && !vtypes.some(id=>CUST_REFR_VTYPE_IDS.includes(id)||id==='isotherm')){
    const ok=typeof armadaConfirm==='function'
      ? await armadaConfirm({
          title:'Отправить заявку?',
          message:'Для продуктов обычно нужен изотермический кузов или рефрижератор. Отправить как есть?',
          okLabel:'Отправить',
          cancelLabel:'Отмена'
        })
      : confirm('Для продуктов обычно нужен изотермический кузов или рефрижератор. Отправить как есть?');
    if(!ok) return;
  }
  const draft=buildCustomerDraftFromForm();
  const quote=suggestCustomerOrderPrice(draft);
  const min=quote&&typeof customerOrderClientPriceAmount==='function'
    ?Math.round(customerOrderClientPriceAmount(quote))
    :(quote?Math.round(quote.minimumCash):null);
  // №308: пустая цена = «цену уточнит перевозчик» (pricePending), без автоподстановки минимума
  let offered=draft.priceOffer!=null?Math.round(draft.priceOffer):null;
  if(min!=null && offered!=null && offered<min){
    if(err) showCustomerSubmitError(`Цена не может быть ниже ориентира (${fmt(min)} ₽)`);
    updateCustomerPricePreview();
    return;
  }
  const bookedPlate=(($('cust-book-plate')||{}).value||'').trim();
  if(bookedPlate && typeof vehicleBusyAt==='function' && vehicleBusyAt(bookedPlate, vehicleAt)){
    if(err) showCustomerSubmitError('Эта машина уже занята на это время. Выберите другую или не бронируйте.');
    paintCustomerFleetOptions();
    return;
  }
  let portalSpaceId=typeof carrierSpaceIdForPortalOrder==='function'
    ?carrierSpaceIdForPortalOrder(carrier, co)
   :(carrier&&carrier.spaceId)||null;
  if(!portalSpaceId&&co&&co.spaceId) portalSpaceId=co.spaceId;
  if(!portalSpaceId&&currentCustomer&&currentCustomer.spaceId) portalSpaceId=currentCustomer.spaceId;
  if(typeof ensureCustomerPortalApiToken==='function'){
    await ensureCustomerPortalApiToken();
  }
  const g=typeof billingGuardCustomerPortalCreateWithServer==='function'
    ?await billingGuardCustomerPortalCreateWithServer(portalSpaceId)
    :(typeof billingGuardCustomerPortalCreate==='function'
      ?billingGuardCustomerPortalCreate(portalSpaceId)
      :(typeof billingGuard==='function'?billingGuard(portalSpaceId,'create_order'):{ok:true}));
  if(!g.ok){
    const custMsg=typeof customerPortalCarrierBillingGuardMessage==='function'
      ?customerPortalCarrierBillingGuardMessage(g)
      :(g.message||CUSTOMER_PORTAL_CARRIER_UNAVAILABLE_MSG);
    showCustomerSubmitError(custMsg);
    return;
  }
  await submitCustomerOrderAfterGuard(co, carrier, portalSpaceId, load, unload, contactName, contactPhone, loadingContactName, loadingContactPhone, unloadingContactName, unloadingContactPhone, shipper, cargoText, payloadTons, vehicleAt, draft, offered, min, err, offered==null, bookedPlate, quote);
}
