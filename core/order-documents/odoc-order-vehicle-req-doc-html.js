/* Функции из order-documents.js (orderVehicleReqDocHtml, orderTransportAppDocIntro, orderDefaultPaymentTerms, orderPaymentDocLines …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */
function orderVehicleReqDocHtml(o){
  if(!o) return '<p class="muted">Не указаны</p>';
  const bits=[];
  if(o.tripMode&&typeof tripModeLabel==='function') bits.push(tripModeLabel(o.tripMode));
  const vtLabels=Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds.length
    ?o.vehicleTypeIds.map(id=>typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(id):id).filter(Boolean)
    :[];
  if(vtLabels.length) bits.push(vtLabels.join(', '));
  else if(o.reqBodyType&&typeof bodyTypeLabel==='function') bits.push(bodyTypeLabel(o.reqBodyType)||o.reqBodyType);
  if(Array.isArray(o.loadingMethods)&&o.loadingMethods.length){
    bits.push('загр.: '+o.loadingMethods.map(id=>typeof custLoadMethodLabel==='function'?custLoadMethodLabel(id):id).join(', '));
  }
  if(Array.isArray(o.unloadingMethods)&&o.unloadingMethods.length){
    bits.push('выгр.: '+o.unloadingMethods.map(id=>typeof custUnloadMethodLabel==='function'?custUnloadMethodLabel(id):id).join(', '));
  }
  if(o.reqPayloadTons>0) bits.push('грузоподъёмность ТС '+formatCargoWeightTonsRu(o.reqPayloadTons, {fromMin:true}));
  if(o.routeKm>0) bits.push('~'+o.routeKm+' км');
  if([o.reqLengthM,o.reqWidthM,o.reqHeightM].every(x=>x>0)){
    bits.push(`кузов ≥ ${o.reqLengthM}×${o.reqWidthM}×${o.reqHeightM} м`);
  }else{
    if(o.reqLengthM>0) bits.push('Д≥'+o.reqLengthM+' м');
    if(o.reqWidthM>0) bits.push('Ш≥'+o.reqWidthM+' м');
    if(o.reqHeightM>0) bits.push('В≥'+o.reqHeightM+' м');
  }
  return bits.length?`<p>${esc(bits.join(' · '))}</p>`:'<p class="muted">Не указаны</p>';
}
function orderTransportAppDocIntro(o, app){
  if(app&&app.signedAt) return `Подписан в системе: ${dateTime(app.signedAt)}`;
  const st=o&&o.docs&&o.docs.transportApp&&o.docs.transportApp.status;
  if(st==='ready'||st==='sent'||st==='signed') return 'Договор‑заявка по данным заказа';
  return 'Черновик договора‑заявки по данным заказа';
}
function orderDefaultPaymentTerms(o){
  if(!o) return '';
  if(String(o.paymentTerms||'').trim()) return String(o.paymentTerms).trim();
  if(o.paymentForm==='withVat'||o.paymentForm==='withoutVat'){
    return 'Оплата по счёту в течение 5 банковских дней с даты подписания акта выполненных работ.';
  }
  return 'Оплата наличными по факту выполнения перевозки, если иное не согласовано сторонами.';
}
function orderPaymentDocLines(o){
  const parts=[orderDocMoneyLine(o), orderDocMoneyBreakdownLine(o)];
  const terms=orderDefaultPaymentTerms(o);
  if(terms) parts.push(terms);
  return parts.join(' ');
}
function orderTransportDeadlineLine(o){
  if(!o) return '';
  if(String(o.transportDeadline||'').trim()) return String(o.transportDeadline).trim();
  const fin=typeof financeForOrder==='function'?financeForOrder(o):null;
  const free=o.freeAt||(o.vehicleAt&&typeof computeFreeAt==='function'?computeFreeAt(o.vehicleAt,o,fin):null);
  if(free&&typeof dateTime==='function') return `Ориентир завершения перевозки: ${dateTime(free)}`;
  return '';
}
function orderDocRouteRowsDetailed(o){
  const pts=ensureRoutePoints(o)||[];
  if(!pts.length) return orderDocRouteRows(o);
  const loadInn=String(o.loadingOwnerInn||'').trim();
  return pts.map((p,i)=>{
    const note=[];
    if(p.kind==='loading'&&loadInn) note.push('ИНН владельца объекта: '+loadInn);
    if(p.kind==='loading'&&(o.loadingContactName||o.loadingContactPhone)){
      note.push([o.loadingContactName, formatPhone(o.loadingContactPhone||'')].filter(Boolean).join(', '));
    }
    if(p.kind==='unloading'&&(o.unloadingContactName||o.unloadingContactPhone)){
      note.push([o.unloadingContactName, formatPhone(o.unloadingContactPhone||'')].filter(Boolean).join(', '));
    }
    const addr=p.address||'—';
    const extra=note.length?`<div class="muted">${esc(note.join(' · '))}</div>`:'';
    return `<tr><td>${i+1}. ${esc(kindTitle(p.kind))}</td><td>${esc(addr)}${extra}</td></tr>`;
  }).join('');
}
function orderCarrierResponsibleLine(o){
  if(!o) return '';
  const name=String(o.carrierResponsibleName||o.ownerAdminName||'').trim();
  const phone=formatPhone(o.carrierResponsiblePhone||'');
  if(!name&&!phone) return '';
  return [name, phone?`☎ ${phone}`:''].filter(Boolean).join(' · ');
}
function orderDocSignBlock(o, leftTitle, rightTitle, leftName, rightName){
  return `<div class="sign">
    <div>${esc(leftTitle)}: _______________ / ${esc(leftName||'_______________')}</div>
    <div>${esc(rightTitle)}: _______________ / ${esc(rightName||'_______________')}</div>
  </div>`;
}
function orderPartyPlain(p, phone){
  if(!p) return '—';
  return [p.name, p.inn?`ИНН ${p.inn}`:'', p.address, phone||p.phone?`тел. ${phone||p.phone}`:''].filter(Boolean).join(', ')||'—';
}
function orderCargoPlain(o){
  if(!o) return '—';
  const bits=[];
  const kind=o.cargoKind&&typeof cargoKindLabel==='function'?cargoKindLabel(o.cargoKind):o.cargoKind;
  if(kind) bits.push(kind);
  if(o.cargoDescription){
    const desc=String(o.cargoDescription).trim();
    const dupKind=kind&&desc.toLowerCase()===String(kind).toLowerCase();
    const dupVtype=Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds.some(id=>{
      const lbl=typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(id):id;
      return lbl&&desc.toLowerCase()===String(lbl).toLowerCase();
    });
    if(!dupKind&&!dupVtype) bits.push(desc);
  }
  const weight=orderCargoWeightText(o);
  if(weight) bits.push('масса '+weight);
  if(o.cargoPlaces>0) bits.push(o.cargoPlaces+' мест');
  if(o.cargoVolumeM3>0){
    const vol=typeof formatVolumeM3Ru==='function'?formatVolumeM3Ru(o.cargoVolumeM3):`${String(o.cargoVolumeM3).replace('.', ',')} м³`;
    bits.push(vol+(o.cargoVolumeFromBody?' (объём кузова)':''));
  }
  const temp=typeof orderTempRangeText==='function'?orderTempRangeText(o):'';
  if(temp) bits.push('темп. '+temp);
  return bits.length?bits.join('; '):'—';
}
function orderVehicleReqPlain(o){
  const html=orderVehicleReqDocHtml(o);
  return html.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim()||'—';
}
function orderDriverDetailLines(o){
  const driver=orderDocDriverName(o);
  const plate=orderDocVehiclePlate(o);
  const phone=orderDriverPhone(o)||(o.transportApp&&o.transportApp.driverPhone)||'';
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  const license=orderLicenseNo(o);
  const licenseIssued=String(o.driverLicenseIssuedAt||'').trim()
    ||((driverRecordForOrder(o, firmId)||{}).licenseIssuedAt||'');
  const passport=orderPassportText(o);
  const passportIssued=formatPassportIssuedText(o)
    ||formatPassportIssuedText(driverRecordForOrder(o, firmId));
  const sts=orderStsText(o);
  const plateNo=orderVehiclePlate(o)||plate;
  const spec=orderVehicleSpecLine(o);
  let html=`Водитель: <strong>${esc(driver)}</strong>`;
  if(phone) html+=` · ☎ ${esc(phone)}`;
  if(passport) html+=`<br>Паспорт: <strong>${esc(passport)}</strong>${passportIssued?` · ${esc(passportIssued)}`:''}`;
  if(license) html+=`<br>Водительское удостоверение: <strong>${esc(license)}</strong>${licenseIssued?` · выдано ${esc(licenseIssued)}`:''}`;
  html+=`<br>Гос.номер ТС: <strong>${esc(plateNo||'—')}</strong>`;
  if(spec) html+=` · ${esc(spec)}`;
  if(sts) html+=`<br>СТС: <strong>${esc(sts)}</strong>`;
  return html;
}
