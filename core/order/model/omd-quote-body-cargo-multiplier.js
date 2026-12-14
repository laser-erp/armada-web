/* Функции из core/order/order-model.js (quoteBodyCargoMultiplier, inferTripMode, quotePricingNow, orderPricingModeLocal …) — перенесено без изменений, фаза 7.4. Грузится ДО core/order/order-model.js. */
function quoteBodyCargoMultiplier(draft, fin){
  const s=normalizeFinance(fin||{});
  let m=1;
  const body=String(draft&&draft.reqBodyType||'');
  const cargo=String(draft&&draft.cargoKind||'');
  if(body==='reefer' || cargo==='food') m*=s.bodyMultReefer||1.25;
  else if(body==='dump' || cargo==='bulk') m*=s.bodyMultDump||1.15;
  if((+draft.reqPayloadTons||0) >= (s.heavyTonsFrom||20)) m*=s.heavyMult||1.15;
  return Math.round(m*1000)/1000;
}

function inferTripMode(km, fin){
  const s=normalizeFinance(fin||{});
  if(!(km>0)) return 'city';
  const suburb=+(s.suburbKmThreshold||30);
  const city=+(s.cityKmThreshold||100);
  if(km>city) return 'intercity';
  if(km>suburb) return 'suburb';
  return 'city';
}

function quotePricingNow(draft){
  const raw=draft&&(draft.vehicleAt||draft.createdAt);
  if(raw){
    const d=new Date(raw);
    if(!isNaN(d.getTime())) return d;
  }
  return new Date();
}

function orderPricingModeLocal(order){
  if(!order||typeof order!=='object') return 'shift';
  const raw=String(order.orderPricingMode||order.pricingMode||'').trim().toLowerCase();
  if(raw==='trip'||raw==='hourly'||raw==='shift') return raw;
  const tp=order.tripPrice??order.fixedTripPrice??order.pricePerTrip;
  const n=tp!=null?+tp:NaN;
  if(n>0) return 'trip';
  return 'shift';
}

function orderHasExplicitShiftPricing(order){
  if(!order||typeof order!=='object') return false;
  const raw=String(order.orderPricingMode||order.pricingMode||'').trim().toLowerCase();
  if(raw==='shift') return true;
  if(raw==='trip'||raw==='hourly') return false;
  return !!String(
    order.cityShiftCode||order.carrierShiftCode||order.shiftPackageCode||order.shiftOptionCode||''
  ).trim();
}

function fleetOrderQuoteMeta(fr, co, draft, km){
  if(!fr||!co||typeof fr.calculateOrderPrice!=='function') return null;
  const veh=fr.vehicleForOrderPricing?fr.vehicleForOrderPricing(draft, co.id):null;
  if(!veh) return null;
  return fr.calculateOrderPrice(veh, co, draft, {distanceKm:km>0?km:null, now:quotePricingNow(draft)});
}
