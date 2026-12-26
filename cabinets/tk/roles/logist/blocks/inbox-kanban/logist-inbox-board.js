/* АРМАДА logist / inbox-kanban — доска «Входящие» (фаза 3, шаг A.2) */
function renderAdminInboxBoard(orders){
  const rush=orders.filter(o=>o.fulfillment!=='direct').length;
  const waitBook=orders.filter(o=>typeof isBookingRequested==='function' && isBookingRequested(o)).length;
  const okBook=orders.filter(o=>typeof isBookingConfirmed==='function' && isBookingConfirmed(o)).length;
  const calMarks=[];
  (orders||[]).forEach(o=>{
    const k=dayKeyFromIso(o.vehicleAt||o.createdAt);
    if(k) calMarks.push({dayKey:k});
  });
  allOrders().forEach(o=>{
    if(!canAdminSeeOrder(o)||!matchesOwnerFilter(o)) return;
    const k=typeof confirmedBookingDayKey==='function'?confirmedBookingDayKey(o):'';
    if(k) calMarks.push({dayKey:k});
  });
  const dispatcher=typeof isDispatcherCompany==='function' && isDispatcherCompany(currentOwnCompany());
  const hasPark=typeof companyHasOwnPark==='function' && companyHasOwnPark(currentOwnCompany());
  const compact=adminParkListCompactActive();
  const metricsHtml=compact
    ? `<div class="park-filter-chips board-metrics" role="list">
      <span class="park-chip on" role="listitem"><span>Входящие</span><b>${orders.length}</b></span>
      <span class="park-chip${waitBook?' warn':''}" role="listitem"><span>Ждут бронь</span><b>${waitBook}</b></span>
      <span class="park-chip ok" role="listitem"><span>Бронь ок</span><b>${okBook}</b></span>
      <span class="park-chip${rush?' warn':''}" role="listitem"><span>Срочно</span><b>${rush}</b></span>
    </div>`
    : `<div class="board-metrics">
      <div class="m"><span>Входящие</span><b>${orders.length}</b></div>
      <div class="m"><span>Ждут бронь</span><b class="${waitBook?'warn':''}">${waitBook}</b></div>
      <div class="m"><span>Бронь ок</span><b class="ok">${okBook}</b></div>
      <div class="m"><span>Срочно</span><b class="${rush?'warn':''}">${rush}</b></div>
    </div>`;
  const hintHtml=compact?'':`<p class="cat-panel-hint">${esc(adminParkContextHintHtml())}</p>`;
  const calHtml=adminOrdersCalHtml(calMarks, {compact});
  const cal=ensureAdminOrdersCal();
  const dayPanel=cal.from?adminCalDayBookingsPanelHtml(cal.from, orders):'';
  const head=`<div class="board-head orders-board-head">
    ${hintHtml}
    ${adminOrdersBulkBarHtml()}
    ${metricsHtml}
  </div>`;
  if(!orders.length){
    return `${calHtml}${dayPanel}${head}<div class="admin-cards"><div class="empty">Входящих нет. Заявки с портала заказчика появляются здесь.</div></div>`;
  }
  const myCo=currentOwnCompany();
  const cards=orders.map(o=>{
    const usesMyFleet=typeof adminOrderUsesMyFleet==='function'?adminOrderUsesMyFleet(o):isMyFirmOrder(o);
    const firmId=usesMyFleet&&typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):(myCo&&myCo.id);
    const drvList=firmId?fleetDriversForCompany(firmId):[];
    const bookedPlate=String(o.bookedPlate||'').trim();
    const curPlate=String(o.vehiclePlate||'').trim();
    const platePack=adminFleetPlateOptionsForOrder(o, firmId, {bookedPlate, currentPlate:curPlate});
    const freeList=typeof freeOwnFleetForOrder==='function'?freeOwnFleetForOrder(o):(firmId?fleetVehiclesForCompany(firmId):[]).filter(v=>vehicleFitsOrder(v,o));
    const drvOpts=`<option value="" selected>— выберите водителя —</option>`+drvList.map(d=>`<option value="${esc(d.name)}">${esc(d.name)}</option>`).join('');
    const plateOpts=platePack.html;
    const margin=typeof logistMarginLine==='function'?logistMarginLine(o):'';
    const reqBook=typeof isBookingRequested==='function' && isBookingRequested(o);
    const okB=typeof isBookingConfirmed==='function' && isBookingConfirmed(o);
    const bookLine=reqBook
      ? `<p class="rate-missing">Запрос брони ${esc(bookedPlate)} — подтвердите, тогда дата подачи попадёт в календарь.</p>`
      : okB
        ? `<p class="order-money">Бронь ${esc(bookedPlate)} подтверждена · в календаре ${esc(o.vehicleAt?dayOnly(o.vehicleAt):'')}</p>`
        : o.bookStatus==='rejected'
          ? `<p class="hint">Бронь ${esc(bookedPlate)} отклонена</p>`
          : '';
    return `<div class="ex-card">
      <div class="order-card-head">
        ${adminOrderPickHtml(o)}
        <h3>№${esc(adminOrderSeqNo(o))}${esc(orderDayLabelSuffix(o.dayNumber))}</h3>
      </div>
      <p>${esc(dateTime(o.createdAt))}</p>
      <p>Заказчик: <strong style="color:var(--text)">${esc(o.customer||'—')}</strong></p>
      ${typeof orderEzzCustomerNumberLineHtml==='function'?orderEzzCustomerNumberLineHtml(o):''}
      <span class="ex-badge">${o.fulfillment==='direct'?'свой парк':'срочно · ставка логиста'}</span>
      <p class="ex-route">${esc(routeText(o))}</p>
      ${orderScheduleLines(o, false)}
      <p style="margin-top:6px">ТС нужно: <strong style="color:var(--text)">${esc(orderReqText(o)||'не указано')}</strong>${bookedPlate?` · ${esc(bookedPlate)}`:''}</p>
      ${bookLine}
      ${margin?`<p class="order-money">${esc(margin)}</p>`:''}
      ${!hasPark||!usesMyFleet?`
      <p class="hint">${!usesMyFleet?'Заказ другой фирмы — назначение только своим парком на свои заявки.':(dispatcher?'Своего парка нет. На бирже вы заказчик перевозки.':'Своего парка нет. Включите «Диспетчер» в справочнике — появится Биржа.')}</p>
      <div class="ex-actions">
        ${usesMyFleet&&dispatcher?`<button type="button" class="primary pub-exchange" data-id="${o.id}">Биржа</button>`:''}
        <button type="button" class="secondary open-rates" data-id="${o.id}">Карточка</button>
      </div>
      `:`
      <p class="hint">${freeList.length
        ?`Свободно своих под заявку: ${freeList.length}. Сначала Парк${dispatcher?' — остаток на Биржу':''}.`
        :(dispatcher?'Свободных своих нет. Остаток — Биржа.':'Свободных своих нет.')}</p>
      <div class="ex-assign-box">
        ${reqBook?`<div class="ex-actions" style="margin-bottom:8px">
          <button type="button" class="primary in-book-ok" data-id="${o.id}">Подтвердить бронь</button>
          <button type="button" class="secondary in-book-no" data-id="${o.id}">Отклонить бронь</button>
        </div>`:''}
        <label for="ex-drv-${o.id}">Водитель своего парка</label>
        <select id="ex-drv-${o.id}">${drvOpts||`<option value="">— нет водителей —</option>`}</select>
        <label for="ex-plate-${o.id}">Авто</label>
        <select id="ex-plate-${o.id}">${plateOpts||`<option value="">— нет авто в парке —</option>`}</select>
        ${platePack.hintHtml||''}
        ${platePack.okCount===0&&platePack.allCount?`<p class="hint">${esc(platePack.emptyHint)}</p>`:''}
        <div class="park-ex-cta">
          <button type="button" class="${freeList.length||!dispatcher?'primary':'secondary'} ex-assign" data-id="${o.id}">Назначить</button>
          ${dispatcher?`<button type="button" class="${freeList.length?'secondary':'primary'} pub-exchange" data-id="${o.id}">Биржа</button>`:''}
        </div>
        <button type="button" class="secondary open-rates" data-id="${o.id}">Карточка</button>
      </div>`}
    </div>`;
  }).join('');
  return `${calHtml}${dayPanel}${head}<div class="admin-cards">${cards}</div>`;
}
