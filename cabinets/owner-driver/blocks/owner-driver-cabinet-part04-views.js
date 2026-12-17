/* АРМАДА owner-driver-cabinet — переключение разделов, главная, список рейсов. Фаза 7.4: деление owner-driver-cabinet-part04.js, перенос без изменений. */
function ownerDriverShowView(view){
  const v=view||'home';
  if((v==='counterparties'||v==='counterparty-edit')&&!ownerDriverCounterpartyModuleEnabled()){
    ownerDriverShowView('home');
    return;
  }
  if(v==='vehicle'&&!ownerDriverVehicleNavEnabled()){
    ownerDriverShowView('home');
    return;
  }
  const navId=
    v==='home'?'od-nav-home':
    v==='trips'?'od-nav-trips':
    v==='create'?'od-nav-create':
    v==='exchange'?'od-nav-exchange':
    v==='vehicle'?'od-nav-vehicle':
    v==='tariff'?(ownerDriverIsDesktop()?'od-nav-tariff':'od-nav-more'):
    v==='profile'?'od-nav-profile':
    v==='settings'||v==='requisites'?'od-nav-profile':
    'od-nav-counterparties';
  ownerDriverSetNav(navId);
  const moreMenu=$('od-nav-more-menu');
  if(moreMenu) moreMenu.hidden=true;
  const moreBtn=$('od-nav-more');
  if(moreBtn) moreBtn.setAttribute('aria-expanded','false');
  if(typeof ownerDriverSyncMobileNav==='function') ownerDriverSyncMobileNav(v);
  if(v==='home') renderOwnerDriverHome();
  else if(v==='trips') renderOwnerDriverTrips();
  else if(v==='create') renderOwnerDriverCreateForm();
  else if(v==='exchange') renderOwnerDriverExchange();
  else if(v==='vehicle') renderOwnerDriverVehicle();
  else if(v==='tariff') renderOwnerDriverTariff();
  else if(v==='profile') renderOwnerDriverProfile();
  else if(v==='theme'&&typeof renderOwnerDriverTheme==='function') renderOwnerDriverTheme();
  else if(v==='settings') renderOwnerDriverSettings();
  else if(v==='requisites') renderOwnerDriverRequisites();
  else if(v==='doc-expiry') renderOwnerDriverDocExpiry();
  else if(v==='counterparty-edit') renderOwnerDriverCounterpartyForm(ownerDriverEditCounterpartyId);
  else renderOwnerDriverCounterparties();
  if(typeof ownerDriverUpdateChrome==='function') ownerDriverUpdateChrome(v);
}

