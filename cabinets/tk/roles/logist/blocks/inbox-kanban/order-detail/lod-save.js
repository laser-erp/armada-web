/* Карточка заявки логиста (openDetail из logist-order-detail.js): кнопка «Сохранить». Разделение 7.4, пачка 21 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistOrderDetailSaveHandler(id,readPointsFromDom){
  return async ()=>{
    const order=state.orders.find(x=>x.id===id); if(!order) return;
    const cleaned=readPointsFromDom().filter(p=>p.address);
    const err=$('route-error');
    const showErr=msg=>{ if(err){ err.style.display='block'; err.textContent=msg; } };
    if(cleaned.length<2){ showErr('Нужны минимум 2 точки маршрута с адресом'); return; }
    if(!cleaned.some(p=>p.kind==='loading')){ showErr('Добавьте хотя бы одну точку «Загрузка»'); return; }
    if(!cleaned.some(p=>p.kind==='unloading')){ showErr('Добавьте хотя бы одну точку «Выгрузка»'); return; }
    const drvNameEarly=(($('d-driver-name')||{}).value||'').trim();
    const plateEarly=(($('d-vehicle-plate')||{}).value||String(order.vehiclePlate||'')).trim();
    const willAssign=drvNameEarly&&plateEarly&&plateEarly!=='—'&&shouldCheckDriverDocs(drvNameEarly);
    if(willAssign){
      const firmIdEarly=order.executorType==='partner'?(order.carrierCompanyId||order.ownCompanyId):((findCompanyById((($('d-own-company')||{}).value)||'')||{}).id||order.ownCompanyId);
      const drvRecEarly=findDriverRecord(drvNameEarly, firmIdEarly);
      if(typeof confirmIfDriverDocsIncomplete==='function'&&!(await confirmIfDriverDocsIncomplete(drvRecEarly, drvNameEarly))) return;
    }
    const num=el=>{ const v=($(el).value||'').trim().replace(',','.'); return v===''?null:Number(v); };
    order.customer=($('d-customer').value||'').trim();
    const custParty=(($('d-customer-type')||{}).value||'person');
    let custInn=String((($('d-customer-inn')||{}).value||'')).replace(/\D/g,'');
    if(custParty==='person'){
      custInn='';
    }else if(custInn.length!==10){
      showErr('Для юридического лица укажите ИНН (10 цифр) или нажмите «Загрузить»');
      return;
    }
    order.customerInn=custInn;
    const pmRaw=String((($('d-pricing-mode')||{}).value)||'').trim();
    const pm=['trip','hourly','shift'].includes(pmRaw)?pmRaw:String(order.orderPricingMode||'').trim();
    if(pm) order.orderPricingMode=pm; else delete order.orderPricingMode;
    if(pm==='trip'){
      order.tripPrice=numOrNull(($('d-trip-price')||{}).value);
      if(order.tripPrice!=null&&order.tripPrice<=0) order.tripPrice=null;
      order.tripKmLimit=numOrNull(($('d-trip-km-limit')||{}).value);
      order.tripLoadingMinutesLimit=numOrNull(($('d-trip-load-min')||{}).value);
      order.tripUnloadingMinutesLimit=numOrNull(($('d-trip-unload-min')||{}).value);
    }else{
      order.tripPrice=null;
      order.tripKmLimit=null;
      order.tripLoadingMinutesLimit=null;
      order.tripUnloadingMinutesLimit=null;
    }
    if(pm==='shift'){
      const sc=String((($('d-shift-code')||{}).value)||'').trim();
      if(sc) order.cityShiftCode=sc; else delete order.cityShiftCode;
    }
    order.priceForClient=numOrNull(($('d-price-client')||{}).value);
    const carrField=$('d-price-carrier');
    if(carrField) order.priceForCarrier=numOrNull(carrField.value);
    if(order.priceForClient!=null&&order.priceForClient<=0) order.priceForClient=null;
    if(order.priceForCarrier!=null&&order.priceForCarrier<=0) order.priceForCarrier=null;
    order.price=order.priceForClient;
    order.carrierPrice=order.priceForCarrier;
    order.discountKind=(($('d-discount-kind')||{}).value||'rub')==='pct'?'pct':'rub';
    order.discountPercent=order.discountKind==='pct'?Math.max(0,Math.min(100,numOrNull(($('d-discount-percent')||{}).value)||0)):null;
    order.discountForClient=order.discountKind==='rub'?numOrNull(($('d-discount-amount')||{}).value):null;
    if(order.discountForClient!=null&&order.discountForClient<=0) order.discountForClient=null;
    order.discountReason=(($('d-discount-reason')||{}).value||'').trim();
    if(!order.discountReason) order.discountReason=null;
    order.carrierId=(($('d-carrier-company')||{}).value)||order.carrierCompanyId||order.ownCompanyId||null;
    if(typeof syncOrderPricingFields==='function') syncOrderPricingFields(order);
    const drvName=(($('d-driver-name')||{}).value||'').trim();
    let plate=(($('d-vehicle-plate')||{}).value||'').trim();
    if(plate&&plate!=='—'){
      const pr=parseRuPlateFromForm(plate, 'Госномер');
      if(!pr.ok){ showErr(pr.message); return; }
      plate=pr.plate;
      const plateEl=$('d-vehicle-plate');
      if(plateEl&&plateEl.tagName==='INPUT') plateEl.value=plate;
    }
    order.driverPhone=formatPhone((($('d-driver-phone')||{}).value||'').trim());
    const ownSel=findCompanyById((($('d-own-company')||{}).value)||'');
    if(ownSel){ order.ownCompanyId=ownSel.id; order.ownCompanyName=ownSel.name; }
    order.reqPayloadTons=numOrNull(($('d-req-pay')||{}).value);
    order.reqLengthM=numOrNull(($('d-req-l')||{}).value);
    order.reqWidthM=numOrNull(($('d-req-w')||{}).value);
    order.reqHeightM=numOrNull(($('d-req-h')||{}).value);
    order.reqBodyType=(($('d-body-type')||{}).value||'').trim()||null;
    const vtypeSel=(($('d-vehicle-vtype')||{}).value||'').trim();
    if(vtypeSel) order.vehicleTypeIds=[vtypeSel];
    else if(Array.isArray(order.vehicleTypeIds)) order.vehicleTypeIds=order.vehicleTypeIds.filter(Boolean);
    order.cargoKind=(($('d-cargo-kind')||{}).value||'').trim()||null;
    order.cargoDescription=(($('d-cargo-desc')||{}).value||'').trim();
    order.cargoPlaces=numOrNull(($('d-cargo-places')||{}).value);
    order.cargoVolumeM3=numOrNull(($('d-cargo-volume')||{}).value);
    order.cargoWeightKg=numOrNull(($('d-cargo-weight')||{}).value);
    if(plate&&plate!=='—'&&drvName&&(typeof adminOrderUsesMyFleet!=='function'||adminOrderUsesMyFleet(order))){
      const fleetId=typeof adminDetailFleetId==='function'?adminDetailFleetId(order):order.ownCompanyId;
      const veh=fleetId?fleetVehiclesForCompany(fleetId).find(v=>v.plate===plate):null;
      if(veh){
        const miss=typeof vehicleMissingAssignBlockParams==='function'?vehicleMissingAssignBlockParams(veh):[];
        if(miss.length){
          const hint=typeof vehicleAssignBlockHint==='function'?vehicleAssignBlockHint(veh):vehicleRequiredParamsMessage(miss);
          showErr(`${plate} — ${hint}`);
          return;
        }
        if(!adminConfirmVehicleFleetMismatch(plate, order, veh)){
          showErr('Назначение отменено');
          return;
        }
      }
    }
    if(drvName) order.driverName=drvName;
    if(plate) order.vehiclePlate=plate;
    if(order.driverPhone && order.driverName){
      const firmId=order.executorType==='partner'?(order.carrierCompanyId||order.ownCompanyId):order.ownCompanyId;
      const rec=findDriverRecord(order.driverName, firmId);
      if(rec) rec.phone=order.driverPhone;
    }
    order.tripMode=(($('d-trip-mode')||{}).value||'')==='intercity'?'intercity':'city';
    order.routeKm=numOrNull(($('d-route-km')||{}).value);
    if(order.priceForClient!=null) order.pricePending=false;
    const carrSel=findCompanyById((($('d-carrier-company')||{}).value)||'');
    if(carrSel){ order.carrierCompanyId=carrSel.id; order.carrierCompanyName=carrSel.name; }
    else if(order.executorType!=='partner'){ order.carrierCompanyId=null; order.carrierCompanyName=''; }
    order.contactName=(($('d-contact-name')||{}).value||'').trim(); if(typeof orderTripNumberOfDay==='function') order.dayNumber=orderTripNumberOfDay(order, state.orders);
    order.contactPhone=formatPhone((($('d-contact-phone')||{}).value||'').trim());
    order.loadingContactName=(($('d-loading-contact-name')||{}).value||'').trim();
    order.loadingContactPhone=formatPhone((($('d-loading-contact-phone')||{}).value||'').trim());
    order.unloadingContactName=(($('d-unloading-contact-name')||{}).value||'').trim();
    order.unloadingContactPhone=formatPhone((($('d-unloading-contact-phone')||{}).value||'').trim());
    order.shipperSameAsCustomer=!($('d-shipper-same')&&!$('d-shipper-same').checked);
    order.shipperName=(($('d-shipper-name')||{}).value||'').trim();
    order.shipperInn=(($('d-shipper-inn')||{}).value||'').replace(/\D/g,'');
    order.shipperPhone=formatPhone((($('d-shipper-phone')||{}).value||'').trim());
    // 16.12: реквизиты ГО/ГП (КПП/ОГРН/адрес) — для ЭЗЗ/ЭТрН; заказчик заполняет их в /z
    order.shipperKpp=(($('d-shipper-kpp')||{}).value||'').replace(/\D/g,'');
    order.shipperOgrn=(($('d-shipper-ogrn')||{}).value||'').replace(/\D/g,'');
    order.shipperAddress=(($('d-shipper-address')||{}).value||'').trim();
    order.consigneeName=(($('d-consignee-name')||{}).value||'').trim();
    order.consigneeInn=(($('d-consignee-inn')||{}).value||'').replace(/\D/g,'');
    order.consigneePhone=formatPhone((($('d-consignee-phone')||{}).value||'').trim());
    order.consigneeKpp=(($('d-consignee-kpp')||{}).value||'').replace(/\D/g,'');
    order.consigneeOgrn=(($('d-consignee-ogrn')||{}).value||'').replace(/\D/g,'');
    order.consigneeAddress=(($('d-consignee-address')||{}).value||'').trim();
    order.consigneeContactName=order.unloadingContactName||order.consigneeContactName||'';
    if(!order.transportDocMode){
      order.transportDocMode='etrn';
    }
    order.loadingOwnerInn=String((($('d-loading-owner-inn')||{}).value||'')).replace(/\D/g,'');
    order.transportDeadline=(($('d-transport-deadline')||{}).value||'').trim();
    if(order.customer){
      const co=upsertCompany({name:order.customer, inn:custInn, roles:['customer'], spaceId:order.spaceId||currentSpaceId()});
      if(co){ order.customerId=co.id; order.customerInn=custInn||(co.inn||''); }
    }
    order.vehicleAt=readVehicleAtFromDom('d');
    order.routePoints=cleaned;
    ensureRoutePoints(order);
    const after=($('d-empty-after').value||'').replace(/\D/g,'');
    order.emptyKmAfter=after?+after:null;
    const per=num('d-perkm');
    order.ratePerKmCash=(per!=null && per>0)?per:null;
    const hour=num('d-perhour');
    order.ratePerHourWork=(hour!=null && hour>0)?hour:null;
    const estRaw=(($('d-estimate-km')||{}).value||'').replace(/\D/g,'');
    order.estimateKm=estRaw?+estRaw:null;
    const eh=num('d-estimate-hours'); order.estimateWorkHours=(eh!=null&&eh>0)?eh:null;
    const wh=num('d-work-hours'); order.workHours=(wh!=null&&wh>0)?wh:null;
    applyOrderSchedule(order);
    const stor=num('d-overnight-rate'); order.overnightStorageRateCash=(stor!=null&&stor>0)?stor:null;
    const nightsRaw=(($('d-overnight-nights')||{}).value||'').replace(/\D/g,'');
    order.overnightNights=nightsRaw?+nightsRaw:null;
    order.paymentForm=orderPaymentFormForSave(order,$('d-form'));
    order.paymentTerms=(($('d-payment-terms')||{}).value||'').trim();
    if(!applyClientTariff(order)){
      const form=order.paymentForm;
      const seed = form==='withVat'?num('d-vat'):form==='cash'?num('d-cash'):num('d-novat');
      if(seed!=null && seed>0){
        const t=fillRatesFrom(form, seed);
        order.rateWithVat=t.withVat; order.rateWithoutVat=t.withoutVat; order.rateCash=t.cash;
      } else {
        order.rateWithVat=num('d-vat'); order.rateWithoutVat=num('d-novat'); order.rateCash=num('d-cash');
      }
    }
    order.salaryBonus=num('d-bonus'); order.vehicleRent=num('d-rent');
    order.freight=selectedRate(order);
    const pay=metrics(order).driverPay; order.earnings=pay!=null?pay:null;
    const mcSel=$('d-main-contract');
    if(mcSel) order.contractId=mcSel.value||null;
    if(typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(order);
    if(typeof stampManualPriceForClient==='function') stampManualPriceForClient(order);
    // Ручная цена меняет выбранную ставку (иначе день/ЗП считаются по старому rateCash).
    if(order.priceForClient!=null && order.priceForClientManual){
      if(order.paymentForm==='cash') order.rateCash=order.priceForClient;
      else if(order.paymentForm==='withVat') order.rateWithVat=order.priceForClient;
      else if(order.paymentForm==='withoutVat') order.rateWithoutVat=order.priceForClient;
      order.freight=typeof selectedRate==='function'?selectedRate(order):order.priceForClient;
      const payManual=metrics(order).driverPay; order.earnings=payManual!=null?payManual:null;
    }
    upsertOrder(order);
    if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(order)&&typeof persistOrderAssignmentImmediate==='function'){
      persistOrderAssignmentImmediate();
    }
    openDetail(id);
    $('detail-ok').style.display='block';
  };
}
