/* АРМАДА logist / inbox-kanban — данные и подсказки карточки заказа: адрес/машина, наценка, заказчик, реквизиты, перевозчики (adminDetailFleetId … adminDefaultCarrierId). Фаза 7.4j: деление logist-order-detail.js, перенос без изменений. */
function adminDetailFleetId(o){
  const ext=adminExternalCarrierCard(o);
  if(ext) return ext.id;
  if(typeof adminFleetCompanyId==='function') return adminFleetCompanyId(o);
  const myCo=currentOwnCompany();
  return (myCo&&myCo.id)||(o&&o.ownCompanyId)||null;
}
function adminDetailDisplayDriver(o){
  const raw=typeof orderDocDriverName==='function'?orderDocDriverName(o):String(o.driverName||'');
  const n=String(raw||'').trim();
  if(!n||n==='—'||n==='Диспетчер'||n==='Биржа'||(typeof waitingLogistDriver==='function'&&waitingLogistDriver(n))) return 'не назначен';
  return n;
}
function adminDetailDisplayPlate(o){
  const raw=typeof orderVehiclePlate==='function'?orderVehiclePlate(o)
    :(typeof orderDocVehiclePlate==='function'?orderDocVehiclePlate(o):String(o.vehiclePlate||''));
  const p=String(raw||'').trim();
  if(!p||p==='—'||p==='-') return 'не назначено';
  return p;
}
const ADMIN_LOGIST_CLIENT_MARKUP=1.35;
function adminOrderPriceHintLine(o){
  if(o&&o.executorType==='own') return 'Своя машина';
  const role=typeof currentAdminPricingRole==='function'?currentAdminPricingRole():'agent';
  if(role==='dispatcher') return 'Диспетчер: цена заказчику = цена перевозчику (без наценки).';
  if(role==='customer') return 'Заказчик платит итоговую сумму price.';
  const m=typeof adminMarkupForCurrent==='function'?adminMarkupForCurrent():{type:'percent',value:15};
  return m.type==='fixed'
    ? `Агент: к перевозчику + ${fmt(m.value)} ₽ фикс.`
    : `Агент: к перевозчику + ${Math.round(m.value)}% наценки.`;
}
function adminCustomerPartyType(o){
  const inn=String((o&&o.customerInn)||'').replace(/\D/g,'');
  if(inn.length===10) return 'legal';
  if(inn.length===12) return 'person';
  const n=String((o&&o.customer)||'').toLowerCase();
  if(/\b(ооо|оао|зао|пао|ао|ип|общество|компания)\b/u.test(n)) return 'legal';
  return 'person';
}
function adminHydrateOrderReqsForDisplay(o){
  if(!o) return o;
  if(typeof applyVehicleTypeDefaultReqs==='function') applyVehicleTypeDefaultReqs(o, true);
  if(!o.reqBodyType&&Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds[0]&&typeof mapVtypeToBodyType==='function'){
    o.reqBodyType=mapVtypeToBodyType(o.vehicleTypeIds[0]);
  }
  if(!(o.reqPayloadTons>0)&&o.cargoWeightKg>0) o.reqPayloadTons=Math.round(o.cargoWeightKg/10)/100;
  if(!(o.cargoVolumeM3>0)&&o.reqLengthM>0&&o.reqWidthM>0&&o.reqHeightM>0){
    o.cargoVolumeM3=Math.round(o.reqLengthM*o.reqWidthM*o.reqHeightM*10)/10;
  }
  return o;
}
function adminVehicleTypeHint(o){
  const ids=Array.isArray(o&&o.vehicleTypeIds)?o.vehicleTypeIds:[];
  const labels=ids.map(id=>typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(id):id).filter(Boolean);
  return labels.length?labels.join(', '):'';
}
function adminCarrierOptionsForOrder(o){
  const sid=typeof orderFormSpaceId==='function'?orderFormSpaceId(o):null;
  const inSpace=c=>!sid||!c||c.spaceId===sid;
  const seen=new Set();
  const out=[];
  const push=c=>{
    if(!c||!c.id||seen.has(c.id)||!inSpace(c)) return;
    seen.add(c.id); out.push(c);
  };
  const own=findCompanyById(o&&o.ownCompanyId);
  if(own&&inSpace(own)) push(own);
  (companiesByRole('carrier')||[]).forEach(push);
  (ownCompanies(o)||[]).forEach(push);
  return out.sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
}
function adminDefaultCarrierId(o){
  if(o&&o.carrierCompanyId) return o.carrierCompanyId;
  if(o&&o.ownCompanyId) return o.ownCompanyId;
  const cur=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  return cur&&cur.id||'';
}
