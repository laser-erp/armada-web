/* Функции из admin.js (renderAdmin) — перенесено без изменений, фаза 7.4. Грузится ДО admin.js. */
function renderAdmin(){
  updateAdminInboxBadge();
  updateAdminOverdueBadge();
  updateAdminEtrnSignBadge();
  updateAdminInboxBanner();
  maybeNotifyAdminInboxUpdates();
  const billBanner=$('admin-billing-banner');
  if(billBanner){
    let txt=billingBannerForAdmin();
    const spBlocked=currentAdmin&&currentAdmin.spaceId&&typeof findSpaceById==='function'?findSpaceById(currentAdmin.spaceId):null;
    if(spBlocked&&spBlocked.blocked){
      const blockMsg='Кабинет заблокирован оператором платформы. Работа недоступна — свяжитесь с поддержкой.';
      txt=txt?`${txt} ${blockMsg}`:blockMsg;
    }
    billBanner.textContent=txt||'';
    billBanner.style.display=txt?'block':'none';
    billBanner.classList.toggle('billing-info', !!txt && !(spBlocked&&spBlocked.blocked) && !(typeof adminBillingBannerUrgent==='function'&&adminBillingBannerUrgent())); /* телефон: без срочного — не показываем (adm-mobile-compact.js) */
  }
  updateAdminChrome();
  syncAdminOrdersViewToggle();
  if(typeof syncAdminFilterMobile==='function') syncAdminFilterMobile();
  syncAdminParkListChrome();
  const ordersView=adminOrdersView();
  if(state.adminFilter==='eto'){
    $('admin-list').innerHTML=renderAdminEtoBoard();
    wireAdminShiftAdmissionBoard();
    wireAdminAutoClosedShiftOdo();
    finishAdminNavPerf();
    return;
  }
  if(ordersView==='kanban'){
    const orders=adminKanbanOrdersPool();
    $('admin-list').innerHTML=orders.length
      ?renderAdminKanbanBoard(orders)
      :'<div class="empty">Нет заявок для канбана</div>';
    wireAdminOrderListActions(orders);
    wireKanbanAssignModal();
    finishAdminNavPerf();
    return;
  }
  if(ordersView==='timeline'){
    $('admin-list').innerHTML=typeof renderAdminDayTimelineBoard==='function'
      ?renderAdminDayTimelineBoard()
      :'<div class="empty">Лента дня недоступна</div>';
    if(typeof wireAdminDayTimeline==='function') wireAdminDayTimeline();
    finishAdminNavPerf();
    return;
  }
  const listRoot=$('admin-list');
  if(listRoot&&listRoot.querySelector('.day-tl-wrap')){
    listRoot.innerHTML='<div class="empty" aria-busy="true">Загрузка списка…</div>';
    syncAdminParkListChrome();
  }
  let orders;
  try{
    orders=filteredOrders();
  }catch(err){
    console.error('renderAdmin list', err);
    if(listRoot) listRoot.innerHTML='<div class="empty">Не удалось загрузить список. Обновите страницу.</div>';
    finishAdminNavPerf();
    return;
  }
  pruneAdminOrderSelection(orders.map(o=>o.id).filter(Boolean));
  alignAdminOrdersCalToData(orders);
  if(state.adminFilter==='exchange'){
    $('admin-list').innerHTML=renderAdminExchangeBoard(orders);
    wireAdminExchangeBoard(orders);
    return;
  }
  if(state.adminFilter==='overdue'){
    $('admin-list').innerHTML=renderAdminOverdueBoard(orders);
    wireAdminOverdueBoard();
    wireAdminOrderListActions(orders);
    return;
  }
  if(state.adminFilter==='inbox'){
    $('admin-list').innerHTML=renderAdminInboxBoard(orders);
    syncAdminParkListChrome();
    syncAdminParkHintBtn();
    document.querySelectorAll('#admin-list .ex-assign').forEach(b=>b.onclick=()=>assignExchangeToOwn(b.dataset.id));
    document.querySelectorAll('#admin-list .pub-exchange').forEach(b=>b.onclick=()=>publishToExchange(b.dataset.id));
    document.querySelectorAll('#admin-list .in-book-ok').forEach(b=>b.onclick=()=>confirmOrderBooking(b.dataset.id));
    document.querySelectorAll('#admin-list .in-book-no').forEach(b=>b.onclick=()=>rejectOrderBooking(b.dataset.id));
    document.querySelectorAll('#admin-list .open-rates').forEach(b=>b.onclick=(e)=>{ e.stopPropagation(); openDetail(b.dataset.id); });
    wireFleetAssignFillButtons($('admin-list')||document);
    wireAdminOrdersCalControls();
    wireAdminOrderDeleteUi(orders);
    updateAdminOrderPickUi();
    markAllAdminInboxSeen();
    return;
  }
  if(!orders.length){
    const checklist='';
    let emptyHint=(state.adminFilter||'all')==='etrn-sign'
      ? 'Нет заказов, где нужна ваша подпись перевозчика (T2).'
      : (state.adminFilter||'all')==='etrn-wait-customer'
      ? 'Нет заказов, где ждём подпись заказчика (T1).'
      : (state.adminFilter||'all')==='etrn-wait-driver'
      ? 'Нет заказов, где ждём подпись водителя/перевозчика (T2/T4).'
      : (state.adminFilter||'all')==='overdue'
      ? 'Нет просроченных заявок (подача в прошлом, рейс не начат).'
      : isSuperAdmin()
      ? 'Пока нет заявок в выбранном кабинете. Переключите «Все кабинеты» или фирму с заказами (например «ИП Нечаев»).'
      : 'Пока нет заявок. Пройдите чеклист в «Настройки кабинета» и нажмите + Заказ';
    if(isSuperAdmin() && (state.adminOwnerFilter||'all')!=='all'){
      const sid=state.adminOwnerFilter;
      const sp=typeof findSpaceById==='function'?findSpaceById(sid):null;
      const totalAll=(state.orders||[]).length;
      const inCab=(state.orders||[]).filter(o=>typeof orderSpaceId==='function'&&orderSpaceId(o)===sid).length;
      if(totalAll>0 && inCab===0){
        emptyHint=`В кабинете «${sp&&sp.name||'выбранный'}» заказов нет (в системе ${totalAll} за другие фирмы). Выберите нужный кабинет в фильтре сверху.`;
      }
    }
    if((state.adminFilter||'all')==='all' && adminOrdersView()==='list'){
      const cal=ensureAdminOrdersCal();
      const calHtml=adminOrdersCalHtml([]);
      const calDayPanel=cal.from?adminCalDayBookingsPanelHtml(cal.from, []):'';
      const filtersHtml=adminOrdersFiltersHtml([]);
      $('admin-list').innerHTML=`${calHtml}${calDayPanel}${filtersHtml}<div class="empty">${emptyHint}</div>`;
      syncAdminParkListChrome();
      wireAdminOrdersCalControls();
      finishAdminNavPerf();
      return;
    }
    $('admin-list').innerHTML=`${checklist}<div class="empty">${emptyHint}</div>`;
    return;
  }
  const filtOrders=renderAdminListBody(orders); // фаза 7.4 (пачка 26): сборка списка и кнопки — в adm-render-admin-list.js
  renderAdminListWire(filtOrders);
}
