/* Карточка заявки логиста (openDetail из logist-order-detail.js): кнопки и поля, часть 2. Разделение 7.4, пачка 21 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistOrderDetailWire2(o,id,renderRouteEditor,w1){
  const {detailActions,detailFirmId,refreshDetailDrvWarn}=w1;
  const carrierSelEl=$('d-carrier-company');
  if(carrierSelEl&&!carrierSelEl._partnerAssignHook){
    carrierSelEl._partnerAssignHook=1;
    carrierSelEl.onchange=()=>{
      const order=state.orders.find(x=>x.id===id);
      const carrSel=findCompanyById(carrierSelEl.value);
      if(order&&carrSel){
        order.carrierCompanyId=carrSel.id;
        order.carrierCompanyName=carrSel.name;
      }
      openDetail(id);
    };
  }
  $('d-sync-drv-docs')&&($('d-sync-drv-docs').onclick=()=>{
    const order=state.orders.find(x=>x.id===id);
    if(!order) return;
    if(typeof syncOrderDriverVehicleDocs==='function') syncOrderDriverVehicleDocs(order);
    if(typeof publishCustomerDriverDocsConfirm==='function') publishCustomerDriverDocsConfirm(order);
    if(typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(order);
    bumpDataEpoch('order-drv-docs-sync');
    persist();
    openDetail(id);
    flashCatOk('Данные обновлены, заказчик получит подтверждение');
  });
  const shipSameEl=$('d-shipper-same');
  const shipBox=$('d-shipper-fields');
  if(shipSameEl&&shipBox){
    shipSameEl.onchange=()=>{ shipBox.hidden=shipSameEl.checked; };
  }
  const syncCustomerInnWrap=()=>{
    const wrap=$('d-customer-inn-wrap');
    const typ=(($('d-customer-type')||{}).value||'person');
    if(wrap) wrap.hidden=(typ==='person');
    if(typ==='person'&&$('d-customer-inn')) $('d-customer-inn').value='';
  };
  $('d-customer-type')&&($('d-customer-type').onchange=syncCustomerInnWrap);
  syncCustomerInnWrap();
  const refreshDetailMargin=()=>{
    const price=numOrNull(($('d-price-client')||{}).value);
    const carr=numOrNull(($('d-price-carrier')||{}).value);
    const mEl=$('d-price-margin');
    if(mEl) mEl.value=(price!=null&&carr!=null)?String(Math.round((price-carr)*100)/100):'';
  };
  const applyDetailPriceFromCarrier=()=>{
    const c=numOrNull(($('d-price-carrier')||{}).value);
    if(!(c>0)) return;
    const cl=$('d-price-client');
    const client=typeof clientPriceFromCarrier==='function'
      ? clientPriceFromCarrier(c)
      : Math.round(c*ADMIN_LOGIST_CLIENT_MARKUP);
    if(cl) cl.value=String(client);
    refreshDetailMargin();
  };
  const recalcDetailPricesFromTariff=()=>{
    const order=state.orders.find(x=>x.id===id);
    if(!order) return;
    const draft=Object.assign({}, order, {
      ownCompanyId:(($('d-own-company')||{}).value)||order.ownCompanyId,
      reqBodyType:(($('d-body-type')||{}).value||'').trim()||order.reqBodyType,
      reqPayloadTons:numOrNull(($('d-req-pay')||{}).value),
      tripMode:(($('d-trip-mode')||{}).value||'')==='intercity'?'intercity':'city',
      routeKm:numOrNull(($('d-route-km')||{}).value),
      fulfillment:order.fulfillment||'direct'
    });
    const pair=adminOrderLogistPricePair(draft);
    if(!pair) return;
    if($('d-price-carrier')) $('d-price-carrier').value=String(pair.carrier);
    if($('d-price-client')) $('d-price-client').value=String(pair.client);
    refreshDetailMargin();
    const hint=$('d-price-tariff-hint');
    if(hint&&pair.hint) hint.textContent=pair.hint;
  };
  $('d-price-carrier')&&($('d-price-carrier').onchange=applyDetailPriceFromCarrier);
  $('d-price-client')&&($('d-price-client').onchange=refreshDetailMargin);
  $('d-price-recalc')&&($('d-price-recalc').onclick=recalcDetailPricesFromTariff);
  ['d-req-l','d-req-w','d-req-h'].forEach(id=>{
    const el=$(id);
    if(el) el.oninput=adminRecalcCargoVolumeFromDims;
  });
  const fillDetailDriverPhone=()=>{
    const nm=(($('d-driver-name')||{}).value||'').trim();
    if(!nm) return;
    const rec=findDriverRecord(nm, detailFirmId());
    if(rec&&rec.phone&&$('d-driver-phone')) $('d-driver-phone').value=formatPhone(rec.phone);
  };
  $('d-driver-name')&&($('d-driver-name').onchange=()=>{ refreshDetailDrvWarn(); fillDetailDriverPhone(); });
  const showAllPlatesBtn=$('d-vehicle-show-all');
  if(showAllPlatesBtn){
    showAllPlatesBtn.onclick=()=>{
      state._detailShowAllPlates=id;
      openDetail(id);
    };
  }
  $('d-customer-inn-lookup')&&($('d-customer-inn-lookup').onclick=()=>{
    applyCustomerFromInn((($('d-customer-inn')||{}).value||'').trim(), $('d-customer-inn-status'), 'd');
  });
  $('d-customer')&&($('d-customer').oninput=()=>{
    const name=($('d-customer').value||'').trim();
    const co=findCompanyByName(name);
    if(co && co.inn && $('d-customer-inn')) $('d-customer-inn').value=co.inn;
    renderRouteEditor();
  });
  const refreshFreeHint=()=>{
    const hint=$('d-free-hint'); if(!hint) return;
    const at=readVehicleAtFromDom('d');
    if(!at){ hint.textContent='Ориентир освобождения: укажите подачу ТС'; return; }
    const draft={
      estimateWorkHours:numTemp('d-estimate-hours'),
      workHours:numTemp('d-work-hours')
    };
    const free=computeFreeAt(at, Object.assign({ownCompanyId:o.ownCompanyId}, draft), financeForOrder(o));
    hint.textContent=`Ориентир освобождения: ${formatRuDateTimeAt(free)} (подача + часы работы)`;
  };
  function numTemp(el){
    const v=($(el)?.value||'').trim().replace(',','.');
    if(v==='') return null;
    const n=Number(v); return n>0?n:null;
  }
  wireVehicleAtHint('d', refreshFreeHint);
  $('d-estimate-hours')&&($('d-estimate-hours').oninput=refreshFreeHint);
  $('d-work-hours')&&($('d-work-hours').oninput=refreshFreeHint);
  if(typeof wireAdminOrderPricingModeUi==='function') wireAdminOrderPricingModeUi();
  if(typeof wireAdminOrderDiscountUi==='function') wireAdminOrderDiscountUi(o);
  if(typeof wireAdminOrderRatesFromPrice==='function') wireAdminOrderRatesFromPrice();
  $('detail-back').onclick=()=>{ if(typeof armadaDetailContextClear==='function') armadaDetailContextClear(); if(detailActions) detailActions.style.display='none'; show('admin'); renderAdmin(); };
}
/** «4. Ставки и ЗП» — производные от «Заказчику» и формы оплаты, без дефолтного тарифа. */
function syncOrderRatesFromClientPrice(){
  const priceEl=$('d-price-client');
  const formEl=$('d-form');
  if(!priceEl||!formEl) return;
  const price=numOrNull(priceEl.value);
  const form=String(formEl.value||'');
  if(!(price>0)||!['cash','withVat','withoutVat'].includes(form)||typeof orderClientRatePair!=='function') return;
  const t=orderClientRatePair(price, form);
  if(!t) return;
  const cashEl=$('d-cash'), novatEl=$('d-novat'), vatEl=$('d-vat');
  if(cashEl&&t.cash!=null) cashEl.value=String(t.cash);
  if(novatEl&&t.withoutVat!=null) novatEl.value=String(t.withoutVat);
  if(vatEl&&t.withVat!=null) vatEl.value=String(t.withVat);
}
function wireAdminOrderRatesFromPrice(){
  const priceEl=$('d-price-client');
  const formEl=$('d-form');
  if(!priceEl||!formEl) return;
  const sync=()=>{ try{ syncOrderRatesFromClientPrice(); }catch(_){} };
  priceEl.addEventListener('input',sync);
  priceEl.addEventListener('change',sync);
  formEl.addEventListener('change',()=>{ formEl.dataset.touched='1'; sync(); });
  sync();
}
