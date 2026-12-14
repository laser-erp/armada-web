/* АРМАДА customer-portal — форма заказа: перевозчик, тип поездки, границы и масштаб карты маршрута. Фаза 7.4: деление customer-portal-part08.js, перенос без изменений. */
function customerCarrierForForm(){
  const portalCo=typeof resolveCustomerPortalCompany==='function'?resolveCustomerPortalCompany():null;
  const co=portalCo||findCompanyById(currentCustomer&&currentCustomer.companyId);
  let slug='';
  try{
    const m=String(location.pathname||'').match(/\/z\/([^/]+)/);
    slug=m?decodeURIComponent(m[1]).trim():'';
  }catch(_){}
  if(slug){
    const arm=(typeof findArmadaLogistCompany==='function'?findArmadaLogistCompany():null)
      ||(typeof findPublicTransportLogistCompany==='function'?findPublicTransportLogistCompany():null);
    if(arm) return arm;
  }
  return safeCarrierOwnCompanyForSpace(co&&co.spaceId||currentCustomer&&currentCustomer.spaceId);
}
function customerSelectedBodyType(){
  syncCustomerBodyType();
  return (($('cust-body-type')||{}).value||'tent');
}
function customerSelectedCargoKind(){
  syncCustomerCargoKind();
  return (($('cust-cargo-kind')||{}).value||'general');
}
function customerInferTripMode(km, fin){
  return typeof inferTripMode==='function'?inferTripMode(km, fin):'city';
}
function customerSelectedTripMode(fin){
  return customerInferTripMode(customerRouteKm, fin);
}
function updateCustomerTripModeDisplay(fin){
  const badge=$('cust-trip-mode-display');
  const hid=$('cust-trip-mode');
  if(!badge) return;
  const km=customerRouteKm;
  if(!(km>0)){
    badge.textContent='—';
    badge.dataset.mode='';
    if(hid) hid.value='auto';
    paintCustomerFormChecklist();
    return;
  }
  const mode=customerInferTripMode(km, fin||normalizeFinance(state.finance));
  badge.textContent=tripModeLabel(mode);
  badge.dataset.mode=mode;
  if(hid) hid.value=mode;
  paintCustomerFormChecklist();
}
function customerRouteMapBounds(pts){
  let minLon=Infinity, maxLon=-Infinity, minLat=Infinity, maxLat=-Infinity;
  pts.forEach(p=>{
    minLon=Math.min(minLon, p.lon); maxLon=Math.max(maxLon, p.lon);
    minLat=Math.min(minLat, p.lat); maxLat=Math.max(maxLat, p.lat);
  });
  const padLon=(maxLon-minLon)*0.12||0.03;
  const padLat=(maxLat-minLat)*0.12||0.03;
  return {minLon:minLon-padLon, maxLon:maxLon+padLon, minLat:minLat-padLat, maxLat:maxLat+padLat};
}
function customerRouteMapZoom(b){
  const dLon=Math.abs(b.maxLon-b.minLon);
  const dLat=Math.abs(b.maxLat-b.minLat);
  const span=Math.max(dLon, dLat);
  if(span>8) return 5;
  if(span>4) return 6;
  if(span>2) return 7;
  if(span>1) return 8;
  if(span>0.4) return 9;
  if(span>0.15) return 10;
  if(span>0.06) return 11;
  return 12;
}
