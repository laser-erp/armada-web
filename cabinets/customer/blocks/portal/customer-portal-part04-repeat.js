/* АРМАДА customer-portal — повтор заказа: перенос в форму, чат, подтверждение замены черновика. Фаза 7.4: деление customer-portal-part04.js, перенос без изменений. */
function customerApplyRepeatSourceToForm(src){
  if(!src) return;
  const set=(id,v)=>{
    const el=$(id);
    if(!el) return;
    el.value=v!=null&&v!==''?String(v):'';
  };
  set('cust-cargo-text', src.cargoDescription);
  set('cust-load', src.loadingAddress);
  set('cust-unload', src.unloadingAddress);
  set('cust-load-note', src.loadingAddressNote);
  set('cust-unload-note', src.unloadingAddressNote);
  set('cust-loading-contact-name', src.loadingContactName||src.contactName);
  set('cust-loading-contact-phone', src.loadingContactPhone||src.contactPhone);
  set('cust-unloading-contact-name', src.unloadingContactName);
  set('cust-unloading-contact-phone', src.unloadingContactPhone);
  const w=customerRepeatWeightFromSource(src);
  set('cust-weight-value', w.value);
  set('cust-weight-unit', w.unit);
  set('cust-req-l', src.reqLengthM);
  set('cust-req-w', src.reqWidthM);
  set('cust-req-h', src.reqHeightM);
  set('cust-cargo-places', src.cargoPlaces);
  set('cust-cargo-volume', src.cargoVolumeM3);
  set('cust-cargo-packaging', src.cargoPackaging);
  const kindEl=$('cust-cargo-kind');
  if(kindEl) kindEl.value=src.cargoKind||'general';
  const fragileEl=$('cust-cargo-fragile');
  if(fragileEl) fragileEl.checked=!!src.cargoFragile;
  const tempEl=$('cust-cargo-temp');
  if(tempEl) tempEl.checked=src.cargoTempFromC!==''||src.cargoTempToC!=='';
  set('cust-cargo-temp-from', src.cargoTempFromC);
  set('cust-cargo-temp-to', src.cargoTempToC);
  const shipSameEl=$('cust-shipper-same');
  if(shipSameEl) shipSameEl.checked=src.shipperSameAsCustomer!==false;
  set('cust-shipper-name', src.shipperName);
  set('cust-shipper-inn', src.shipperInn);
  set('cust-shipper-phone', src.shipperPhone);
  set('cust-shipper-kpp', src.shipperKpp);
  set('cust-shipper-ogrn', src.shipperOgrn);
  set('cust-shipper-address', src.shipperAddress);
  const conSameEl=$('cust-consignee-same');
  if(conSameEl) conSameEl.checked=src.consigneeSameAsCustomer===true;
  set('cust-consignee-name', src.consigneeName);
  set('cust-consignee-inn', src.consigneeInn);
  set('cust-consignee-kpp', src.consigneeKpp);
  set('cust-consignee-ogrn', src.consigneeOgrn);
  set('cust-consignee-address', src.consigneeAddress);
  set('cust-consignee-contact-name', src.consigneeContactName);
  set('cust-consignee-contact-phone', src.consigneePhone);
  if(typeof resetCustomerPartyState==='function') resetCustomerPartyState();
  syncCustomerShipperFields();
  if(typeof syncCustomerConsigneeUi==='function') syncCustomerConsigneeUi();
  if(typeof custPartyRefreshList==='function'){ custPartyRefreshList('shipper'); custPartyRefreshList('consignee'); }
  resetCustomerVehicleTypes();
  (src.vehicleTypeIds||[]).forEach(vtype=>{
    const el=document.querySelector(`#cust-vehicle-types [data-vtype="${vtype}"]`);
    if(el) el.checked=true;
  });
  clearCustomerLoadUnloadMethods();
  (src.loadingMethods||[]).forEach(id=>setCustomerLoadMethod(id, true));
  (src.unloadMethods||[]).forEach(id=>setCustomerUnloadMethod(id, true));
  const loadAll=$('cust-load-match-all');
  const unloadAll=$('cust-unload-match-all');
  if(loadAll) loadAll.checked=!!src.loadMatchAll;
  if(unloadAll) unloadAll.checked=!!src.unloadMatchAll;
  syncCustomerClosedAllCheckbox();
  syncCustomerRefrAllCheckbox();
  syncCustomerOpenAllCheckbox();
  syncCustomerVehicleTypeUi();
  paintCustomerLoadMethodOptions();
  customerClearRepeatPricingFields();
  syncCustomerPayloadTons();
  syncCustomerCargoKind();
  syncCustomerTempField();
  syncCustomerVehicleDateCalVisibility();
  customerRouteKm=null;
  customerRouteGeometry=null;
  if(typeof renderCustomerRouteMap==='function') renderCustomerRouteMap(null);
}
function customerChatSeedFromRepeat(src){
  if(!src) return;
  const w=customerRepeatWeightFromSource(src);
  const bodyVtype=(src.vehicleTypeIds&&src.vehicleTypeIds[0])||'tent';
  customerChat.data={
    cargoItems:(src.cargoItems&&src.cargoItems.length)?src.cargoItems.map(it=>({...it})):[],
    cargoText:src.cargoDescription||'',
    weightValue:w.value,
    weightUnit:w.unit,
    reqLengthM:src.reqLengthM||'',
    reqWidthM:src.reqWidthM||'',
    reqHeightM:src.reqHeightM||'',
    load:src.loadingAddress||'',
    unload:src.unloadingAddress||'',
    loadingContactName:src.loadingContactName||src.contactName||'',
    loadingContactPhone:src.loadingContactPhone||src.contactPhone||'',
    unloadingContactName:src.unloadingContactName||'',
    unloadingContactPhone:src.unloadingContactPhone||'',
    shipperSameAsCustomer:src.shipperSameAsCustomer!==false,
    shipperName:src.shipperName||'',
    shipperPhone:src.shipperPhone||'',
    bodyVtype,
    loadMethods:(src.loadingMethods||[]).slice(),
    unloadMethods:(src.unloadMethods||[]).slice()
  };
  if(!customerChat.data.cargoItems.length && src.cargoDescription){
    customerChatTryAddCargoFromParsed({
      text:src.cargoDescription,
      weightValue:w.value,
      weightUnit:w.unit,
      reqLengthM:src.reqLengthM,
      reqWidthM:src.reqWidthM,
      reqHeightM:src.reqHeightM,
      places:src.cargoPlaces,
      volume:src.cargoVolumeM3
    });
  }
}
async function confirmReplaceCustomerDraft(){
  const draft=loadCustomerOrderDraftRaw();
  if(!draft || !customerOrderDraftHasContent(draft)) return true;
  const msg='Несохранённые данные в черновике будут заменены данными повторяемой заявки.';
  if(typeof armadaConfirm==='function'){
    return await armadaConfirm({
      title:'Заменить текущий черновик?',
      message:msg,
      okLabel:'Заменить',
      cancelLabel:'Отмена'
    });
  }
  return confirm('Заменить текущий черновик? '+msg);
}
