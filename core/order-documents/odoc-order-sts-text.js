/* Функции из order-documents.js (orderStsText, displayRuVehiclePlate, orderVehiclePlate, syncOrderDriverVehicleDocs …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */
function orderStsText(o){
  const s=String(o.vehicleStsSeries||'').trim();
  const n=String(o.vehicleStsNumber||'').trim();
  if(s||n) return [s,n].filter(Boolean).join(' ');
  const veh=typeof fleetVehicleForOrder==='function'?fleetVehicleForOrder(o):null;
  if(!veh) return '';
  return [String(veh.stsSeries||'').trim(), String(veh.stsNumber||'').trim()].filter(Boolean).join(' ');
}
function displayRuVehiclePlate(raw){
  const s=String(raw||'').trim();
  if(!s||s==='—') return s;
  const api=typeof globalThis!=='undefined'?globalThis.armadaPlateRu:null;
  if(api&&typeof api.formatRuPlateDisplay==='function') return api.formatRuPlateDisplay(s);
  return s;
}
function orderVehiclePlate(o){
  const plate=String((o.transportApp&&o.transportApp.vehiclePlate)||o.vehiclePlate||'').trim();
  if(plate&&plate!=='—') return displayRuVehiclePlate(plate);
  const veh=typeof fleetVehicleForOrder==='function'?fleetVehicleForOrder(o):null;
  return veh&&veh.plate?displayRuVehiclePlate(veh.plate):'';
}
function syncOrderDriverVehicleDocs(o){
  if(!o||!orderHasDriverVehicleAssigned(o)) return false;
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  const drv=driverRecordForOrder(o, firmId);
  const veh=typeof fleetVehicleForOrder==='function'?fleetVehicleForOrder(o):null;
  let changed=false;
  const set=(k,v)=>{
    const val=String(v||'').trim();
    if(val && o[k]!==val){ o[k]=val; changed=true; }
    else if(!val && o[k]){ o[k]=''; changed=true; }
  };
  if(drv){
    set('driverPassportSeries', drv.passportSeries);
    set('driverPassportNumber', drv.passportNumber);
    set('driverPassportIssuedBy', drv.passportIssuedBy);
    set('driverPassportIssuedAt', drv.passportIssuedAt);
    set('driverLicenseNo', drv.licenseNo);
    set('driverLicenseIssuedAt', drv.licenseIssuedAt);
    // №124 (Евгений 27.10): фото документов водителя в заявку НЕ копируем — логист смотрит в профиле водителя,
    // заказчику — ссылка/e-mail. Поля фото не трогаем вовсе (очистка давала «изменено» → лишние PATCH логиста,
    // которые затирали рейс водителя); base64 из общей записи убирает сервер (order-doc-photos-strip).
  }
  if(veh){
    set('vehicleStsSeries', veh.stsSeries);
    set('vehicleStsNumber', veh.stsNumber);
    const stsPhoto=docPhotoOrNull(veh.stsPhoto);
    if(stsPhoto && o.vehicleStsPhoto!==stsPhoto){ o.vehicleStsPhoto=stsPhoto; changed=true; }
    else if(!stsPhoto && o.vehicleStsPhoto){ o.vehicleStsPhoto=null; changed=true; }
    const plate=String(veh.plate||'').trim();
    if(plate && o.vehiclePlate!==plate){ o.vehiclePlate=plate; changed=true; }
  }
  if(o.transportApp){
    o.transportApp.driverName=String(o.driverName||'').trim();
    o.transportApp.driverPhone=typeof orderDriverPhone==='function'?orderDriverPhone(o)||'':'';
    o.transportApp.driverPassportSeries=o.driverPassportSeries||'';
    o.transportApp.driverPassportNumber=o.driverPassportNumber||'';
    o.transportApp.driverLicenseNo=o.driverLicenseNo||'';
    o.transportApp.vehicleStsSeries=o.vehicleStsSeries||'';
    o.transportApp.vehicleStsNumber=o.vehicleStsNumber||'';
    o.transportApp.vehiclePlate=o.vehiclePlate||'';
    o.transportApp.route=typeof routeText==='function'?routeText(o)||'':'';
    o.transportApp.orderSequentialNumber=o.sequentialNumber;
  }
  return changed;
}
function orderDocDriverName(o){
  if(!o) return '—';
  if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)) return String(o.driverName||'').trim()||'—';
  const app=o.transportApp;
  return (app&&app.driverName)||o.driverName||'—';
}
function orderDocVehiclePlate(o){
  if(!o) return '—';
  if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)) return orderVehiclePlate(o)||displayRuVehiclePlate(o.vehiclePlate)||'—';
  const app=o.transportApp;
  const raw=(app&&app.vehiclePlate)||o.vehiclePlate||'—';
  return raw==='—'?raw:displayRuVehiclePlate(raw);
}
function orderVehicleSpecLine(o){
  const plate=(o.transportApp&&o.transportApp.vehiclePlate)||o.vehiclePlate||'';
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  const veh=(state.vehicles||[]).find(v=>v.plate===plate && (!firmId||v.companyId===firmId))
    ||(state.vehicles||[]).find(v=>v.plate===plate);
  if(!veh) return '';
  const bits=[];
  if(veh.makeModel) bits.push(veh.makeModel);
  if(typeof vehicleSpecText==='function'){
    const spec=vehicleSpecText(veh);
    if(spec) bits.push(spec);
  }
  return bits.join(' · ');
}
function orderShipperParty(o){
  if(!o) return {name:'—', inn:'', address:'', phone:''};
  if(o.shipperSameAsCustomer!==false){
    const customer=resolveParty(o.customerId, o.customer, o.spaceId);
    return {
      name:customer.name,
      inn:customer.inn||String(o.customerInn||'').trim(),
      address:customer.address||'',
      phone:formatPhone(o.contactPhone||'')||''
    };
  }
  const co=o.shipperInn?findCompanyByName(o.shipperName):null;
  return {
    name:String(o.shipperName||'').trim()||'—',
    inn:String(o.shipperInn||'').trim()||(co&&co.inn)||'',
    address:(co&&co.address)||String(o.shipperAddress||'').trim(),
    phone:formatPhone(o.shipperPhone||'')||''
  };
}
function orderConsigneeParty(o){
  if(!o) return {name:'—', inn:'', phone:''};
  let name=String(o.consigneeName||'').trim()||String(o.unloadingContactName||'').trim();
  let inn=String(o.consigneeInn||'').trim();
  let phone=formatPhone(o.consigneePhone||o.unloadingContactPhone||'')||'';
  if(!name){
    const customerCo=findCompanyById(o.customerId);
    const customer=resolveParty(o.customerId, o.customer, o.spaceId);
    name=customer.name||String(o.customer||'').trim();
    if(!inn) inn=String(o.customerInn||'').trim()||(customerCo&&customerCo.inn||'');
    if(!phone) phone=formatPhone(o.contactPhone||'')||'';
  }
  return {
    name:name||'—',
    inn,
    phone
  };
}
function partyLinesWithPhoneHtml(p, phone, extra){
  const ph=phone||'';
  const tail=extra?`<div class="muted">${esc(extra)}</div>`:'';
  const phoneLine=ph?`<div class="muted">Тел.: ${esc(ph)}</div>`:'';
  return `${partyLinesHtml(p)}${phoneLine}${tail}`;
}
function orderCargoWeightText(o){
  if(!o) return '';
  const mass=typeof formatOrderCargoMassDisplay==='function'?formatOrderCargoMassDisplay(o):'';
  if(mass) return mass;
  if(+o.reqPayloadTons>0 && !(o.source==='armada_sx'||o.customerSubmitted||o.publicLeadId)){
    return `${formatCargoWeightTonsRu(o.reqPayloadTons)} (ориентир по грузоподъёмности)`;
  }
  return '';
}
function orderCargoDocHtml(o){
  if(!o) return '<p class="muted">Не указан</p>';
  if(Array.isArray(o.cargoItems)&&o.cargoItems.length){
    return o.cargoItems.map((it,i)=>{
      const lines=[];
      lines.push(`<p><strong>${o.cargoItems.length>1?`${i+1}. `:''}${esc(it.text||'—')}</strong></p>`);
      const weight=it.weightValue?(it.weightUnit==='kg'?formatCargoWeightKgRu(it.weightValue):formatCargoWeightTonsRu(it.weightValue)):'';
      if(weight) lines.push(`<p>Масса: <strong>${esc(weight)}</strong></p>`);
      if([it.reqLengthM,it.reqWidthM,it.reqHeightM].some(x=>x>0)){
        const dims=[it.reqLengthM,it.reqWidthM,it.reqHeightM].filter(x=>x>0).map(x=>`${x} м`).join(' × ');
        if(dims) lines.push(`<p>Габариты: <strong>${esc(dims)}</strong></p>`);
      }
      if(it.places>0) lines.push(`<p>Мест: <strong>${esc(it.places)}</strong></p>`);
      if(it.volume>0) lines.push(`<p>Объём: <strong>${esc(it.volume)} м³</strong></p>`);
      return lines.join('');
    }).join('');
  }
  const lines=[];
  const kind=o.cargoKind&&typeof cargoKindLabel==='function'?cargoKindLabel(o.cargoKind):o.cargoKind;
  if(kind) lines.push(`Вид груза: <strong>${esc(kind)}</strong>`);
  if(o.cargoDescription) lines.push(`Описание: ${esc(o.cargoDescription)}`);
  const weight=orderCargoWeightText(o);
  if(weight) lines.push(`Масса: <strong>${esc(weight)}</strong>`);
  if(o.cargoPlaces>0) lines.push(`Количество мест: <strong>${esc(o.cargoPlaces)}</strong>`);
  if(o.cargoVolumeM3>0){
    const vol=typeof formatVolumeM3Ru==='function'?formatVolumeM3Ru(o.cargoVolumeM3):`${String(o.cargoVolumeM3).replace('.', ',')} м³`;
    const tag=o.cargoVolumeFromBody?' (объём кузова)':'';
    lines.push(`Объём: <strong>${esc(vol)}</strong>${tag}`);
  }
  if([o.reqLengthM,o.reqWidthM,o.reqHeightM].some(x=>x>0)){
    const dims=[o.reqLengthM,o.reqWidthM,o.reqHeightM].filter(x=>x>0).map(x=>typeof formatCargoDimRuM==='function'?formatCargoDimRuM(x):`${x} м`).join(' × ');
    if(dims) lines.push(`Габариты груза: ${esc(dims)}`);
  }
  if(o.cargoPackaging&&typeof custPackagingLabel==='function'){
    lines.push(`Упаковка: ${esc(custPackagingLabel(o.cargoPackaging))}`);
  }
  if(o.cargoFragile) lines.push('Отметка: хрупкий груз');
  const temp=typeof orderTempRangeText==='function'?orderTempRangeText(o):'';
  if(temp) lines.push(`Температурный режим: ${esc(temp)}`);
  return lines.length?lines.map(l=>`<p>${l}</p>`).join(''):'<p class="muted">Не указан</p>';
}
