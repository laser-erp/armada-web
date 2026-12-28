/* АРМАДА logist / inbox-kanban — шапка и раздел назначения карточки заказа, обновление оплат счёта (adminOrderDetailHeroHtml … refreshAdminOrderInvoicePayments). Фаза 7.4j: деление logist-order-detail.js, перенос без изменений. */
function adminOrderDetailHeroHtml(o){
  const route=typeof routeText==='function'?routeText(o):'—';
  const when=o.vehicleAt&&typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(o.vehicleAt):'—';
  const drv=adminDetailDisplayDriver(o);
  const plate=adminDetailDisplayPlate(o);
  const st=typeof statusText==='function'?statusText(o):'';
  const stCls=typeof orderStatusClass==='function'?orderStatusClass(o):'';
  const pair=adminOrderLogistPricePair(o);
  const client=o.priceForClient!=null?`${fmt(o.priceForClient)} ₽`:(pair&&pair.client>0?`${fmt(pair.client)} ₽`:'—');
  const carrier=o.priceForCarrier!=null?`${fmt(o.priceForCarrier)} ₽`:(pair&&pair.carrier>0?`${fmt(pair.carrier)} ₽`:'—');
  const assigned=typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o);
  const num=adminOrderNumberTitle(o);
  return `<header class="admin-order-head-bar" role="group" aria-label="Сводка заявки">
    <div class="admin-order-head-row">
      <strong class="admin-order-head-num">${esc(num)}</strong>
      <span class="order-status ${stCls} admin-order-head-chip">${esc(st)}</span>
      <span class="admin-order-head-route" title="${esc(route)}">${esc(route)}</span>
      <span class="admin-order-head-when">${esc(when)}</span>
      <span class="admin-order-head-prices" title="Заказчик / перевозчик">${esc(client)} · ${esc(carrier)}</span>
      <span class="admin-order-head-fleet">${esc(drv)} · <span class="admin-order-hero-plate">${esc(plate)}</span></span>
    </div>
    ${!assigned?`<p class="admin-order-head-warn">Водитель и авто не назначены</p>`:''}
    ${assigned&&!o.acceptedAt&&!looksClosedOrder(o)&&!o.cancelledAt&&(String(o.source||'')==='ezz'||String(o.source||'')==='bot'||String(o.id||'').startsWith('ezz-')||String(o.id||'').startsWith('bot-'))?`<p class="admin-order-head-hint">Водитель ещё не принял заказ</p>`:''}
    ${typeof logistMarginLine==='function'&&logistMarginLine(o)?`<p class="admin-order-head-hint">${esc(logistMarginLine(o))}</p>`:''}
  </header>`;
}
function adminOrderDetailAssignSectionHtml(o){
  const extCarrier=adminExternalCarrierCard(o);
  const firmId=adminDetailFleetId(o);
  const canFleet=extCarrier||(typeof adminOrderUsesMyFleet!=='function'||adminOrderUsesMyFleet(o));
  const openTrip=!o.startOdometer&&!o.departOdometer&&!looksClosedOrder(o)&&!o.cancelledAt;
  if(!canFleet||!openTrip||!firmId) return '';
  const drvList=extCarrier
    ?(extCarrier.drivers||[]).map(d=>({name:d.name, id:d.id}))
    :fleetDriversForCompany(firmId);
  const curDrv=typeof orderDocDriverName==='function'?orderDocDriverName(o):String(o.driverName||'');
  let curPlate=typeof orderDocVehiclePlate==='function'?orderDocVehiclePlate(o):String(o.vehiclePlate||'');
  if(curPlate==='—'||curPlate==='-') curPlate='';
  const platePack=extCarrier
    ?{
      html:(extCarrier.vehicles||[]).map(v=>`<option value="${esc(v.plate)}"${v.plate===curPlate?' selected':''}>${esc(v.plate)}</option>`).join(''),
      emptyHint:'', allCount:(extCarrier.vehicles||[]).length, okCount:(extCarrier.vehicles||[]).length, hintHtml:'', canShowAll:false,
    }
    :(typeof adminFleetPlateOptionsForOrder==='function'
    ?adminFleetPlateOptionsForOrder(o, firmId, {
      bookedPlate:String(o.bookedPlate||'').trim(),
      currentPlate:String(curPlate||'').trim(),
      showAllMismatched:!!(state._detailShowAllPlates&&state._detailShowAllPlates===o.id)
    })
    :{html:'', emptyHint:'', allCount:0, okCount:0, hintHtml:'', canShowAll:false});
  const drvVal=curDrv==='Диспетчер'||curDrv==='Биржа'||curDrv==='—'?'':curDrv;
  const orderDrvId=String(o.driverId||o.ownFleetDriverId||'').trim();
  const drvSelected=orderDrvId&&drvList.some(d=>d&&String(d.id)===orderDrvId);
  const drvField=drvList.length
    ?`<select id="d-driver-name"><option value=""${!drvSelected?' selected':''}>Назначьте водителя</option>${drvList.map(d=>`<option value="${esc(d.id)}"${orderDrvId&&String(d.id)===orderDrvId?' selected':''}>${esc(d.name)}</option>`).join('')}</select>`
    :`<input id="d-driver-name" value="${esc(drvVal)}" placeholder="Назначьте водителя" />`;
  const plateField=platePack.html
    ?`<select id="d-vehicle-plate"><option value=""${!curPlate?' selected':''}>Выберите ТС</option>${platePack.html}</select>`
    :`<input id="d-vehicle-plate" value="${esc(curPlate)}" placeholder="Выберите ТС" list="d-vehicle-plate-list" autocomplete="off" /><datalist id="d-vehicle-plate-list"></datalist>`;
  const plateHint=platePack.emptyHint
    ?`<p class="form-section-hint">${esc(platePack.emptyHint)}</p>`
    :'';
  const showAllBtn=platePack.canShowAll
    ?`<p class="form-section-hint"><button type="button" class="secondary" id="d-vehicle-show-all">Показать все с ⚠</button></p>`
    :'';
  return `<details class="form-section admin-order-assign admin-order-fold" open>
    <summary class="form-section-title">4. Перевозчик / водитель / авто</summary>
    <p class="form-section-hint">${extCarrier?'Партнёр из справочника — водитель и авто из его карточки (кабинет /o/ партнёра).':'Выберите водителя и авто — номер появится в карточке и у водителя в «Мои заявки».'}</p>
    ${o.driverBindNeedsManual?'<p class="admin-order-head-warn">Нужна ручная привязка: в парке несколько водителей с таким ФИО — выберите нужного и сохраните назначение.</p>':''}
    ${plateHint}
    ${showAllBtn}
    ${platePack.hintHtml||''}
    <div class="form-fields">
      <div class="form-pair">
        <div><label for="d-driver-name">Водитель</label>${drvField}</div>
        <div><label for="d-vehicle-plate">Авто · госномер</label>${plateField}</div>
      </div>
      <div class="form-pair">
        <div><label for="d-driver-phone">Телефон</label><input id="d-driver-phone" inputmode="tel" value="${esc(orderDriverPhone(o))}" placeholder="+79990000000" /></div>
        <div class="admin-order-assign-actions"><button type="button" class="primary" id="detail-assign-apply">Сохранить назначение</button></div>
      </div>
      <div id="d-driver-docs-warn" hidden></div>
      ${typeof logistDepartReadinessHtml==='function'?logistDepartReadinessHtml(o):''}
      ${typeof orderOverloadWarningHtml==='function'?orderOverloadWarningHtml(o):''}
    </div>
  </details>`;
}

function refreshAdminOrderInvoicePayments(orderId){
  if(typeof ensureInvoicePaymentsCache!=='function'||typeof adminOrderInvoicePaymentsHtml!=='function') return;
  ensureInvoicePaymentsCache(false).then(()=>{
    const slot=document.querySelector('#detail-form .admin-order-invoice-payments');
    const ord=(state.orders||[]).find(x=>x.id===orderId);
    if(!slot||!ord) return;
    slot.innerHTML=adminOrderInvoicePaymentsHtml(ord);
    if(typeof wireAdminInvoicePayments==='function') wireAdminInvoicePayments(orderId);
    if(typeof logistOrderMoneyCompactRefresh==='function') logistOrderMoneyCompactRefresh(orderId);
  });
}
