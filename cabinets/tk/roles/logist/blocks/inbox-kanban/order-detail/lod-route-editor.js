/* Карточка заявки логиста (openDetail из logist-order-detail.js): редактор маршрута и данные формы. Разделение 7.4, пачка 21 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistOrderDetailRouteEditor(o){
  let editPoints=ensureRoutePoints(o).map(p=>({...p}));
  const readPointsFromDom=()=>{
    const rows=[...document.querySelectorAll('#route-editor [data-route-row]')];
    if(!rows.length) return editPoints.map(p=>({...p}));
    return rows.map(row=>{
      const i=+row.dataset.routeRow;
      const address=((row.querySelector('[data-route-addr]')||{}).value||'').trim();
      const kindSel=row.querySelector('[data-route-kind]');
      const kind=(kindSel&&kindSel.value==='unloading')?'unloading':'loading';
      const prev=editPoints[i]||{};
      return {id:prev.id||uuid(),address,kind};
    });
  };
  const suggestionsFor=(kind)=>{
    const name=(($('d-customer')||{}).value||'').trim();
    const c=findCustomer(name);
    if(!c) return [];
    return kind==='unloading'?(c.unloadingAddresses||[]):(c.loadingAddresses||[]);
  };
  const renderRouteEditor=()=>{
    const preview=editPoints.filter(p=>p.address).map(p=>`${kindTitle(p.kind)}: ${p.address}`).join(' → ');
    $('route-editor').innerHTML=`
      <div class="hint">У каждой точки тип «Загрузка» или «Выгрузка». Адреса заказчика запоминаются.</div>
      ${preview?`<div class="calc" style="margin:6px 0">${esc(preview)}</div>`:''}
      ${editPoints.map((p,i)=>{
        const sug=suggestionsFor(p.kind);
        return `
        <div class="route-point" data-route-row="${i}">
          <span class="route-point-num" aria-hidden="true">${i+1}</span>
          <select class="route-point-kind" data-route-kind aria-label="Тип точки ${i+1}">
            <option value="loading" ${p.kind==='loading'?'selected':''}>Загрузка</option>
            <option value="unloading" ${p.kind==='unloading'?'selected':''}>Выгрузка</option>
          </select>
          <input class="route-point-addr" data-route-addr value="${esc(p.address||'')}" placeholder="Адрес" aria-label="Адрес точки ${i+1}" />
          ${sug.length?`<details class="route-saved-menu">
            <summary class="icon-btn route-saved-btn" aria-label="Сохранённые адреса" title="Сохранённые">★</summary>
            <div class="route-saved-panel" role="listbox">${sug.map(a=>`<button type="button" class="route-saved-pick" data-route-sug-pick="${i}" data-route-addr="${esc(a)}">${esc(a)}</button>`).join('')}</div>
          </details>`:''}
          <div class="route-point-actions">
            <button type="button" class="icon-btn route-move-btn" data-route-up="${i}" ${i===0?'disabled':''} aria-label="Выше">↑</button>
            <button type="button" class="icon-btn route-move-btn" data-route-down="${i}" ${i>=editPoints.length-1?'disabled':''} aria-label="Ниже">↓</button>
            ${editPoints.length>2?`<button type="button" class="icon-btn route-del-btn" data-route-del="${i}" aria-label="Удалить точку">×</button>`:''}
          </div>
        </div>`;}).join('')}
      <div class="route-add-actions">
        <button type="button" class="secondary" id="route-add-load">+ Загрузка</button>
        <button type="button" class="secondary" id="route-add-unload">+ Выгрузка</button>
      </div>
      <div class="error" id="route-error" style="display:none"></div>
    `;
    document.querySelectorAll('[data-route-sug-pick]').forEach(btn=>{
      btn.onclick=e=>{
        e.preventDefault();
        const i=+btn.dataset.routeSugPick;
        const addr=btn.getAttribute('data-route-addr')||'';
        if(!addr) return;
        editPoints=readPointsFromDom();
        editPoints[i].address=addr;
        const menu=btn.closest('.route-saved-menu');
        if(menu) menu.open=false;
        renderRouteEditor();
      };
    });
    document.querySelectorAll('[data-route-kind]').forEach(sel=>{
      sel.onchange=()=>{ editPoints=readPointsFromDom(); renderRouteEditor(); };
    });
    const addKind=kind=>{
      editPoints=readPointsFromDom();
      const insertAt=Math.max(1, editPoints.length-1);
      editPoints.splice(insertAt, 0, {id:uuid(),address:'',kind});
      renderRouteEditor();
    };
    $('route-add-load').onclick=()=>addKind('loading');
    $('route-add-unload').onclick=()=>addKind('unloading');
    document.querySelectorAll('[data-route-up]').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.routeUp;
      editPoints=readPointsFromDom();
      if(i<=0) return;
      const t=editPoints[i-1]; editPoints[i-1]=editPoints[i]; editPoints[i]=t;
      renderRouteEditor();
    });
    document.querySelectorAll('[data-route-down]').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.routeDown;
      editPoints=readPointsFromDom();
      if(i>=editPoints.length-1) return;
      const t=editPoints[i+1]; editPoints[i+1]=editPoints[i]; editPoints[i]=t;
      renderRouteEditor();
    });
    document.querySelectorAll('[data-route-del]').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.routeDel;
      editPoints=readPointsFromDom();
      if(editPoints.length<=2) return;
      editPoints.splice(i,1);
      renderRouteEditor();
    });
  };
  return {readPointsFromDom,renderRouteEditor};
}
function logistOrderDetailFormCtx(o,id,m){
  const detailTitle=$('detail-title');
  if(detailTitle) detailTitle.textContent=`Заявка · ${adminOrderNumberTitle(o)}`;
  const portalOpen=typeof orderKeepsLogist==='function'&&orderKeepsLogist(o)&&!o.startOdometer&&!looksClosedOrder(o);
  const assignSection=adminOrderDetailAssignSectionHtml(o);
  const hasTripTimes=(o.timeToOrderMin!=null||o.timeLoadedMin!=null||o.departOdometer!=null||o.startOdometer!=null);
  const detailMeta=$('detail-meta');
  if(detailMeta){
    const etrnSum=typeof orderEtrnSummary==='function'?orderEtrnSummary(o):null;
    const plate=typeof orderDocVehiclePlate==='function'?orderDocVehiclePlate(o):String(o.vehiclePlate||'');
    const drv=typeof orderDocDriverName==='function'?orderDocDriverName(o):String(o.driverName||'—');
    detailMeta.textContent=`${statusText(o)} · ${esc(o.customer||'—')}${plate&&plate!=='—'?` · ${plate}`:''}${drv&&drv!=='Диспетчер'&&drv!=='—'?` · ${drv}`:''}${etrnSum?` · ${etrnSum.label}`:''}`;
  }
  const svodkaSection=hasTripTimes?`<section class="form-section">
      <h2 class="form-section-title">Сводка рейса</h2>
      <div class="metric-strip">
        <div class="m"><span>До заказа</span><b>${esc(formatDurationMin(o.timeToOrderMin))}</b></div>
        <div class="m"><span>С грузом</span><b>${esc(formatDurationMin(o.timeLoadedMin))}</b></div>
        <div class="m"><span>До стоянки</span><b>${esc(formatDurationMin(o.timeToParkingMin))}</b></div>
        <div class="m"><span>Всего</span><b>${esc(formatDurationMin(o.timeTotalMin))}</b></div>
      </div>
      ${o.transportApp?`<div class="claim-box">
        <h3>Договор‑заявка подписана</h3>
        <p>${esc(o.transportApp.customerCompanyName||'')} → ${esc(o.transportApp.carrierCompanyName||'')}</p>
        <p class="hint">${o.transportApp.signedAt?esc(dateTime(o.transportApp.signedAt)):''}</p>
      </div>`:''}
    </section>`:'';
  const tariffWrapOpen=portalOpen?'<details class="admin-order-advanced"><summary class="admin-order-advanced-summary">Тариф и итоги (для закрытых рейсов)</summary>':'';
  const tariffWrapClose=portalOpen?'</details>':'';
  const invoicePaymentsSection=`<section class="form-section admin-order-invoice"><h2 class="form-section-title">Оплаты по счёту</h2><div class="admin-order-invoice-payments"></div></section>`;
  const invoiceAsideBlock=typeof adminOrderInvoiceBlockHtml==='function'?adminOrderInvoiceBlockHtml(o):'';
  const docsBlock=`${typeof orderEtrnChecklistHtml==='function'?orderEtrnChecklistHtml(o):''}${orderDocsSectionHtml(o)}${invoicePaymentsSection}${orderEtrnSectionHtml(o)}`;
  const ownList=ownCompanies(o);
  const ownSelId=adminOrderOwnCompanySelectedId(o, ownList);
  const partyType=adminCustomerPartyType(o);
  const vTypeHint=adminVehicleTypeHint(o);
  const priceDraft=Object.assign({}, o, {fulfillment:o.fulfillment||'direct'});
  const pricePair=adminOrderLogistPricePair(priceDraft);
  const priceClientShow=o.price??o.priceForClient??(pricePair?pricePair.client:'');
  const priceCarrierShow=o.carrierPrice??o.priceForCarrier??(pricePair?pricePair.carrier:'');
  const marginShow=adminOrderMarginDisplay(o, priceClientShow, priceCarrierShow);
  const orderPricingRole=typeof currentAdminPricingRole==='function'?currentAdminPricingRole():'agent';
  const orderCustomerPriceOnly=orderPricingRole==='customer'||o.executorType==='own';
  const FRpm=typeof window!=='undefined'?window.armadaFleetRates:null;
  const pricingMode=FRpm&&FRpm.orderPricingMode?FRpm.orderPricingMode(o):((o.tripPrice>0)?'trip':'shift');
  const shiftCode=String(o.cityShiftCode||o.shiftPackageCode||'7+1').trim();
  const tripLimitsWarn=FRpm&&FRpm.tripLimitWarnings?FRpm.tripLimitWarnings(o):[];
  const tripLimitWarnHtml=tripLimitsWarn.length
    ?`<p class="hint" style="color:var(--accent)">${tripLimitsWarn.map(w=>esc(w.label)).join(' · ')}</p>`:'';
  const carrierDef=adminDefaultCarrierId(o);
  const carrierOpts=adminCarrierOptionsForOrder(o);
  const custInnShow=o.customerInn||(findCompanyById(o.customerId)||findCompanyByName(o.customer)||{}).inn||'';
  const crewChangeSection=typeof renderOrderCrewChangeLogHtml==='function'?renderOrderCrewChangeLogHtml(o):'';
  const detailAsideHtml=`${assignSection}${invoiceAsideBlock}${crewChangeSection}${svodkaSection}${docsBlock}`;
  return {portalOpen,ownList,ownSelId,partyType,custInnShow,carrierOpts,carrierDef,vTypeHint,assignSection,pricePair,pricingMode,tripLimitWarnHtml,shiftCode,orderCustomerPriceOnly,priceClientShow,priceCarrierShow,marginShow,tariffWrapOpen,m,tariffWrapClose,detailAsideHtml};
}
