/* АРМАДА customer-portal — блок 09 */
function customerRouteMapYandexStaticUrl(geom, w, h){
  const key=typeof yandexMapsApiKey==='function'?yandexMapsApiKey():'';
  if(!key||!geom||!geom.from||!geom.to) return null;
  const coords=(geom.coordinates||[]).map(c=>({lon:+c[0], lat:+c[1]})).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon));
  const pts=coords.length?coords:[geom.from, geom.to];
  const b=customerRouteMapBounds(pts);
  const z=customerRouteMapZoom(b);
  const centerLon=((b.minLon+b.maxLon)/2).toFixed(6);
  const centerLat=((b.minLat+b.maxLat)/2).toFixed(6);
  const plPts=pts.map(p=>`${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(',');
  const pt=`${geom.from.lon.toFixed(6)},${geom.from.lat.toFixed(6)},pm2gnm~${geom.to.lon.toFixed(6)},${geom.to.lat.toFixed(6)},pm2rdm`;
  const q=new URLSearchParams({
    lang:'ru_RU',
    ll:`${centerLon},${centerLat}`,
    size:`${w},${h}`,
    z:String(z),
    pt,
    pl:`c:2563ebFF,w:4,${plPts}`,
    apikey:key
  });
  return `/map-yandex-static/v1?${q.toString()}`;
}
function customerRouteMapOsmTileUrl(z, x, y){
  return `/map-osm/${z}/${x}/${y}.png`;
}
function customerRouteMapLonLatToWorld(lon, lat, z){
  const scale=256*Math.pow(2, z);
  const x=(lon+180)/360*scale;
  const sin=Math.sin(lat*Math.PI/180);
  const y=(0.5-Math.log((1+sin)/(1-sin))/Math.PI/4)*scale;
  return {x,y};
}
function customerRouteMapOsmHtml(geom, w, h){
  const coords=(geom.coordinates||[]).map(c=>({lon:+c[0], lat:+c[1]})).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon));
  const pts=coords.length?coords:[geom.from, geom.to];
  const b=customerRouteMapBounds(pts);
  const z=customerRouteMapZoom(b);
  const nw=customerRouteMapLonLatToWorld(b.minLon, b.maxLat, z);
  const se=customerRouteMapLonLatToWorld(b.maxLon, b.minLat, z);
  const x0=Math.floor(nw.x/256);
  const y0=Math.floor(nw.y/256);
  const x1=Math.floor(se.x/256);
  const y1=Math.floor(se.y/256);
  let tiles='';
  for(let tx=x0; tx<=x1; tx++){
    for(let ty=y0; ty<=y1; ty++){
      const left=tx*256-nw.x;
      const top=ty*256-nw.y;
      tiles+=`<img class="cust-map-tile" src="${customerRouteMapOsmTileUrl(z, tx, ty)}" alt="" loading="lazy" style="left:${left.toFixed(1)}px;top:${top.toFixed(1)}px" />`;
    }
  }
  const proj=p=>{
    const q=customerRouteMapLonLatToWorld(p.lon, p.lat, z);
    return {x:q.x-nw.x, y:q.y-nw.y};
  };
  const line=pts.map(p=>{ const q=proj(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(' ');
  const a=proj(geom.from); const bpt=proj(geom.to);
  const svgW=Math.max(1, Math.ceil(se.x-nw.x));
  const svgH=Math.max(1, Math.ceil(se.y-nw.y));
  return `<div class="cust-map-osm" style="width:${svgW}px;height:${svgH}px">${tiles}
    <svg viewBox="0 0 ${svgW} ${svgH}" class="cust-route-svg cust-map-overlay" role="img" aria-label="Маршрут на карте">
      <polyline points="${line}" fill="none" stroke="#2563eb" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="7" fill="#16a34a" stroke="#fff" stroke-width="2"/>
      <circle cx="${bpt.x.toFixed(1)}" cy="${bpt.y.toFixed(1)}" r="7" fill="#dc2626" stroke="#fff" stroke-width="2"/>
    </svg>
    <span class="cust-map-badge cust-map-badge-a">A · загрузка</span>
    <span class="cust-map-badge cust-map-badge-b">B · выгрузка</span>
  </div>`;
}
function renderCustomerRouteMap(geom){
  const box=$('cust-route-map');
  const wrap=$('cust-route-map-wrap');
  if(!box) return;
  if(!geom || !geom.from || !geom.to){
    box.innerHTML='';
    if(wrap) wrap.classList.remove('has-route');
    return;
  }
  if(wrap) wrap.classList.add('has-route');
  const w=640, h=160;
  const yandexUrl=customerRouteMapYandexStaticUrl(geom, w, h);
  if(yandexUrl){
    box.innerHTML=`<img class="cust-route-yandex" src="${yandexUrl}" width="${w}" height="${h}" alt="Маршрут на карте Яндекса" loading="lazy" />
      <span class="cust-map-badge cust-map-badge-a">A · загрузка</span>
      <span class="cust-map-badge cust-map-badge-b">B · выгрузка</span>`;
    return;
  }
  box.innerHTML=customerRouteMapOsmHtml(geom, w, h);
}

function customerSelectedFulfillment(){
  return (($('cust-fulfillment')||{}).value||'logist')==='direct'?'direct':'logist';
}

function customerWhenNeededMode(){
  return String((($('cust-when-needed')||{}).value||'specific')).trim()||'specific';
}
function customerPricingUrgencyFromForm(){
  const mode=customerWhenNeededMode();
  if(mode==='now') return 'very_urgent';
  if(mode==='within_2h') return 'urgent';
  return 'standard';
}
function customerMatchingFleetVehicles(carrier){
  const reqs=customerFleetReqsFromForm();
  const pseudo={
    reqPayloadTons:reqs.reqPayloadTons,
    reqBodyType:reqs.reqBodyType,
    reqLengthM:reqs.reqLengthM,
    reqWidthM:reqs.reqWidthM,
    reqHeightM:reqs.reqHeightM,
    vehicleTypeIds:customerSelectedVehicleTypes(),
    loadingMethods:reqs.loadingMethods,
    unloadingMethods:reqs.unloadingMethods
  };
  return (state.vehicles||[]).filter(v=>{
    if(carrier&&carrier.id&&v.companyId!==carrier.id) return false;
    if(typeof vehicleFitsOrder==='function') return vehicleFitsOrder(v, pseudo);
    return true;
  }).slice(0,20);
}

function buildCustomerDraftFromForm(){
  const co=resolveCustomerPortalCompany();
  const carrier=customerCarrierForForm();
  const payRaw=(($('cust-price')||{}).value||'').replace(/\s/g,'').replace(',','.');
  const pricingMode=String((($('cust-pricing-mode')||{}).value)||'shift');
  const tripRaw=(($('cust-trip-price')||{}).value||'').replace(/\s/g,'').replace(',','.');
  const tripPrice=pricingMode==='trip'&&tripRaw?+tripRaw:null;
  const shiftCode=String((($('cust-shift-code')||{}).value)||'7+1').trim();
  const payloadTons=customerWeightTons();
  const fin=carrier?financeForCompanyId(carrier.id):normalizeFinance(state.finance);
  const km=customerRouteKm>0?customerRouteKm:null;
  const trip=customerSelectedTripMode(fin);
  return {
    ownCompanyId:carrier&&carrier.id||null,
    estimateKm:km,
    routeKm:km,
    tripMode:trip,
    fulfillment:customerSelectedFulfillment(),
    reqBodyType:customerSelectedBodyType(),
    vehicleTypeIds:customerSelectedVehicleTypes(),
    loadingMethods:customerSelectedLoadMethods(),
    unloadingMethods:customerSelectedUnloadMethods(),
    loadMatchAll:customerLoadMatchAll(),
    unloadMatchAll:customerUnloadMatchAll(),
    cargoKind:customerSelectedCargoKind(),
    reqPayloadTons:payloadTons>0?payloadTons:null,
    cargoPlaces:customerCargoPlaces(),
    cargoVolumeM3:customerCargoVolumeM3(),
    cargoPackaging:customerCargoPackaging(),
    cargoFragile:customerCargoFragile(),
    cargoTempFromC:customerCargoTempFromC(),
    cargoTempToC:customerCargoTempToC(),
    estimateWorkHours:fin.minWorkHours||4,
    emptyKmBefore:0,
    loadedKm:null,
    emptyKmAfter:null,
    ratePerKmCash:fin.defaultRatePerKmCash,
    ratePerHourWork:fin.defaultRatePerHourWork,
    workHours:null,
    overnightNights:0,
    overnightStorageRateCash:null,
    priceOffer:payRaw?+payRaw:null,
    orderPricingMode:pricingMode==='trip'||pricingMode==='hourly'||pricingMode==='shift'?pricingMode:'shift',
    cityShiftCode:shiftCode||'7+1',
    tripPrice:tripPrice>0?Math.round(tripPrice):null,
    tripKmLimit:pricingMode==='trip'?numOrNull((($('cust-trip-km-limit')||{}).value)):null,
    tripLoadingMinutesLimit:pricingMode==='trip'?numOrNull((($('cust-trip-load-min')||{}).value)):null,
    tripUnloadingMinutesLimit:pricingMode==='trip'?numOrNull((($('cust-trip-unload-min')||{}).value)):null,
    whenNeeded:customerWhenNeededMode(),
    pricingUrgency:customerPricingUrgencyFromForm(),
    // БАГИ №150: надбавки «выходной/ночь» — по дате подачи, «поздняя» — момент заявки относительно подачи
    vehicleAt:(typeof readCustomerVehicleAt==='function'?readCustomerVehicleAt():null)||null,
    placedAt:new Date().toISOString()
  };
}

function customerFleetReqsFromForm(){
  const payloadTons=customerWeightTons();
  return {
    reqPayloadTons:payloadTons>0?payloadTons:null,
    reqLengthM:numOrNull((($('cust-req-l')||{}).value)),
    reqWidthM:numOrNull((($('cust-req-w')||{}).value)),
    reqHeightM:numOrNull((($('cust-req-h')||{}).value)),
    reqBodyType:customerSelectedBodyType(),
    vehicleTypeIds:customerSelectedVehicleTypes(),
    loadingMethods:customerSelectedLoadMethods(),
    unloadingMethods:customerSelectedUnloadMethods()
  };
}