function renderOwnerDriverHome(){
  const el=$('owner-driver-view');
  if(!el) return;
  const co=ownerDriverOwnCompany();
  const fleet=ownerDriverFleetVehicles();
  const vid=ownerDriverResolveVehicleId();
  const veh=fleet.find(v=>v.id===vid)||null;
  const st=typeof driverHomeStats==='function'?driverHomeStats():{pay:0,km:0,kmHint:'',done:0,activeCount:0,shiftVal:'—',shiftCls:''};
  const pay=st.pay?((typeof fmt==='function'?fmt(st.pay):st.pay)+' ₽'):'—';
  const kmHtml=typeof driverDayKmHtml==='function'?driverDayKmHtml({km:st.km,hint:st.kmHint}):`<b>${typeof esc==='function'?esc(st.km!=null?st.km:'—'):'—'}</b>`;
  const firmLine=co?`<p class="hint owner-driver-hint">Фирма: <b>${esc(co.name||'—')}</b></p>`:'';
  const vehLine=veh?`<p class="hint owner-driver-hint">Авто: <b>${esc(veh.plate||'—')}</b>${veh.makeModel?' · '+esc(veh.makeModel):''}</p>`:(fleet.length?'<p class="hint">Выберите авто во вкладке «Машина».</p>':'');
  const addVehChecklist=!fleet.length?ownerDriverHomeAddVehicleBlockHtml():'';
  const activeHint=st.activeCount?`<p class="hint">Активных рейсов: <b>${esc(String(st.activeCount))}</b> — продолжите во вкладке «Рейсы».</p>`:'';
  const noShift=!st.s||String(st.shiftVal||'')==='Нет';
  // 14.12 БАГИ №217: кнопка открыть смену была только в скрытом #input-bar (унаследованном от кабинета водителя).
  const shiftBtn=noShift?'<button type="button" class="primary" id="od-open-shift">Открыть смену</button>':'';
  const emptyHint=!st.activeCount&&noShift?'<p class="hint owner-driver-empty">Нет рейсов. Откройте смену или создайте заказ.</p>':'';
  el.innerHTML=`
    <h2 class="owner-driver-h2">Главная</h2>
    ${firmLine}
    ${vehLine}
    ${addVehChecklist}
    ${emptyHint}
    ${shiftBtn}
    ${activeHint}
    <div class="driver-home-summary owner-driver-summary">
      <div class="m"><span>Смена</span><b class="${esc(st.shiftCls||'')}">${esc(st.shiftVal||'—')}</b></div>
      <div class="m"><span>Км сегодня</span>${kmHtml}</div>
      <div class="m"><span>Закрыто заказов</span><b>${esc(String(st.done!=null?st.done:0))}</b></div>
      ${typeof ownerDriverEconomicsTilesHtml==='function'?ownerDriverEconomicsTilesHtml():`<div class="m"><span>Заработок сегодня</span><b class="accent">${esc(pay)}</b></div>`}
    </div>`;
  if(!fleet.length) ownerDriverWireVehicleSpecsForm(-1);
  const ob=$('od-open-shift');
  if(ob) ob.onclick=()=>{ if(typeof openShift==='function') openShift(); };
  ownerDriverSyncSidebarHead();
}

function renderOwnerDriverTrips(){
  const el=$('owner-driver-view');
  if(!el) return;
  const rows=ownerDriverMyOrders();
  if(!rows.length){
    el.innerHTML=`${ownerDriverDirectoryNoticeHtml()}<h2 class="owner-driver-h2">Рейсы</h2><p class="hint">Пока нет заказов. Создайте заказ во вкладке «Создать».</p>`;
    return;
  }
  const html=rows.map(o=>{
    const route=typeof routeText==='function'?routeText(o):`${o.loading||''} → ${o.unloading||''}`;
    const st=typeof statusText==='function'?statusText(o):'—';
    const km=ownerDriverOrderKm(o);
    const kmLbl=km!=null?(typeof fmt==='function'?fmt(km):km):'—';
    const cust=esc(o.customer||'—');
    const open=typeof looksClosedOrder==='function'?!looksClosedOrder(o):false;
    const acts=open?`<button type="button" class="primary od-trip-continue" data-id="${esc(o.id)}">Продолжить рейс</button>`:'';
    return `<article class="owner-driver-trip" data-order-id="${esc(o.id)}">
      <div class="owner-driver-trip-head"><b>№${esc(o.sequentialNumber)}</b><span class="st">${esc(st)}</span></div>
      <div class="meta">${esc(route)}</div>
      <div class="meta">Заказчик: ${cust} · ${esc(kmLbl)} км · ${esc(ownerDriverOrderPriceLabel(o))}</div>
      ${typeof ownerDriverTripEconomicsHtml==='function'?ownerDriverTripEconomicsHtml(o):''}
      ${acts}
      ${ownerDriverTripDocsHtml(o)}
    </article>`;
  }).join('');
  el.classList.remove('owner-driver-narrow');
  el.innerHTML=`${ownerDriverDirectoryNoticeHtml()}<h2 class="owner-driver-h2">Рейсы</h2><p class="hint">Закрытые — здесь; активный рейс — «Продолжить рейс» (смена, одометры, ЕТО).</p>
    <div class="owner-driver-trip-list owner-driver-only-mobile">${html}</div>
    <div class="owner-driver-table-wrap owner-driver-only-desktop">${ownerDriverTripsTableHtml(rows)}</div>`;
  ownerDriverWireTripDocs(el);
  el.querySelectorAll('.od-trip-continue').forEach(b=>{
    b.onclick=()=>ownerDriverEnterDriverWorkflow(b.dataset.id);
  });
}

