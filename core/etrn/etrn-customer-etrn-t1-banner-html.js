/* Функции из etrn.js (customerEtrnT1BannerHtml, customerSignEtrnT1Direct, customerEtrnT1DialogInnerHtml, showCustomerEtrnT1SignDialog …) — перенесено без изменений, фаза 7.4. Грузится ДО etrn.js. */
function customerEtrnT1BannerHtml(opts){
  opts=opts||{};
  if(typeof customerOrders!=='function') return '';
  const isCust=o=>{
    const co=typeof currentPortalCompany==='function'?currentPortalCompany():null;
    if(!co||!o) return false;
    if(o.customerId && String(o.customerId)===String(co.id)) return true;
    return typeof innsEqual==='function'&&innsEqual(o.customerInn, co.inn);
  };
  const canSign=customerOrders().filter(o=>customerEtrnT1Pending(o)&&customerCanSignEtrnT1(o));
  const needLink=customerOrders().filter(o=>customerEtrnT1Pending(o)&&!customerCanSignEtrnT1(o)&&isCust(o));
  const waiting=customerOrders().filter(o=>customerEtrnT1WaitingPhase(o)&&customerCanSignEtrnT1(o));
  const parts=[];
  if(canSign.length){
    const btns=canSign.map(o=>
      `<button type="button" class="primary cust-alert-btn cust-etrn-t1-sign" data-order-id="${esc(o.id)}">Подписать № ${esc(o.sequentialNumber||'—')}</button>`
    ).join('');
    const sub=canSign.length===1
      ? `Заявка № ${esc(canSign[0].sequentialNumber||'—')} · T1 до выезда водителя`
      : `${canSign.length} заявки · подпись T1 до выезда`;
    parts.push(`<div class="cust-alert-row cust-alert-row--etrn">
      <span class="cust-alert-row-dot" aria-hidden="true"></span>
      <div class="cust-alert-row-main">
        <span class="cust-alert-row-label">ЭТрН · T1</span>
        <span class="cust-alert-row-sub">${sub}</span>
      </div>
      <div class="cust-alert-row-actions">${btns}</div>
    </div>`);
  }
  if(needLink.length){
    const o=needLink[0];
    const url=shipperEtrnT1SignUrl(o);
    const more=needLink.length>1?` (+${needLink.length-1})`:'';
    parts.push(`<div class="cust-alert-row cust-alert-row--etrn">
      <span class="cust-alert-row-dot" aria-hidden="true"></span>
      <div class="cust-alert-row-main">
        <span class="cust-alert-row-label">ЭТрН · T1</span>
        <span class="cust-alert-row-sub">№ ${esc(o.sequentialNumber||'—')}${more} · отправьте ссылку грузоотправителю</span>
      </div>
      <div class="cust-alert-row-actions">
        <button type="button" class="secondary cust-alert-btn cust-etrn-shipper-copy" data-order-id="${esc(o.id)}" data-url="${esc(url)}">Скопировать ссылку</button>
      </div>
    </div>`);
  }else if(waiting.length&&!canSign.length){
    const o=waiting[0];
    const sub=waiting.length===1
      ? `№ ${esc(o.sequentialNumber||'—')} · T1 после прибытия на погрузку`
      : `${waiting.length} заявки · T1 после погрузки`;
    parts.push(`<div class="cust-alert-row cust-alert-row--etrn cust-alert-row--muted">
      <span class="cust-alert-row-dot" aria-hidden="true"></span>
      <div class="cust-alert-row-main">
        <span class="cust-alert-row-label">ЭТрН · T1</span>
        <span class="cust-alert-row-sub">${sub}</span>
      </div>
    </div>`);
  }
  if(!parts.length) return '';
  if(opts.compact) return parts.join('');
  return `<div class="cust-etrn-banner">${parts.join('')}</div>`;
}
function customerSignEtrnT1Direct(orderId, etrnExternalId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o){ alert('Заказ не найден'); return false; }
  if(!o.etrn&&typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, {silent:true});
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  const ext=String(etrnExternalId||'');
  const target=(ext&&list.find(e=>String(e&&e.externalId||'')===ext))||(ext?null:(o.etrn||list[0]));
  if(!target){ alert('ЭТрН не найдена.'); return false; }
  const view=typeof etrnLegView==='function'?etrnLegView(o,target):{...o, etrn:target};
  if(!customerCanSignEtrnT1(view)){ alert('T1 подписывает только грузоотправитель этой заявки.'); return false; }
  if(target.tituls&&target.tituls.t1==='signed'){ alert('T1 уже подписан по этой ЭТрН.'); return true; }
  if(typeof orderTransportAppSignedForEtrn==='function'&&!orderTransportAppSignedForEtrn(view)){
    alert('Сначала подпишите договор‑заявку в портале заказчика — после этого откроется T1.');
    return false;
  }
  if(typeof customerEtrnT1Pending==='function'&&!customerEtrnT1Pending(view)){
    if(typeof customerEtrnT1WaitingPhase==='function'&&customerEtrnT1WaitingPhase(o)){
      alert('Подпись T1 откроется, когда водитель приедет на погрузку.');
    }else{
      alert('Сейчас подпись T1 недоступна. Нажмите «Обновить» в шапке портала.');
    }
    return false;
  }
  const ship=orderShipperInfo(view);
  const by=ship.name||'грузоотправитель';
  if(!signEtrnTitul(orderId,'t1',by,ext)) return false;
  if(typeof renderCustomerPortal==='function') renderCustomerPortal();
  return true;
}
