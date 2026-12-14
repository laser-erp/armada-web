/* Хранилище (store.js): mergeUniqueAddresses, mapVtypeToBodyType, findArmadaCustomerByPhone … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function mergeUniqueAddresses(existing, extra){
  const seen=new Set();
  const out=[];
  [...(existing||[]), ...(Array.isArray(extra)?extra:[extra])].forEach(a=>{
    const s=String(a||'').trim();
    if(!s) return;
    const k=s.toLowerCase();
    if(seen.has(k)) return;
    seen.add(k);
    out.push(s);
  });
  return out;
}
function mapVtypeToBodyType(vtypeId){
  const id=String(vtypeId||'').trim();
  if(!id) return 'board';
  const meta=ATI_BODY_TYPES.find(x=>x.id===id);
  return meta&&meta.mapTo?meta.mapTo:'board';
}
function findArmadaCustomerByPhone(spaceId, phone){
  const ph=typeof formatPhone==='function'?formatPhone(phone||''):String(phone||'').trim();
  if(!ph) return null;
  return (state.companies||[]).find(c=>{
    if(spaceId&&c.spaceId!==spaceId) return false;
    if(!Array.isArray(c.roles)||!c.roles.includes('customer')) return false;
    if(typeof formatPhone==='function'&&formatPhone(c.portalPhone||'')===ph) return true;
    if((c.phones||[]).some(p=>formatPhone(p)===ph)) return true;
    return (c.contacts||[]).some(p=>formatPhone(p.phone||p)===ph);
  })||null;
}
function ensureArmadaCustomerFromLead(lead, armadaCo){
  if(!lead||!armadaCo) return null;
  const spaceId=armadaCo.spaceId||null;
  const phone=lead.phone;
  let co=findArmadaCustomerByPhone(spaceId, phone);
  const loadAddr=lead.loadAddress||'';
  const unloadAddr=lead.unloadAddress||'';
  if(co){
    if(loadAddr) co.loadingAddresses=mergeUniqueAddresses(co.loadingAddresses, loadAddr);
    if(unloadAddr) co.unloadingAddresses=mergeUniqueAddresses(co.unloadingAddresses, unloadAddr);
    if(lead.inn&&!co.inn) co.inn=lead.inn;
    if(!co.spaceId&&spaceId) co.spaceId=spaceId;
    if(!co.portalPhone) co.portalPhone=phone;
    if(lead.contactName){
      const has=(co.contacts||[]).some(p=>String(p.name||'').trim().toLowerCase()===lead.contactName.toLowerCase());
      if(!has){
        co.contacts=(co.contacts||[]).concat([{name:lead.contactName, phone, role:''}]);
      }
    }
    return co;
  }
  co={
    id:uuid(),
    name:lead.company,
    roles:['customer'],
    spaceId,
    inn:lead.inn||'',
    note:lead.source?`С ${lead.source}`:'',
    portalPhone:phone,
    portalEnabled:false,
    portalPin:'',
    loadingAddresses:loadAddr?[loadAddr]:[],
    unloadingAddresses:unloadAddr?[unloadAddr]:[],
    contacts:lead.contactName?[{name:lead.contactName, phone, role:''}]:[],
    phones:[phone],
    vehicles:[],
    drivers:[]
  };
  state.companies=(state.companies||[]).concat([co]);
  state.companies.sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
  if(typeof syncCustomersFromCompanies==='function') syncCustomersFromCompanies();
  return co;
}
function insertPublicTransportOrder(lead, customerCo, armadaCo){
  const spaceId=armadaCo.spaceId||null;
  const spaceAdm=ownerAdminRecordForSpace(spaceId)||(state.admins||[]).find(a=>a.isSuper)||null;
  const seqNo=nextSequentialNumber();
  const now=new Date().toISOString();
  const load=String(lead.loadAddress||'').trim()||'—';
  const unload=String(lead.unloadAddress||'').trim()||load;
  const vtypes=lead.vehicleTypeId?[lead.vehicleTypeId]:[];
  const order={
    id:uuid(),
    sequentialNumber:seqNo,
    dayNumber:1,
    createdAt:now,
    source:'armada_sx',
    customerSubmitted:true,
    publicLeadId:lead.id,
    guestTrackCode:newGuestTrackCode(),
    ownerAdminId:spaceAdm&&spaceAdm.id||null,
    ownerAdminName:spaceAdm&&spaceAdm.name||'',
    spaceId,
    customer:customerCo.name,
    customerId:customerCo.id,
    customerInn:customerCo.inn||'',
    ownCompanyId:armadaCo.id,
    ownCompanyName:armadaCo.name,
    contactName:lead.contactName||lead.company||'',
    contactPhone:lead.phone||'',
    loadingContactName:lead.loadingContactName||lead.contactName||'',
    loadingContactPhone:lead.loadingContactPhone||lead.phone||'',
    unloadingContactName:lead.unloadingContactName||lead.contactName||'',
    unloadingContactPhone:lead.unloadingContactPhone||lead.phone||'',
    cargoDescription:lead.comment||'',
    loadingAddress:load,
    unloadingAddress:unload,
    routePoints:defaultRoutePoints(load, unload, {
      loadingContactName:lead.loadingContactName||lead.contactName||'',
      loadingContactPhone:lead.loadingContactPhone||lead.phone||'',
      unloadingContactName:lead.unloadingContactName||lead.contactName||'',
      unloadingContactPhone:lead.unloadingContactPhone||lead.phone||''
    }),
    vehicleAt:lead.vehicleAt||null,
    vehiclePlate:'—',
    driverName:'Диспетчер',
    driverPercent:0,
    executorType:'logist',
    onExchange:false,
    fulfillment:'logist',
    pricePending:true,
    priceForClient:null,
    reqBodyType:mapVtypeToBodyType(lead.vehicleTypeId),
    vehicleTypeIds:vtypes,
    partnerSpaceId:null,
    transportApp:null
  };
  if(lead.cargoWeightKg>0){
    order.cargoWeightKg=lead.cargoWeightKg;
    order.reqPayloadTons=Math.round(lead.cargoWeightKg/10)/100;
  }
  if(lead.cargoPlaces>0) order.cargoPlaces=lead.cargoPlaces;
  if(lead.cargoVolumeM3>0) order.cargoVolumeM3=lead.cargoVolumeM3;
  if(lead.reqLengthM>0) order.reqLengthM=lead.reqLengthM;
  if(lead.reqWidthM>0) order.reqWidthM=lead.reqWidthM;
  if(lead.reqHeightM>0) order.reqHeightM=lead.reqHeightM;
  applyVehicleTypeDefaultReqs(order, true);
  if(!(order.cargoVolumeM3>0)&&order.reqLengthM>0&&order.reqWidthM>0&&order.reqHeightM>0){
    order.cargoVolumeM3=Math.round(order.reqLengthM*order.reqWidthM*order.reqHeightM*10)/10;
  }
  ensureRoutePoints(order);
  state.orders=state.orders||[];
  state.orders.unshift(order);
  lead.orderId=order.id;
  lead.customerId=customerCo.id;
  lead.spaceId=spaceId;
  lead.logistCompanyId=armadaCo.id;
  lead.logistCompanyName=armadaCo.name;
  return order;
}
function attachArmadaTransportLead(rec){
  if(!rec||rec.kind!=='transport'||rec.orderId) return null;
  const armada=findPublicTransportLogistCompany();
  if(!armada){
    console.warn('Кабинет перевозчика не найден в справочнике — заявка сохранена без заказа');
    return null;
  }
  const customer=ensureArmadaCustomerFromLead(rec, armada);
  if(!customer) return null;
  return insertPublicTransportOrder(rec, customer, armada);
}
function revertArmadaLocalSnapshot(json){
  if(!json) return;
  try{
    const p=JSON.parse(json);
    if(typeof applyPayload==='function') applyPayload(p, {remoteSeq:false});
    if(typeof persistLocalOnly==='function') persistLocalOnly();
  }catch(err){ console.warn('revert local snapshot', err); }
}
