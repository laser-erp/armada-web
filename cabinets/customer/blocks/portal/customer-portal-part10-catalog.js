/* АРМАДА customer-portal — каталог тарифов у заказчика (customerEnsureTariffCatalog, состояние загрузки) и расчёт ориентира цены. Фаза 7.4: деление customer-portal-part10.js, перенос без изменений. */
const CUSTOMER_TARIFF_CATALOG_RETRY_MS=30000;
let customerTariffCatalogState={ loaded:false, inFlight:false, attempts:0 };
function customerEnsureTariffCatalog(onLoaded, fromRetryTimer){
  const st=customerTariffCatalogState;
  if(st.loaded||st.inFlight) return;
  if(!fromRetryTimer&&st.attempts>0) return;
  const fr=typeof globalThis!=='undefined'?globalThis.armadaFleetRates:null;
  if(!fr||typeof fr.setCatalogTariffRules!=='function'||typeof fetchArmadaApi!=='function'||typeof armadaApiJsonHeaders!=='function') return;
  st.inFlight=true;
  st.attempts+=1;
  const fail=()=>{
    st.inFlight=false;
    if(st.attempts>=2) return;
    const t=setTimeout(()=>customerEnsureTariffCatalog(onLoaded, true), CUSTOMER_TARIFF_CATALOG_RETRY_MS);
    if(t&&typeof t.unref==='function') t.unref();
  };
  Promise.resolve()
    .then(()=>fetchArmadaApi('/catalogs?type=tariffRules', { headers:armadaApiJsonHeaders() }, 20000))
    .then(res=>{
      if(!res||!res.ok) return fail();
      return res.json().then(json=>{
        const rows=Array.isArray(json&&json.data)?json.data:[];
        fr.setCatalogTariffRules(rows);
        st.loaded=true;
        st.inFlight=false;
        if(typeof onLoaded==='function') onLoaded();
      });
    })
    .catch(()=>fail());
}

function updateCustomerPricePreview(){
  // 14.12 БАГИ №226: предупреждение о негабарите по высоте — сразу в форме /z
  if(typeof paintCustomerHeightOversizeWarn==='function') paintCustomerHeightOversizeWarn();
  const box=$('cust-price-preview');
  if(!box) return;
  /* №213: при загрузке кабинета вызов приходит раньше, чем подключён расчёт (omd-suggest-customer-order-price.js) — пропускаем, следующий вызов посчитает. */
  if(typeof suggestCustomerOrderPrice!=='function') return;
  customerEnsureTariffCatalog(updateCustomerPricePreview);
  const draft=buildCustomerDraftFromForm();
  if(!draft.ownCompanyId){
    box.innerHTML='<div class="hint">Тариф перевозчика не настроен — свяжитесь с диспетчером.</div>';
    paintCustomerFormChecklist();
    return;
  }
  const bits=[];
  if(draft.tripMode) bits.push(tripModeLabel(draft.tripMode));
  const vtLabels=draft.vehicleTypeIds&&draft.vehicleTypeIds.length
    ?draft.vehicleTypeIds.map(id=>custVehicleTypeLabel(id)).filter(Boolean)
    :[];
  if(vtLabels.length) bits.push(vtLabels.join(', '));
  else if(draft.reqBodyType) bits.push(bodyTypeLabel(draft.reqBodyType));
  if(draft.cargoKind) bits.push(cargoKindLabel(draft.cargoKind));
  if(draft.reqPayloadTons) bits.push(formatCargoWeightTonsRu(draft.reqPayloadTons));
  if(draft.cargoPlaces) bits.push(draft.cargoPlaces+' мест');
  if(draft.cargoVolumeM3){
    const volText=typeof formatVolumeM3Ru==='function'?formatVolumeM3Ru(draft.cargoVolumeM3):String(draft.cargoVolumeM3).replace('.', ',')+' м³';
    const tag=draft.cargoVolumeFromBody?' (объём кузова)':'';
    bits.push(volText+tag);
  }
  if(draft.cargoPackaging&&typeof custPackagingLabel==='function') bits.push(custPackagingLabel(draft.cargoPackaging));
  const carrier=customerCarrierForForm();
  const s=suggestCustomerOrderPrice(draft);
  if(!s){
    box.innerHTML=`
      <div class="hint">${esc(bits.join(' · '))}</div>
      <div class="hint">Ориентир цены появится, когда по адресам посчитается км (или если в тарифе заданы ₽/час). Заявку можно отправить — цену уточнит перевозчик.</div>`;
    paintCustomerFormChecklist();
    return;
  }
  const clientAmount=typeof customerOrderClientPriceAmount==='function'
    ?Math.round(customerOrderClientPriceAmount(s))
    :Math.round(s.minimumCash);
  // 14.12 БАГИ №225: если ставки нет и сумма 0 (tariffMissing), не показывать «0 ₽», а честно «уточнит перевозчик»
  if(!(clientAmount>0)){
    box.innerHTML=`
      <div class="hint">${esc(bits.filter(Boolean).join(' · '))}</div>
      <div class="hint">Ориентир цены пока не рассчитан — заявку можно отправить, цену уточнит перевозчик.</div>`;
    const qbox=$('cust-quote-variants');
    if(qbox) qbox.innerHTML='';
    paintCustomerFormChecklist();
    return;
  }
  box.innerHTML=`
    <div class="calc-row"><span>Ориентир</span><span><b>${fmt(clientAmount)}</b> ₽</span></div>
    <div class="hint">${esc(bits.filter(Boolean).join(' · '))}</div>
    <div class="hint">Итоговая цена может уточниться после согласования с диспетчером.</div>`;
  const qbox=$('cust-quote-variants');
  if(qbox) qbox.innerHTML='';
  const priceEl=$('cust-price');
  if(priceEl && priceEl.dataset.auto!=='0'){
    priceEl.value=String(clientAmount);
    priceEl.dataset.auto='1';
  }
  paintCustomerFormChecklist();
}

