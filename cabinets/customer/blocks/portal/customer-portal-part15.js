/* АРМАДА customer-portal — блок 15 */
function wireCustomerPortal(){
  $('cust-login-ok')&&($('cust-login-ok').onclick=loginCustomer);
  $('cust-login-pin')&&($('cust-login-pin').onkeydown=e=>{ if(e.key==='Enter') loginCustomer(); });
  $('cust-portal-back')&&($('cust-portal-back').onclick=logoutCustomer);
  const portalShell=$('customer-portal');
  if(portalShell&&!portalShell.dataset.invoiceDelegated){
    portalShell.dataset.invoiceDelegated='1';
    portalShell.addEventListener('click', e=>{
      const btn=e.target.closest('.cust-invoice-link');
      if(!btn||!portalShell.contains(btn)) return;
      e.preventDefault();
      e.stopPropagation();
      customerOpenInvoiceFromEl(btn);
    });
  }
  const portalTabs=$('cust-portal-tabs');
  if(portalTabs&&!portalTabs.dataset.wired){
    portalTabs.dataset.wired='1';
    portalTabs.querySelectorAll('[data-cust-tab]').forEach(btn=>{
      btn.onclick=()=>setCustomerPortalTab(btn.getAttribute('data-cust-tab'));
    });
  }
  $('cust-notify-toggle')&&($('cust-notify-toggle').onclick=()=>enableCustomerNotifications());
  $('cust-submit')&&($('cust-submit').onclick=submitCustomerOrder);
  if(typeof wireCustomerPricingModeUi==='function') wireCustomerPricingModeUi();
  let routeTimer=null;
  window.customerRouteBump=()=>{
    clearTimeout(routeTimer);
    routeTimer=setTimeout(()=>refreshCustomerRouteKm(), 700);
  };
  ['cust-load','cust-unload'].forEach(id=>{
    const el=$(id);
    if(!el) return;
    el.oninput=customerRouteBump;
    el.onblur=()=>refreshCustomerRouteKm();
  });
  wireCustomerAddressFields();
  ['cust-weight-value','cust-trip-price','cust-price','cust-req-l','cust-req-w','cust-req-h','cust-cargo-places','cust-cargo-volume','cust-load-note','cust-unload-note'].forEach(id=>{
    const el=$(id);
    if(!el) return;
    el.oninput=()=>{
      if(id==='cust-price') el.dataset.auto='0';
      if(id==='cust-req-l'||id==='cust-req-w'||id==='cust-req-h') syncCustomerCargoVolume(false);
      if(id==='cust-cargo-volume') el.dataset.manual='1';
      syncCustomerPayloadTons();
      updateCustomerPricePreview();
      if(id==='cust-weight-value'||id==='cust-req-l'||id==='cust-req-w'||id==='cust-req-h') paintCustomerFleetOptions();
    };
  });
  const volEl=$('cust-cargo-volume');
  if(volEl) volEl.onchange=()=>{ if(volEl.value) volEl.dataset.manual='1'; updateCustomerPricePreview(); };
  const tempToggle=$('cust-cargo-temp');
  if(tempToggle) tempToggle.onchange=()=>{ syncCustomerTempField(); updateCustomerPricePreview(); };
  ['cust-cargo-temp-from','cust-cargo-temp-to'].forEach(id=>{
    const el=$(id);
    if(!el) return;
    el.oninput=()=>{ updateCustomerPricePreview(); };
  });
  const fragileEl=$('cust-cargo-fragile');
  if(fragileEl) fragileEl.onchange=()=>{ updateCustomerPricePreview(); };
  const packEl=$('cust-cargo-packaging');
  if(packEl) packEl.onchange=()=>{ syncCustomerCargoKind(); updateCustomerPricePreview(); };
  const weightUnit=$('cust-weight-unit');
  if(weightUnit) weightUnit.onchange=()=>{ syncCustomerPayloadTons(); updateCustomerPricePreview(); paintCustomerFleetOptions(); };
  const cargoInp=$('cust-cargo-text');
  if(cargoInp) cargoInp.oninput=()=>{ syncCustomerCargoKind(); updateCustomerPricePreview(); paintCustomerFleetOptions(); };
  const fulfillEl=$('cust-fulfillment');
  if(fulfillEl) fulfillEl.onchange=()=>{ updateCustomerPricePreview(); paintCustomerFleetOptions(); };
  const unloadPhoneSame=$('cust-unload-phone-same');
  const loadPhoneEl=$('cust-loading-contact-phone');
  if(unloadPhoneSame){
    unloadPhoneSame.onchange=()=>{ syncCustomerUnloadPhoneFromLoad(); scheduleCustomerOrderDraftSave(); };
    syncCustomerUnloadPhoneFromLoad();
  }
  if(loadPhoneEl){
    loadPhoneEl.oninput=()=>{
      if(unloadPhoneSame&&unloadPhoneSame.checked) syncCustomerUnloadPhoneFromLoad();
      scheduleCustomerOrderDraftSave();
    };
  }
  if(typeof wireVehicleAtHint==='function') wireVehicleAtHint('cust', ()=>{
    if(customerDateCalEnabled()) paintCustomerVehicleDateCal();
    paintCustomerFleetOptions();
  });
  wireCustomerTimePresets();
  const calToggle=$('cust-vehicle-date-cal-toggle');
  if(calToggle) calToggle.onchange=()=>syncCustomerVehicleDateCalVisibility();
  wireCustomerVehicleTypes();
  wireCustomerVtypeSearch();
  wireCustomerFormChecklist();
  wireCustomerOrderMode();
  const chatRepeatBtn=$('cust-chat-repeat-last');
  if(chatRepeatBtn && !chatRepeatBtn.dataset.wired){
    chatRepeatBtn.dataset.wired='1';
    chatRepeatBtn.onclick=async ()=>{
      await customerRepeatLastClosedOrder({ stayChat:true });
    };
  }
  syncCustomerShipperFields();
  const shipSameEl=$('cust-shipper-same');
  if(shipSameEl && !shipSameEl.dataset.wired){
    shipSameEl.dataset.wired='1';
    shipSameEl.onchange=()=>{ syncCustomerShipperFields(); scheduleCustomerOrderDraftSave(); };
  }
  ['cust-shipper-name','cust-shipper-phone','cust-shipper-inn'].forEach(id=>{
    const el=$(id);
    if(el) el.oninput=()=>scheduleCustomerOrderDraftSave();
  });
  syncCustomerVehicleDateCalVisibility();
  syncCustomerTempField();
  const restoreBtn=$('cust-draft-restore');
  if(restoreBtn && !restoreBtn.dataset.wired){
    restoreBtn.dataset.wired='1';
    restoreBtn.onclick=()=>{
      const draft=loadCustomerOrderDraftRaw();
      if(draft) applyCustomerOrderDraft(draft);
    };
  }
  const discardBtn=$('cust-draft-discard');
  if(discardBtn && !discardBtn.dataset.wired){
    discardBtn.dataset.wired='1';
    discardBtn.onclick=()=>{
      discardCustomerOrderDraft();
    };
  }
  const orderForm=$('cust-order-form');
  if(orderForm&&!orderForm.dataset.checklistLive){
    orderForm.dataset.checklistLive='1';
    orderForm.addEventListener('input', ()=>{
      paintCustomerFormChecklist();
      scheduleCustomerOrderDraftSave();
    });
    orderForm.addEventListener('change', ()=>{
      paintCustomerFormChecklist();
      scheduleCustomerOrderDraftSave();
    });
  }
}

wireCustomerPortal();
globalThis.renderCustomerDocsAlerts=renderCustomerDocsAlerts;
