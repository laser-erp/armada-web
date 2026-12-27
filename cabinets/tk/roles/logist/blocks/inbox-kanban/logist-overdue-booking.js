/* Просроченные заявки, подтверждение брони, чек-лист пилота — перенесено из admin.js без изменений, фаза 7.4. */
async function promptRescheduleOverdueOrder(orderId){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o) return;
  const cur=o.vehicleAt&&typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(o.vehicleAt):'';
  const input=window.prompt(`Новая дата и время подачи (ДД.ММ.ГГГГ ЧЧ:ММ).\nСейчас: ${cur||'—'}`, cur||'');
  if(input==null) return;
  const parts=String(input).trim().split(/\s+/);
  const iso=typeof fromRuDateTimeParts==='function'?fromRuDateTimeParts(parts[0]||'', parts[1]||'09:00'):null;
  if(!iso){ alert('Не удалось разобрать дату'); return; }
  const reason=window.prompt('Причина переноса (увидит в истории):','Перенос даты подачи');
  if(reason==null) return;
  if(typeof rescheduleOrderVehicleAt==='function'){
    const r=await rescheduleOrderVehicleAt(orderId, iso, reason);
    if(!r.ok){ alert(r.message||'Не сохранилось'); return; }
    renderAdmin();
  }
}
function renderAdminOverdueBoard(orders){
  const head=`<div class="overdue-board-head">
    <p class="hint warn-close">Подача в прошлом, рейс не начат. Такие заявки сами <strong>не отменяются</strong> — перенесите дату или отмените.</p>
  </div>`;
  if(!orders.length) return `${head}<div class="empty">Нет просроченных заявок</div>`;
  const rows=orders.map(o=>{
    const when=o.vehicleAt&&typeof formatRuDateTimeAt==='function'?formatRuDateTimeAt(o.vehicleAt):'без даты';
    const route=typeof routeText==='function'?routeText(o):'';
    return `<article class="overdue-order-row" data-order-card="${esc(o.id)}">
      <div class="overdue-order-main" data-overdue-open="${esc(o.id)}" role="button" tabindex="0">
        <h3>№${esc(typeof adminOrderSeqNo==='function'?adminOrderSeqNo(o):o.id)} · ${esc(o.customer||'—')}</h3>
        <p class="hint">Подача: <strong>${esc(when)}</strong> · ${esc(route)}</p>
        <p>${esc(o.driverName||'—')} · ${esc(o.vehiclePlate||'—')}</p>
      </div>
      <div class="overdue-order-actions">
        <button type="button" class="primary overdue-reschedule" data-id="${esc(o.id)}">Перенести дату</button>
        <button type="button" class="secondary cancel-order" data-id="${esc(o.id)}">Отменить</button>
        <button type="button" class="secondary open-rates" data-id="${esc(o.id)}">Карточка</button>
      </div>
    </article>`;
  }).join('');
  return `${head}<div class="overdue-order-list">${rows}</div>`;
}
function wireAdminOverdueBoard(){
  /* нажатие на заявку — карточка (на телефоне кнопки «Карточка» нет, макет 18.11) */
  document.querySelectorAll('#admin-list [data-overdue-open]').forEach(el=>{
    el.onclick=()=>{ if(typeof openDetail==='function') openDetail(el.dataset.overdueOpen); };
  });
  document.querySelectorAll('#admin-list .overdue-reschedule').forEach(b=>{
    b.onclick=e=>{ e.stopPropagation(); promptRescheduleOverdueOrder(b.dataset.id); };
  });
}
/* logist-exchange-publish: unpublishFromExchange … publishToExchange → cabinets/.../logist-exchange-publish.js */
async function confirmOrderBooking(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o || !String(o.bookedPlate||'').trim()){ alert('Нет запроса брони'); return; }
  if(!isMyFirmOrder(o) && !adminSuperUiActive()){ alert('Чужой заказ'); return; }
  if(typeof vehicleBusyAt==='function' && vehicleBusyAt(o.bookedPlate, o.vehicleAt, o.id)){
    alert('Эта машина уже занята на это время. Выберите другое авто или отклоните запрос.');
    return;
  }
  if(!(await armadaAsk(`Подтвердить бронь ${o.bookedPlate} на ${o.vehicleAt?formatRuDateTimeAt(o.vehicleAt):'указанную подачу'}? Дата появится в календаре у вас и у заказчика.`))) return;
  stampConfirmedBooking(o, o.bookedPlate);
  bumpDataEpoch('book-confirm');
  upsertOrder(o);
  persist();
  renderAdmin();
}
async function rejectOrderBooking(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o || !String(o.bookedPlate||'').trim()){ alert('Нет запроса брони'); return; }
  if(!isMyFirmOrder(o) && !adminSuperUiActive()){ alert('Чужой заказ'); return; }
  if(!(await armadaAsk(`Отклонить бронь ${o.bookedPlate}? Заказчик увидит отказ, точка в календаре не появится.`))) return;
  o.bookStatus='rejected';
  o.bookRejectedAt=new Date().toISOString();
  bumpDataEpoch('book-reject');
  upsertOrder(o);
  persist();
  renderAdmin();
}
/* assignExchangeToOwn → logist-fleet-assign.js */
function clearAdminUiForDeletedOrders(ids){
  const delSet=new Set((ids||[]).filter(Boolean));
  if(typeof clearClaimOrderIdIfDeleted==='function') clearClaimOrderIdIfDeleted(delSet);
  if(state.detailId && delSet.has(state.detailId)){
    state.detailId=null;
    if(typeof armadaDetailContextClear==='function') armadaDetailContextClear();
    if($('admin-detail')&&$('admin-detail').classList.contains('show')) show('admin');
  }
}
/* logist-exchange-claim: openClaimExchange … confirmClaimExchangeAfterGuard → cabinets/.../logist-exchange-claim.js */
/* logist-exchange-wire: wireAdminExchangeBoard → cabinets/.../logist-exchange-wire.js */
/* logist-exchange-board: renderAdminExchangeBoard → cabinets/.../logist-exchange-board.js */
/* logist-inbox-board: renderAdminInboxBoard → cabinets/.../logist-inbox-board.js */
function pilotSetupChecklistHtml(){
  const co=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  if(!co) return '';
  const sid=co.spaceId||currentSpaceId();
  const veh=(typeof fleetVehiclesForCompany==='function'?fleetVehiclesForCompany(co.id):[]).length;
  const drv=(typeof fleetDriversForCompany==='function'?fleetDriversForCompany(co.id):[]).length;
  const cust=(state.companies||[]).filter(c=>c.spaceId===sid && typeof companyHasRole==='function' && companyHasRole(c,'customer')).length;
  const fin=typeof financeForCompanyId==='function'?financeForCompanyId(co.id):null;
  const hasTariff=fin&&(+(fin.defaultRatePerKmCash||0)>0 || +(fin.defaultRatePerHourWork||0)>0);
  const orders=(state.orders||[]).filter(o=>o&&o.spaceId===sid).length;
  if(orders>0 && veh>0 && drv>0 && cust>0 && hasTariff) return '';
  const items=[
    {ok:veh>0, label:'Добавьте машину (Настройки кабинета → Свой автопарк)'},
    {ok:drv>0, label:'Водители с PIN (Настройки кабинета → Сотрудники)'},
    {ok:cust>0, label:'Заказчик (Настройки кабинета → Контрагенты → «Заказчик»)'},
    {ok:hasTariff, label:'Тариф ₽/км или ₽/ч (Свой автопарк → Тариф)'},
    {ok:orders>0, label:'Первый заказ (+ Заказ или портал заказчика)'}
  ];
  const rows=items.map(it=>`<li class="${it.ok?'done':''}">${it.ok?'✓':'○'} ${esc(it.label)}</li>`).join('');
  const portal=typeof customerPortalPageUrl==='function'?customerPortalPageUrl({spaceId:sid}):'';
  return `<div class="pilot-setup-card">
    <h3>Старт пилота — чеклист</h3>
    <p class="hint">Заведите машины, водителей и заказчиков — шаги ниже.</p>
    <ul class="pilot-setup-list">${rows}</ul>
    ${portal?`<p class="hint">Портал заказчика: <a href="${esc(portal)}" target="_blank" rel="noopener">${esc(portal)}</a> (раздел «Ссылки»)</p>`:''}
  </div>`;
}
