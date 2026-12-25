/* Функции из order-documents.js (docStatusLabel, ensureOrderDocs, paymentFormLabel, resolveParty …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */

function docStatusLabel(st){
  return (DOC_STATUSES.find(x=>x.id===st)||{}).label||'Черновик';
}
function ensureOrderDocs(o){
  if(!o) return {};
  if(!o.docs || typeof o.docs!=='object') o.docs={};
  DOC_KINDS.forEach(k=>{
    const cur=o.docs[k.id];
    if(!cur || typeof cur!=='object'){
      o.docs[k.id]={status:'draft', updatedAt:null};
    } else {
      if(!DOC_STATUSES.some(s=>s.id===cur.status)) cur.status='draft';
      if(cur.updatedAt==null) cur.updatedAt=null;
    }
  });
  return o.docs;
}
function paymentFormLabel(o){
  if(!o) return 'наличные';
  if(o.paymentForm==='withVat') return 'с НДС';
  if(o.paymentForm==='withoutVat') return 'без НДС';
  return 'наличные';
}
function resolveParty(companyId, companyName, spaceId){
  let co=findCompanyById(companyId)||findCompanyByName(companyName)||null;
  let sp=spaceId?findSpaceById(spaceId):null;
  if(!sp && co && co.spaceId) sp=findSpaceById(co.spaceId);
  const name=(co&&co.name)||(sp&&sp.name)||companyName||'—';
  const innFromCo=co?String(co.inn||'').trim():'';
  // Реквизиты кабинета — только своей фирме кабинета (или когда карточки нет). Заказчик-контрагент лежит в кабинете
  // перевозчика и получал его КПП/ОГРН/адрес (БАГИ №139, акт 28.10: у «QA Заказчик ЭТрН» КПП и ОГРН «Армады»).
  const spFallback=!co||!!(sp&&(sp.ownCompanyId===co.id||(typeof companyHasRole==='function'&&companyHasRole(co,'own'))));
  const spv=(k)=>spFallback&&sp?(sp[k]||''):'';
  return {
    name,
    inn:innFromCo||(!co&&(sp&&sp.inn)||''),
    kpp:(co&&co.kpp)||spv('kpp'),
    ogrn:(co&&co.ogrn)||spv('ogrn'),
    address:(co&&co.address)||spv('address'),
    // банковские реквизиты стороны (Евгений 28.10: «в акте реквизиты обеих сторон») — из карточки фирмы
    bank:co&&typeof companyBankDetails==='function'?companyBankDetails(co):(spFallback&&sp&&typeof companyBankDetails==='function'?companyBankDetails(sp):null)
  };
}
/** Чего не хватает в реквизитах стороны (подсказка логисту на экране, не печатается). */
function partyMissingRequisites(p){
  const miss=[];
  const inn=String(p&&p.inn||'').replace(/\D/g,'');
  if(!inn) miss.push('ИНН');
  if(inn.length===10&&!p.kpp) miss.push('КПП');
  if(!p||!p.address) miss.push('адрес');
  const b=p&&p.bank;
  if(!b||!b.bankAccount||!b.bankBik) miss.push('банк (р/с, БИК)');
  return miss;
}
function partyLinesHtml(p){
  const bits=[];
  if(p.inn) bits.push(`ИНН ${esc(p.inn)}`);
  if(p.kpp) bits.push(`КПП ${esc(p.kpp)}`);
  if(p.ogrn) bits.push(`ОГРН ${esc(p.ogrn)}`);
  const req=bits.length?`<div class="muted">${bits.join(' · ')}</div>`:'';
  const addr=p.address?`<div class="muted">${esc(p.address)}</div>`:'';
  const b=p.bank||{};
  const bankBits=[b.bankAccount?`р/с ${esc(b.bankAccount)}`:'', b.bankName?esc(b.bankName):'', b.bankBik?`БИК ${esc(b.bankBik)}`:'', b.bankCorrAccount?`к/с ${esc(b.bankCorrAccount)}`:''].filter(Boolean);
  const bank=bankBits.length?`<div class="muted">${bankBits.join(' · ')}</div>`:'';
  const miss=p.name&&p.name!=='—'?partyMissingRequisites(p):[];
  const warn=miss.length?`<div class="party-missing print-toolbar" style="color:#b45309;font-size:12px">Нет в карточке фирмы: ${esc(miss.join(', '))} — заполните перед подписанием</div>`:'';
  return `<div class="party"><strong>${esc(p.name||'—')}</strong>${req}${addr}${bank}${warn}</div>`;
}
/** Сумма для заказчика на бланке (не цена перевозчику). */
function orderDocCustomerAmount(o){
  if(!o) return null;
  if(+o.priceForClient>0) return Math.round(typeof orderClientPayable==='function'?orderClientPayable(o):+o.priceForClient);
  if(o.pricePending) return null;
  const legacy=typeof clientRate==='function'?clientRate(o):null;
  if(legacy!=null&&+legacy>0) return Math.round(+legacy);
  return null;
}
function orderDocTariffBasisText(o){
  const fin=typeof financeForOrder==='function'?financeForOrder(o):null;
  if(!fin) return '';
  const bits=[];
  bits.push(`мин. ${fin.minWorkHours??4} ч работы + ${fin.podachaHours??1} ч подачи`);
  if(fin.cityKmThreshold>0) bits.push(`в пакете до ${fin.cityKmThreshold} км`);
  if(fin.defaultRatePerKmCash>0) bits.push(`сверх пакета ${fmt(fin.defaultRatePerKmCash)} ₽/км (нал)`);
  if(fin.defaultRatePerHourWork>0) bits.push(`${fmt(fin.defaultRatePerHourWork)} ₽/ч`);
  if(o.tripMode==='intercity') bits.push('межгород');
  else bits.push('город');
  if(o.routeKm>0) bits.push(`≈ ${o.routeKm} км`);
  const vtLabels=Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds.length
    ?o.vehicleTypeIds.map(id=>typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(id):id).filter(Boolean)
    :[];
  if(vtLabels.length) bits.push(vtLabels.join(', '));
  else if(o.reqBodyType&&typeof bodyTypeLabel==='function'){
    const body=bodyTypeLabel(o.reqBodyType);
    if(body) bits.push(`ТС: ${body}`);
  }
  return bits.join(' · ');
}
function orderDocTariffCalcText(o){
  if(typeof suggestCustomerOrderPrice!=='function') return '';
  const quote=suggestCustomerOrderPrice(Object.assign({}, o, {fulfillment:o.fulfillment||'direct'}));
  return quote&&quote.summary?String(quote.summary).trim():'';
}
function orderDocMoneyLine(o){
  const amount=orderDocCustomerAmount(o);
  const form=paymentFormLabel(o);
  if(amount==null){
    return o&&o.pricePending
      ? `Форма оплаты: ${form}. Стоимость для заказчика уточняется.`
      : `Форма оплаты: ${form}. Стоимость для заказчика не указана.`;
  }
  return `Стоимость перевозки для заказчика: ${fmt(amount)} ₽ (${form}).`;
}
function orderDocMoneyBreakdownLine(o){
  const calc=orderDocTariffCalcText(o);
  if(calc&&(/Стоимость уточняется|Нет ставки|тарифMissing/i.test(calc))) return 'Стоимость уточняется.';
  const basis=orderDocTariffBasisText(o);
  let s='В указанную сумму входит перевозка по тарифу перевозчика';
  if(basis) s+=` (${basis})`;
  s+='.';
  if(calc) s+=` Состав: ${calc}.`;
  return s;
}
/** Сумма перевозчику — только на бланке договор‑заявки для перевозчика. */
function orderDocCarrierAmount(o){
  if(!o) return null;
  if(+o.priceForCarrier>0) return Math.round(+o.priceForCarrier);
  if(typeof suggestCustomerOrderPrice!=='function') return null;
  const quote=suggestCustomerOrderPrice(Object.assign({}, o, {fulfillment:o.fulfillment||'direct'}));
  if(!quote) return null;
  let base=typeof customerCarrierBaseCash==='function'?customerCarrierBaseCash(quote):null;
  if(!(base>0)&&quote.minimumCash>0) base=quote.minimumCash;
  return base>0?Math.round(base):null;
}
function orderDocMoneyLineCarrier(o){
  const amount=orderDocCarrierAmount(o);
  const form=paymentFormLabel(o);
  if(amount==null) return `Форма оплаты: ${form}. Вознаграждение перевозчика не указано.`;
  return `Вознаграждение перевозчика: ${fmt(amount)} ₽ (${form}).`;
}
function orderDocMoneyBreakdownLineCarrier(o){
  const calc=orderDocTariffCalcText(o);
  if(calc&&(/Стоимость уточняется|Нет ставки|тарифMissing/i.test(calc))) return 'Стоимость уточняется.';
  const basis=orderDocTariffBasisText(o);
  let s='Расчёт по тарифу перевозчика';
  if(basis) s+=` (${basis})`;
  s+='.';
  if(calc) s+=` Состав: ${calc}.`;
  return s;
}
function orderPaymentDocLinesForAudience(o, audience){
  const forCarrier=audience==='carrier';
  if(forCarrier){
    const parts=[orderDocMoneyLineCarrier(o), orderDocMoneyBreakdownLineCarrier(o)];
    const terms=orderDefaultPaymentTerms(o);
    if(terms) parts.push(terms);
    return parts.join(' ');
  }
  return orderPaymentDocLines(o);
}
function orderDocRouteRows(o){
  const pts=ensureRoutePoints(o)||[];
  if(!pts.length) return `<tr><td colspan="2">${esc(routeText(o)||'—')}</td></tr>`;
  return pts.map((p,i)=>`<tr><td>${i+1}. ${esc(kindTitle(p.kind))}</td><td>${esc(p.address||'—')}</td></tr>`).join('');
}
function driverRecordForOrder(o, firmId){
  if(!o) return null;
  const id=String(o.driverId||o.ownFleetDriverId||'').trim();
  if(id){
    const list=(typeof state!=='undefined'&&state.drivers)||[];
    const byId=list.find(d=>d&&String(d.id)===id);
    if(byId) return byId;
    if(typeof findDriverRecordById==='function'){
      const r=findDriverRecordById(id, firmId);
      if(r) return r;
    }
  }
  return typeof findDriverRecord==='function'?findDriverRecord(o.driverName, firmId):null;
}
function driverLicenseNo(name, companyId){
  const rec=typeof findDriverRecord==='function'?findDriverRecord(name, companyId):null;
  return rec&&rec.licenseNo?String(rec.licenseNo).trim():'';
}
function orderPassportText(o){
  const pass=formatPassportText(o);
  if(pass) return pass;
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  return formatPassportText(driverRecordForOrder(o, firmId));
}
function orderLicenseNo(o){
  const v=String(o.driverLicenseNo||'').trim();
  if(v) return v;
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  return driverLicenseNo(o.driverName, firmId);
}
