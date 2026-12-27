/* /v: все ЭТрН заказа по плечам, НЭП/подпись водителя по каждой. */
function drvEtrnTitulLbl(k,v){
  if(v==='signed') return `${k} ✓`;
  if(k==='T1'&&v==='pending') return 'T1 — ждёт ГО';
  if(k==='T2'&&v==='pending') return 'T2 — перевозчик';
  if(k==='T3'&&v==='pending') return 'T3 — грузополучатель';
  if(k==='T4'&&v==='pending') return 'T4 — перевозчик';
  return '';
}
function drvEtrnTitulLine(t){
  return ['T1','T2','T3','T4'].map((k,i)=>drvEtrnTitulLbl(k,(t||{})['t'+(i+1)])).filter(Boolean).join(' · ');
}
function drvEtrnNepLine(view){
  return [
    orderEtrnDriverNepAt(view,'load')?'груз принял ✓':'',
    orderEtrnDriverNepAt(view,'unload')?'груз сдал ✓':'',
  ].filter(Boolean).join(' · ');
}
function driverEtrnLegsCardHtml(o){
  if(!o||typeof etrnIsMulti!=='function'||!etrnIsMulti(o)) return '';
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return '';
  if(!o.etrn||typeof orderBelongsToDriver==='function'&&!orderBelongsToDriver(o)) return '';
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  return list.map((et,i)=>{
    if(!et||!et.tituls) return '';
    const view=typeof etrnLegView==='function'?etrnLegView(o,et):{...o, etrn:et};
    const title=typeof etrnLegDisplayTitle==='function'?etrnLegDisplayTitle(o,et,i):`Плечо ${i+1}`;
    const t=et.tituls;
    const nep=drvEtrnNepLine(view);
    let btn='';
    if(t.t1==='signed'&&!orderEtrnDriverNepAt(view,'load')&&orderEtrnLoadingPhase(o)){
      btn=`<button type="button" class="secondary drv-etrn-nep" data-id="${esc(o.id)}" data-nep="load" data-etrn-ext="${esc(et.externalId||'')}">Груз принял (подпись водителя)</button>`;
    }else if(orderEtrnDriverNepAt(view,'load')&&!orderEtrnDriverNepAt(view,'unload')&&o.endOdometer!=null){
      btn=`<button type="button" class="secondary drv-etrn-nep" data-id="${esc(o.id)}" data-nep="unload" data-etrn-ext="${esc(et.externalId||'')}">Груз сдал (подпись водителя)</button>`;
    }else if(t.t1==='pending'&&typeof orderEtrnLoadingPhase==='function'&&orderEtrnLoadingPhase(o)){
      btn='<span class="hint">Сначала T1 у грузоотправителя</span>';
    }
    return `<div class="drv-etrn-row" style="margin-top:6px;font-size:.82rem"><strong>ЭТрН · ${esc(title)}</strong> ${esc(drvEtrnTitulLine(t))}${nep?` · ${esc(nep)}`:''} ${btn}</div>`;
  }).join('');
}
function driverEtrnLegTarget(o, etrnExternalId){
  const list=typeof etrnListOf==='function'?etrnListOf(o):[];
  const ext=String(etrnExternalId||'');
  return (ext&&list.find(e=>String(e&&e.externalId||'')===ext))||(ext?null:(o.etrn||list[0]));
}
function driverEtrnLegLabel(o, et){
  return typeof etrnIsMulti==='function'&&etrnIsMulti(o)&&typeof etrnLegDisplayTitle==='function'
    ? ` · ${etrnLegDisplayTitle(o,et,0)}` : '';
}
async function openDriverEtrnSign(orderId, etrnExternalId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return;
  if(!o.etrn&&typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o,{silent:true});
  if(API_BASE){
    const remote=await fetchEtrnFromApi(orderId);
    if(remote){ applyEtrnToOrder(o,remote); upsertOrder(o); etrnPersistOrder(o); }
  }
  const target=driverEtrnLegTarget(o,etrnExternalId);
  if(!target){ alert('ЭТрН не найдена'); return; }
  const view=typeof etrnLegView==='function'?etrnLegView(o,target):{...o, etrn:target};
  const label=driverEtrnLegLabel(o,target);
  const t=target.tituls||{};
  if(t.t1==='pending'){
    if(typeof renderDriverBanner==='function') renderDriverBanner();
    alert(`ЭТрН${label}: ждём подпись T1 от грузоотправителя · заказ №${o.sequentialNumber}\n\n${orderShipperSameAsCustomer(o)?'Попросите заказчика подписать в личном кабинете (/z).':'Заказчик отправит ссылку грузоотправителю.'}`);
    return;
  }
  const nepKind=!orderEtrnDriverNepAt(view,'load')?'load':(!orderEtrnDriverNepAt(view,'unload')?'unload':null);
  if(nepKind){
    if(nepKind==='load'&&!orderEtrnLoadingPhase(o)){
      alert(`ЭТрН${label} · заказ №${o.sequentialNumber}\n\n«Груз принял» — на погрузке. Сначала «Прибыл на загрузку».`);
      return;
    }
    if(nepKind==='unload'&&o.endOdometer==null){
      alert(`ЭТрН${label} · заказ №${o.sequentialNumber}\n\n«Груз сдал» — на выгрузке. Сначала «Прибыл на выгрузку».`);
      return;
    }
    const what=nepKind==='load'?'Груз принял (приём груза на погрузке)':'Груз сдал (сдача груза на выгрузке)';
    const ok=typeof armadaConfirm==='function'
      ? await armadaConfirm({ title:'Подписать?', message:`${what} · заказ №${o.sequentialNumber}${label}. Подпись водителя (НЭП); титул перевозчика подпишет логист.`, okLabel:'Подписать', cancelLabel:'Отмена' })
      : confirm(`${what} · заказ №${o.sequentialNumber}${label}?`);
    if(ok&&driverConfirmEtrnNep(orderId,nepKind,etrnExternalId)){
      if(typeof renderDriverBanner==='function') renderDriverBanner();
      if(typeof showOrders==='function'&&document.querySelector('#orders-panel.show')) showOrders();
    }
    return;
  }
  const url=driverEtrnSignUrl(view);
  if(url&&typeof openEpdOperatorShell==='function'){
    openEpdOperatorShell(url, { title:`ЭТрН · заказ №${o.sequentialNumber}`, onClose:()=>{ if(typeof renderDriverBanner==='function') renderDriverBanner(); } });
    return;
  }
  if(url){
    try{ window.open(url, '_blank', 'noopener'); return; }catch(_){}
  }
  const pending=driverEtrnTitulsPending(view);
  alert(`ЭТрН · заказ №${o.sequentialNumber||'—'}${label}\n${pending||'Подписи в порядке'}\n\nQR — «Показать QR ЭТрН» на Главной.`);
}
function driverEtrnBannerHtml(){
  let html='';
  const active=typeof driverActiveEtrnOrders==='function'?driverActiveEtrnOrders():[];
  active.forEach(o=>{
    const list=typeof etrnListOf==='function'?etrnListOf(o):[];
    const multi=typeof etrnIsMulti==='function'&&etrnIsMulti(o);
    if(multi){
      list.forEach((et,i)=>{
        const view=typeof etrnLegView==='function'?etrnLegView(o,et):{...o, etrn:et};
        if(typeof orderEtrnQrAllowed==='function'&&!orderEtrnQrAllowed(view)) return;
        const title=typeof etrnLegDisplayTitle==='function'?etrnLegDisplayTitle(o,et,i):`Плечо ${i+1}`;
        html+=`<div class="driver-etrn-qr-block">
          <strong>ЭТрН · заказ № ${esc(o.sequentialNumber||'—')} · ${esc(title)}</strong>
          <p class="hint">Покажите QR инспектору в пути. QR после T1+T2. Выезд со стоянки — без T1. T1 + ваше «Груз принял» — до выезда с грузом. На выгрузке — «Груз сдал»; T2/T4 подписывает перевозчик, T3 — грузополучатель.</p>
          <button type="button" class="secondary banner-etrn-qr" data-etrn-qr="${esc(o.id)}" data-etrn-ext="${esc(et.externalId||'')}">Показать QR ЭТрН</button>
          <span class="hint">ID: ${esc(et.externalId||'—')}</span>
        </div>`;
      });
    }else{
      const et=o.etrn||list[0]||{};
      html+=`<div class="driver-etrn-qr-block">
        <strong>ЭТрН · заказ № ${esc(o.sequentialNumber||'—')}</strong>
        <p class="hint">Покажите QR инспектору в пути. QR после T1. Выезд со стоянки — без T1. T1 + ваше «Груз принял» — до выезда с грузом. На выгрузке — «Груз сдал»; T2/T4 подписывает перевозчик, T3 — грузополучатель.</p>
        <button type="button" class="secondary banner-etrn-qr" data-etrn-qr="${esc(o.id)}" data-etrn-ext="${esc(et.externalId||'')}">Показать QR ЭТрН</button>
        <span class="hint">ID: ${esc(et.externalId||'—')}</span>
      </div>`;
    }
  });
  const list=driverEtrnPendingOrders();
  if(list.length){
    const items=list.map(o=>{
      const multi=typeof etrnIsMulti==='function'&&etrnIsMulti(o);
      if(multi){
        return (typeof etrnListOf==='function'?etrnListOf(o):[]).map((et,i)=>{
          const view=typeof etrnLegView==='function'?etrnLegView(o,et):{...o, etrn:et};
          const t=et.tituls||{};
          let kind='';
          if(t.t1==='signed'&&!orderEtrnDriverNepAt(view,'load')&&orderEtrnLoadingPhase(o)) kind='load';
          else if(orderEtrnDriverNepAt(view,'load')&&!orderEtrnDriverNepAt(view,'unload')&&o.endOdometer!=null) kind='unload';
          if(!kind) return '';
          const title=typeof etrnLegDisplayTitle==='function'?etrnLegDisplayTitle(o,et,i):`Плечо ${i+1}`;
          return `<p>Заказ № ${esc(o.sequentialNumber||'—')} · ${esc(title)} — ${kind==='load'?'груз принял':'груз сдал'}
            <button type="button" class="secondary banner-etrn-sign" data-etrn-sign="${esc(o.id)}" data-etrn-ext="${esc(et.externalId||'')}">Подписать ЭТрН</button></p>`;
        }).join('');
      }
      const tit=driverEtrnTitulsPending(o);
      return `<p>Заказ № ${esc(o.sequentialNumber||'—')} — ${esc(tit)}
        <button type="button" class="secondary banner-etrn-sign" data-etrn-sign="${esc(o.id)}">Подписать ЭТрН</button></p>`;
    }).join('');
    html+=`<strong>ЭТрН: подпись водителя</strong>${items}`;
  }
  return html;
}
function driverEtrnShowQr(orderId, etrnExternalId){
  const o=(state.orders||[]).find(x=>x.id===orderId);
  if(!o) return;
  if(!o.etrn&&typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(o, {silent:true});
  const target=driverEtrnLegTarget(o,etrnExternalId);
  if(!target){ alert('ЭТрН не найдена'); return; }
  const view=typeof etrnLegView==='function'?etrnLegView(o,target):{...o, etrn:target};
  if(typeof orderEtrnQrAllowed==='function'&&!orderEtrnQrAllowed(view)){
    alert('QR появится после подписи T2 перевозчиком на погрузке.');
    return;
  }
  const canvas=drawEtrnQrCanvas(etrnQrPayload(view), 200);
  if(!canvas){ alert('QR недоступен — обновите приложение'); return; }
  const overlay=ensureDriverEtrnQrOverlay();
  const body=$('driver-etrn-qr-body');
  const title=$('driver-etrn-qr-title');
  const label=driverEtrnLegLabel(o,target);
  if(title) title.textContent=`ЭТрН · №${o.sequentialNumber||'—'}${label}`;
  if(body){
    body.innerHTML=`<p class="hint" style="text-align:center;margin:0 0 10px">${esc(routeText(o)||'—')}<br>${esc(o.vehiclePlate||'')} · ${esc(o.driverName||'')}</p>
      <p style="text-align:center;font-weight:700;margin:0 0 12px">Покажите инспектору</p>
      <div class="driver-etrn-qr-canvas-wrap"></div>`;
    const wrap=body.querySelector('.driver-etrn-qr-canvas-wrap');
    if(wrap) wrap.appendChild(canvas);
  }
  overlay.hidden=false;
}
