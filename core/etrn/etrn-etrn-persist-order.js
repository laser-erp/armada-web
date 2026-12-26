/* Функции из etrn.js (etrnPersistOrder, etrnTitulLabel, etrnTitulWhenHint, etrnT1KepHintHtml …) — перенесено без изменений, фаза 7.4. Грузится ДО etrn.js. */
function etrnPersistOrder(orderOrId){
  const oid=orderOrId&&typeof orderOrId==='object'?orderOrId.id:orderOrId;
  if(typeof persistLocalOnly==='function') persistLocalOnly();
  if(oid&&typeof persistOrderEtrnImmediate==='function'){
    persistOrderEtrnImmediate(oid).catch(()=>{});
    return;
  }
  if(typeof persist==='function') persist();
}
function etrnTitulLabel(key){
  const m={
    t1:'Т1 · грузоотправитель',
    t2:'Т2 · перевозчик (приём)',
    t3:'Т3 · грузополучатель',
    t4:'Т4 · перевозчик (подтверждение доставки)'
  };
  return m[key]||key;
}
function etrnTitulWhenHint(key){
  const m={
    t1:'до выезда с грузом · грузоотправитель',
    t2:'на погрузке · перевозчик / водитель (приём груза)',
    t3:'на выгрузке · грузополучатель',
    t4:'на выгрузке · перевозчик / водитель (подтверждение доставки)'
  };
  return m[key]||'';
}
/** Не юр.консультация: T1 в ЭТрН ≠ бумажная ТН и ≠ НЭП по ссылке. */
function etrnT1KepHintHtml(compact){
  const t=compact
    ? 'T1 в ЭТрН — только КЭП грузоотправителя. Без КЭП — бумажная накладная на погрузке; кнопка в приложении без КЭП юридически не заменяет ЭТрН.'
    : 'Подпись T1 в электронной ЭТрН — усиленной подписью (КЭП) грузоотправителя через оператора. Если у грузоотправителя нет КЭП, на погрузке оформляют бумажную транспортную накладную; ссылка в приложении не заменяет бумагу и не считается «электронным бланком с НЭП».';
  return `<p class="hint etrn-t1-kep-hint">${t}</p>`;
}
/** Черновик / sandbox: оператор ЭДО на сервере не участвует или etrn помечен sandbox. */
function orderEtrnTestMode(o){
  if(!o||!o.etrn) return true;
  if(o.etrn.sandbox===false) return false;
  return true;
}
function customerEtrnT1TestModeBadgeHtml(){
  return '<span class="cust-etrn-t1-mode">Тестовый режим</span>';
}
function customerEtrnKepActive(){
  if(typeof getEpdSignProfile!=='function'||typeof currentCustomer==='undefined'||!currentCustomer) return false;
  const prof=getEpdSignProfile('customer', currentCustomer.companyId);
  return !!(prof&&prof.status==='active');
}
function customerEtrnT1RequiresLiveKep(o){
  return !!(o&&o.etrn&&o.etrn.sandbox===false);
}
function customerEtrnT1KepActionsHtml(){
  const parts=[];
  parts.push('<button type="button" class="secondary cust-etrn-t1-letter" data-letter-tpl="signCustomer">Письмо оператору</button>');
  if(typeof openEpdSignUp==='function'){
    const eid=(typeof currentCustomer!=='undefined'&&currentCustomer&&currentCustomer.companyId)||'';
    parts.push(`<button type="button" class="secondary cust-etrn-t1-kep-issue" data-entity-id="${esc(eid)}">Выпустить КЭП</button>`);
  }
  return `<div class="cust-etrn-t1-actions">${parts.join('')}</div>`;
}
function etrnTitulStatusLabel(st){
  if(st==='signed') return 'подписан';
  if(st==='error') return 'ошибка';
  return 'ожидает';
}
function orderEtrnEligible(o){
  if(!o || o.cancelledAt || looksClosedOrder(o)) return false;
  if(typeof orderEtrnRequiredForTrip==='function'&&!orderEtrnRequiredForTrip(o)) return false;
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return false;
  if(typeof orderHasDriverVehicleAssigned==='function') return orderHasDriverVehicleAssigned(o);
  const drv=String(o.driverName||'').trim();
  const plate=String(o.vehiclePlate||'').trim();
  return !!(drv && plate && drv!=='—' && plate!=='—' && drv!=='Диспетчер' && drv!=='Биржа');
}
/** Нужны подписи ЭТрН по рейсу (закрытие, выезд с грузом): тариф с etrnEnabled, не бумажная ТН. */
function orderEtrnRequiredForTrip(o){
  if(!o||o.cancelledAt) return false;
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return false;
  const sid=typeof orderSpaceId==='function'?orderSpaceId(o):(o.spaceId||null);
  return typeof billingEtrnMandatoryForSpace==='function'?billingEtrnMandatoryForSpace(sid):false;
}
function orderEtrnTransportActive(o){
  if(!o || looksClosedOrder(o) || o.cancelledAt) return false;
  return o.departOdometer!=null || o.startOdometer!=null;
}
function orderEtrnVisible(o){
  if(!o || o.cancelledAt) return false;
  const sid=typeof orderSpaceId==='function'?orderSpaceId(o):(o.spaceId||null);
  if(sid && typeof billingCanUseEtrn==='function'){
    const g=billingCanUseEtrn(sid);
    if(!g.ok) return false;
  }
  if(o.etrn || (Array.isArray(o.etrns) && o.etrns.length)) return true;
  return orderEtrnEligible(o) && !looksClosedOrder(o);
}
function orderEtrnWeAreCarrier(o){
  if(!o || !currentAdmin) return false;
  const myCo=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  if(!myCo) return false;
  if(o.carrierCompanyId && o.carrierCompanyId===myCo.id) return true;
  if(typeof isMyFirmOrder==='function' && isMyFirmOrder(o) && (!o.carrierCompanyId || o.carrierCompanyId===myCo.id)) return true;
  return false;
}
