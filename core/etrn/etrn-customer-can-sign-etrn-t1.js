/* Функции из etrn.js (customerCanSignEtrnT1, ensureEtrnShipperSignToken, shipperEtrnT1SignUrl, validateShipperEtrnT1Token …) — перенесено без изменений, фаза 7.4. Грузится ДО etrn.js. */
/** T1 — только грузоотправитель этой заявки (не чужой кабинет). */
function customerCanSignEtrnT1(o){
  if(!o) return false;
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return false;
  const link=shipperEtrnT1TokenFromUrl();
  if(link&&link.orderId===o.id&&validateShipperEtrnT1Token(o, link.token)) return true;
  const co=currentPortalCompany();
  if(!co) return false;
  if(orderShipperSameAsCustomer(o)) return !!(o.customerId && String(o.customerId)===String(co.id));
  return innsEqual(o.shipperInn, co.inn) || namesEqualLoose(o.shipperName, co.name);
}
function ensureEtrnShipperSignToken(o){
  if(!o||!o.etrn) return null;
  if(!o.etrn.shipperSignToken){
    o.etrn.shipperSignToken=typeof uuid==='function'?uuid():`t${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
    upsertOrder(o);
    etrnPersistOrder(o);
  }
  return o.etrn.shipperSignToken;
}
function shipperEtrnT1SignUrl(o){
  if(!o||!o.id) return '';
  const token=ensureEtrnShipperSignToken(o);
  if(!token) return '';
  const base=(typeof location!=='undefined'&&location.origin)?location.origin:'https://app.armada.sx';
  return `${base}/z/?etrn-t1=${encodeURIComponent(o.id)}&t=${encodeURIComponent(token)}`;
}
function validateShipperEtrnT1Token(o, token){
  if(!o||!o.etrn||!token) return false;
  return String(o.etrn.shipperSignToken||'')===String(token);
}
function shipperEtrnT1SmsText(o){
  const ship=orderShipperInfo(o);
  const url=shipperEtrnT1SignUrl(o);
  return `АРМАДА: подпишите ЭТрН (T1) по заявке №${o.sequentialNumber||'—'}.\n${url}`;
}
function orderEtrnLoadingPhase(o){
  if(!o) return false;
  return o.arrivedAt!=null || o.startOdometer!=null;
}
function customerEtrnT1Pending(o){
  if(!o||!o.etrn||!o.etrn.tituls) return false;
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return false;
  if(o.cancelledAt||looksClosedOrder(o)) return false;
  if(o.etrn.tituls.t1!=='pending') return false;
  if(typeof orderTransportAppSignedForEtrn==='function'&&!orderTransportAppSignedForEtrn(o)) return false;
  return typeof orderHasDriverVehicleAssigned==='function'?orderHasDriverVehicleAssigned(o):true;
}
function customerEtrnT3Pending(o){
  if(!o||!o.etrn||!o.etrn.tituls) return false;
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return false;
  if(o.cancelledAt||looksClosedOrder(o)) return false;
  if(o.etrn.tituls.t3!=='pending') return false;
  if(o.etrn.tituls.t2!=='signed') return false;
  return o.endOdometer!=null || (typeof orderLeftLoading==='function'&&orderLeftLoading(o));
}
/** T3 — только грузополучатель (по ИНН/имени). ГО и «просто заказчик» не подписывают. */
function customerCanSignEtrnT3(o){
  if(!o) return false;
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return false;
  const co=currentPortalCompany();
  if(!co) return false;
  if(innsEqual(o.consigneeInn, co.inn)) return true;
  if(namesEqualLoose(o.consigneeName, co.name)) return true;
  return false;
}
function customerEtrnT3SignHtml(o, ext, skipMulti){
  if(!skipMulti&&typeof etrnIsMulti==='function'&&etrnIsMulti(o)&&typeof customerEtrnLegsSignHtml==='function') return customerEtrnLegsSignHtml(o);
  if(!customerEtrnT3Pending(o)) return '';
  if(!customerCanSignEtrnT3(o)) return '';
  return `<div class="cust-etrn-t1-block">
    <strong>ЭТрН · T3 · грузополучатель</strong>
    <p class="hint">Подтвердите приём груза на выгрузке (T3). После этого перевозчик подпишет T4.</p>
    <button type="button" class="primary cust-etrn-t3-sign" data-order-id="${esc(o.id)}" data-etrn-ext="${esc(ext||'')}">Подписать T3</button>
  </div>`;
}
function customerSignEtrnT3Direct(orderId, etrnExternalId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o){ alert('Заказ не найден'); return false; }
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  const ext=String(etrnExternalId||'');
  const target=(ext&&list.find(e=>String(e&&e.externalId||'')===ext))||(ext?null:(o.etrn||list[0]));
  if(!target){ alert('ЭТрН не найдена.'); return false; }
  const view=typeof etrnLegView==='function'?etrnLegView(o,target):{...o, etrn:target};
  if(!customerCanSignEtrnT3(view)){ alert('T3 подписывает только грузополучатель этой заявки.'); return false; }
  if(!customerEtrnT3Pending(view)){ alert('Сейчас подпись T3 недоступна.'); return false; }
  const by=(currentCustomer&&currentCustomer.name)||'грузополучатель';
  if(!signEtrnTitul(orderId,'t3',by,ext)) return false;
  if(typeof renderCustomerPortal==='function') renderCustomerPortal();
  return true;
}
function customerEtrnT1WaitingPhase(o){
  return false;
}
function customerEtrnT1CardHtml(o){
  if(typeof etrnIsMulti==='function'&&etrnIsMulti(o)&&typeof customerEtrnLegsCardHtml==='function') return customerEtrnLegsCardHtml(o);
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)){
    return typeof customerPaperTnOrderHintHtml==='function'?customerPaperTnOrderHintHtml(o):'';
  }
  if(typeof customerEtrnT1SignHtml==='function'){
    const sign=customerEtrnT1SignHtml(o);
    if(sign) return sign;
  }
  const t3=typeof customerEtrnT3SignHtml==='function'?customerEtrnT3SignHtml(o):'';
  if(t3) return t3;
  if(!o.etrn&&typeof orderEtrnEligible==='function'&&orderEtrnEligible(o)&&!looksClosedOrder(o)&&!o.cancelledAt){
    if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)){
      return `<div class="cust-etrn-t1-block cust-etrn-t1-block--wait">
        <strong>ЭТрН</strong>
        <p class="hint">Накладная создаётся при назначении машины. Нужна подпись T1 до выезда водителя.</p>
      </div>`;
    }
  }
  if(!customerEtrnT1WaitingPhase(o)) return '';
  if(customerCanSignEtrnT1(o)){
    return `<div class="cust-etrn-t1-block cust-etrn-t1-block--wait">
      <strong>ЭТрН · T1</strong>
      <p class="hint">Транспортная накладная: подпись появится, когда водитель приедет на погрузку. Обновите страницу или включите уведомления.</p>
    </div>`;
  }
  const url=shipperEtrnT1SignUrl(o);
  const ship=orderShipperInfo(o);
  const shipLine=ship.name?`${esc(ship.name)}${ship.phone?` · ${esc(formatPhone(ship.phone))}`:''}`:'грузоотправитель';
  return `<div class="cust-etrn-t1-block cust-etrn-t1-block--wait">
    <strong>ЭТрН · T1 · ${shipLine}</strong>
    <p class="hint">Грузоотправитель не вы — отправьте ссылку. Подпись откроется у грузоотправителя на погрузке.</p>
    <div class="cust-etrn-t1-actions">
      <button type="button" class="secondary cust-etrn-shipper-copy" data-order-id="${esc(o.id)}" data-url="${esc(url)}">Скопировать ссылку</button>
    </div>
  </div>`;
}
function customerEtrnT1SignHtml(o, ext, skipMulti){
  if(!skipMulti&&typeof etrnIsMulti==='function'&&etrnIsMulti(o)&&typeof customerEtrnLegsSignHtml==='function') return customerEtrnLegsSignHtml(o);
  if(!customerEtrnT1Pending(o)) return '';
  const ship=orderShipperInfo(o);
  const st=etrnTitulStatusLabel('pending');
  if(customerCanSignEtrnT1(o)){
    const testMode=orderEtrnTestMode(o);
    const needsKep=customerEtrnT1RequiresLiveKep(o)&&!customerEtrnKepActive();
    const modeBadge=testMode?customerEtrnT1TestModeBadgeHtml():'';
    const kepBlock=needsKep?`${etrnT1KepHintHtml(true)}${customerEtrnT1KepActionsHtml()}`:etrnT1KepHintHtml(true);
    const signBtn=needsKep
      ?'<p class="hint">Сначала выпустите КЭП или отправьте письмо оператору.</p>'
      :`<button type="button" class="primary cust-etrn-t1-sign" data-order-id="${esc(o.id)}">Подписать T1</button>`;
    return `<div class="cust-etrn-t1-block${testMode?' cust-etrn-t1-block--sandbox':''}">
      <div class="cust-etrn-t1-head"><strong>ЭТрН · T1 · грузоотправитель</strong>${modeBadge}</div>
      <p class="hint">Подпишите T1 до выезда с грузом (${st}). Без T1 нельзя уехать от грузоотправителя с грузом.</p>
      ${kepBlock}
      ${signBtn}
    </div>`;
  }
  const url=shipperEtrnT1SignUrl(o);
  const shipLine=ship.name?`${esc(ship.name)}${ship.phone?` · ${esc(formatPhone(ship.phone))}`:''}`:'грузоотправитель';
  return `<div class="cust-etrn-t1-block">
    <strong>ЭТрН · T1 · грузоотправитель</strong>
    <p class="hint">Грузоотправитель: ${shipLine}. Отправьте ссылку для подписи T1 до выезда (${st}) — нужна КЭП.</p>
    ${etrnT1KepHintHtml(true)}
    <div class="cust-etrn-t1-actions">
      <button type="button" class="secondary cust-etrn-shipper-copy" data-order-id="${esc(o.id)}" data-url="${esc(url)}">Скопировать ссылку</button>
      ${ship.phone?`<a class="secondary cust-etrn-shipper-sms" href="sms:${encodeURIComponent(formatPhone(ship.phone))}?body=${encodeURIComponent(shipperEtrnT1SmsText(o))}">СМС грузоотправителю</a>`:''}
    </div>
  </div>`;
}
