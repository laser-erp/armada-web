/* АРМАДА кабинет водителя — заказы водителя на портале, подписи, открытый заказ, остаток топлива при закрытии. Фаза 7.3 (часть 8): перенос из app.js без изменений. */
function driverDocPhotoGalleryHtml(d, opts){
  if(!d) return '';
  opts=opts||{};
  const items=[
    ['passportPhoto','Паспорт'],
    ['passportRegPhoto','Прописка'],
    ['licensePhotoFront','ВУ лицо'],
    ['licensePhotoBack','ВУ оборот']
  ].map(([k,lbl])=>docPhotoThumbHtml(d[k], lbl)).filter(Boolean);
  if(!items.length) return opts.emptyHint?`<div class="hint">${esc(opts.emptyHint)}</div>`:'';
  return `<div class="doc-photo-gallery">${items.join('')}</div>`;
}

/** Фирма активной сессии водителя. */
function driverSessionCompanyLabel(companyId, driverName){
  if(companyId){
    const co=findCompanyById(companyId);
    if(co&&(co.name||'').trim()) return String(co.name).trim();
  }
  const rec=typeof findDriverRecord==='function'?findDriverRecord(driverName, companyId):null;
  return rec?driverCompanyLabel(rec):'';
}

/** Водителю название заказчика не показываем никогда */
/** Подробности до подтверждения: контакты и груз. Заказчика и цену водителю не показываем. */
function driverPreShiftInfoHtml(o){
  if(!o||typeof orderDriverAckState!=='function') return '';
  const st=orderDriverAckState(o);
  if(st!=='pending'&&st!=='confirmed') return '';
  const rows=[];
  const add=(label,name,phone)=>{
    if(!name&&!phone) return;
    const ph=phone?formatPhone(phone):'';
    rows.push(`<div class="meta"><b>${esc(label)}:</b> ${esc(name||'')}${ph?' · '+esc(ph):''}</div>`);
  };
  add('Погрузка',o.loadingContactName,o.loadingContactPhone);
  add('Выгрузка',o.unloadingContactName,o.unloadingContactPhone);
  let cargo=String(o.cargoDescription||'').trim();
  const req=String(o.requirements||'').trim();
  if(req&&!cargo.includes('Требования:')) cargo=(cargo?cargo+'\n':'')+'Требования: '+req;
  if(cargo) rows.push(`<div class="meta"><b>Груз:</b> ${esc(cargo).replace(/\n/g,'<br>')}</div>`);
  if(!rows.length) return '';
  return `<div class="hint"><b>Информация до выезда</b></div>${rows.join('')}`;
}
function driverContactLine(o){
  if(!driverMaySeeContact(o)) return '';
  const parts=[];
  if(o.contactName) parts.push(o.contactName);
  const ph=formatPhone(o.contactPhone||'');
  if(ph) parts.push(ph);
  return parts.join(' · ');
}

function timeNow(){ return new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}); }

function driverPortalOrders(name){
  const who=name||DRIVER;
  if(!who) return [];
  return (state.orders||[]).filter(o=>driverPortalOrderEligible(o, who));
}

function driverHistUniqueOrderCount(days){
  const ids=new Set();
  (days||[]).forEach(d=>{
    (d.orders||[]).forEach(o=>{
      if(driverHistoryDisplayEligible(o)) ids.add(o.id);
    });
  });
  return ids.size;
}

/** Есть заказ, который блокирует новый старт (в пути или в работе) */
function hasOpenOrder(){ return !!(inProgressOrder()||enRouteOrder()); }

function orderTransportDocModeLabel(o){
  return orderTransportDocMode(o)==='paper_tn'?'Бумажная ТН':'ЭТрН';
}

/** Текущий заказ на закрытии (не путать с «зомби» незакрытым №1). */
function openOrder(){ return orderBeingClosed(); }

function orderTimesText(o){
  if(!o) return '';
  recomputeOrderTimes(o);
  return `Время: до заказа ${formatDurationMin(o.timeToOrderMin)} · с грузом ${formatDurationMin(o.timeLoadedMin)} · до стоянки ${formatDurationMin(o.timeToParkingMin)} · всего ${formatDurationMin(o.timeTotalMin)}`;
}

function applyFuelRemainingOnClose(order, shift, refillLiters){
  // ЕТО fuelLiters — утренний остаток, не затираем. Текущий остаток — fuelRemainingLiters.
  const etoFuel=shift&&shift.fuelLiters!=null?shift.fuelLiters:null;
  const running=shift&&shift.fuelRemainingLiters!=null?shift.fuelRemainingLiters:etoFuel;
  const before=resolveFuelRemainingBefore(order.vehiclePlate, order.id, running);
  const km=tripKmForFuel(order);
  const cons=vehicle(order.vehiclePlate, order.ownCompanyId).consumptionPer100Km;
  const after=computeFuelRemainingAfter(before, km, cons, refillLiters);
  order.fuelRemainingLiters=(after!=null)?after:null;
  if(after!=null && shift) shift.fuelRemainingLiters=after;
  return {before, after, km, used:(before!=null && km!=null)?round2(km*cons/100):null};
}
