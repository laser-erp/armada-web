/* АРМАДА customer-portal — форма заказа: список перевозчиков, календарь даты подачи, расстояние по маршруту. Фаза 7.4: деление customer-portal-part10.js, перенос без изменений. */
function paintCustomerFleetOptions(){
  const box=$('cust-fleet-box');
  const sel=$('cust-book-plate');
  const hint=$('cust-fleet-hint');
  const fh=$('cust-fulfill-hint');
  const carrier=customerCarrierForForm();
  const hasPark=carrier&&typeof companyHasOwnPark==='function' && companyHasOwnPark(carrier);
  const fulfillSel=$('cust-fulfillment');
  const directOpt=fulfillSel&&fulfillSel.querySelector('option[value="direct"]');
  if(directOpt) directOpt.hidden=!hasPark;
  if(!hasPark && fulfillSel) fulfillSel.value='logist';
  const mode=customerSelectedFulfillment();
  if(fh){
    fh.textContent=!hasPark
      ?'Диспетчер подберёт перевозчика под вашу заявку.'
      :(mode==='direct'
      ?'Машину из парка перевозчика лучше забронировать заранее. После подтверждения брони дата появится в календаре.'
      :'Срочная заявка — диспетчер подберёт перевозчика как можно скорее. Свободную машину можно запросить; дата в календаре — после подтверждения.');
  }
  if(box) box.style.display=hasPark?'':'none';
  if(!hasPark || !sel) return;
  const payloadTons=customerWeightTons();
  const reqs=typeof customerFleetReqsFromForm==='function'?customerFleetReqsFromForm():{reqPayloadTons:payloadTons>0?payloadTons:null, reqBodyType:customerSelectedBodyType()};
  const at=typeof readCustomerVehicleAt==='function'?readCustomerVehicleAt():null;
  const list=(carrier && typeof availableFleetForCustomer==='function')
    ? availableFleetForCustomer(carrier.id, reqs, at)
    : [];
  const prev=sel.value;
  sel.innerHTML=`<option value="">Не бронировать — диспетчер подберёт</option>`+
    list.map(v=>{
      const spec=typeof vehicleSpecText==='function'?vehicleSpecText(v):'';
      return `<option value="${esc(v.plate)}">${esc(v.plate)}${spec?' · '+esc(spec):''}${v.makeModel?' · '+esc(v.makeModel):''}</option>`;
    }).join('');
  if(prev && list.some(v=>v.plate===prev)) sel.value=prev;
  if(hint){
    let msg=list.length
      ?`Свободно ${list.length}. Запрос брони подтвердит перевозчик — после этого дата подачи будет в календаре.`
      :'Сейчас свободных машин нет — диспетчер подберёт как можно скорее (свой парк или партнёры).';
    if(typeof orderVehicleWeightUnknown==='function'&&orderVehicleWeightUnknown(reqs)) msg+=' Вес не указан — подбор по тоннажу не применяется.';
    // причины «не подходит» (тип кузова, перегруз, способы погрузки) — cabinets/shared/vehicle-load-methods.js
    if(typeof vehicleMismatchReasons==='function'){
      const parkVeh=fleetVehiclesForCompany(carrier.id);
      if(!list.length&&parkVeh.length){
        const why=[...new Set(parkVeh.flatMap(v=>vehicleMismatchReasons(v, reqs)))].slice(0,3);
        if(why.length) msg+=' Не подходят: '+why.join('; ')+'.';
      }
      if(typeof vehicleLoadMethodsNote==='function'&&list.some(v=>vehicleLoadMethodsNote(v, reqs))) msg+=' Способы погрузки у части машин не подтверждены — уточните у перевозчика.';
    }
    hint.textContent=msg;
  }
  if(box) box.style.display='';
}

function ensureCustomerBookingCalDelegated(){
  if(window._armadaCustCalDelegated) return;
  window._armadaCustCalDelegated=1;
  document.addEventListener('click',ev=>{
    const root=ev.target.closest('#cust-book-cal');
    if(!root) return;
    const dayBtn=ev.target.closest('[data-cust-cal-day]');
    if(dayBtn && !dayBtn.disabled){
      ev.preventDefault();
      const key=dayBtn.getAttribute('data-cust-cal-day');
      customerCal.from=customerCal.from===key?null:key;
      setCustomerPortalTab('orders');
      renderCustomerPortal();
      return;
    }
    if(ev.target.closest('[data-cal-prev]')){
      ev.preventDefault();
      customerCal.month--;
      if(customerCal.month<0){ customerCal.month=11; customerCal.year--; }
      renderCustomerPortal();
      return;
    }
    if(ev.target.closest('[data-cal-next]')){
      ev.preventDefault();
      customerCal.month++;
      if(customerCal.month>11){ customerCal.month=0; customerCal.year++; }
      renderCustomerPortal();
      return;
    }
    if(ev.target.closest('[data-cal-reset]')){
      ev.preventDefault();
      customerCal.from=null;
      renderCustomerPortal();
    }
  });
}

function paintCustomerBookingCal(){
  ensureCustomerBookingCalDelegated();
  const box=$('cust-book-cal');
  if(!box || typeof monthCalHtml!=='function') return;
  const marked=new Set();
  customerOrders().forEach(o=>{
    if(!o||o.cancelledAt) return;
    let k=typeof confirmedBookingDayKey==='function'?confirmedBookingDayKey(o):'';
    // 17.12: для заказчика подтверждённая подача — и назначенные водитель/ТС, и закрытая заявка
    // (в staging заявки закрыты без bookStatus, поэтому точек не было — см. отчёт 33).
    if(!k&&o.vehicleAt&&typeof dayKeyFromIso==='function'){
      const assigned=(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o))
        ||(typeof orderHasEffectiveAssignment==='function'&&orderHasEffectiveAssignment(o))
        ||(typeof looksClosedOrder==='function'&&looksClosedOrder(o))
        ||(o.driverName&&o.vehiclePlate&&!(typeof waitingLogistDriver==='function'&&waitingLogistDriver(o.driverName)));
      if(assigned) k=dayKeyFromIso(o.vehicleAt);
    }
    if(k) marked.add(k);
  });
  const title=customerCal.from
    ?(typeof driverHistDayLabel==='function'?driverHistDayLabel(customerCal.from):customerCal.from)
    :'Точка — подтверждённая бронь на дату подачи';
  box.innerHTML=monthCalHtml(customerCal, marked, {
    id:'cust-book-cal-inner',
    dayAttr:'data-cust-cal-day',
    period:title,
    showReset:!!customerCal.from
  });
  const prev=box.querySelector('[data-cal-prev]');
  const next=box.querySelector('[data-cal-next]');
  const reset=box.querySelector('[data-cal-reset]');
  if(prev) prev.onclick=()=>{ customerCal.month--; if(customerCal.month<0){ customerCal.month=11; customerCal.year--; } renderCustomerPortal(); };
  if(next) next.onclick=()=>{ customerCal.month++; if(customerCal.month>11){ customerCal.month=0; customerCal.year++; } renderCustomerPortal(); };
  if(reset) reset.onclick=()=>{ customerCal.from=null; renderCustomerPortal(); };
  box.querySelectorAll('[data-cust-cal-day]').forEach(btn=>{
    btn.onclick=()=>{
      const key=btn.getAttribute('data-cust-cal-day');
      customerCal.from=customerCal.from===key?null:key;
      setCustomerPortalTab('orders');
      renderCustomerPortal();
    };
  });
}

async function refreshCustomerRouteKm(){
  const load=(($('cust-load')||{}).value||'').trim();
  const unload=(($('cust-unload')||{}).value||'').trim();
  const hint=$('cust-route-km-hint');
  const co=findCompanyById(currentCustomer&&currentCustomer.companyId);
  const carrier=safeCarrierOwnCompanyForSpace(co&&co.spaceId||currentCustomer&&currentCustomer.spaceId);
  const fin=carrier?financeForCompanyId(carrier.id):normalizeFinance(state.finance);
  if(load.length<4 || unload.length<4){
    customerRouteKm=null;
    customerRouteGeometry=null;
    renderCustomerRouteMap(null);
    updateCustomerTripModeDisplay(fin);
    if(hint) hint.textContent='Укажите адреса — построим маршрут для грузового транспорта.';
    updateCustomerPricePreview();
    return;
  }
  if(customerRouteBusy) return;
  customerRouteBusy=true;
  if(hint) hint.textContent='Строим маршрут для грузового транспорта…';
  try{
    const geom=typeof estimateRouteGeometry==='function'?await estimateRouteGeometry(load, unload):null;
    customerRouteGeometry=geom;
    customerRouteKm=geom&&geom.km>0?geom.km:null;
    renderCustomerRouteMap(geom);
    updateCustomerTripModeDisplay(fin);
    if(hint){
      hint.textContent=customerRouteKm
        ?`≈ ${customerRouteKm} км · ${tripModeLabel(customerInferTripMode(customerRouteKm, fin))}. Маршрут для грузовиков (ориентир; знаки 3,5т и габариты учитываются при уточнении диспетчером).`
        :'Маршрут не определился — заявку можно отправить, детали уточнит перевозчик.';
    }
  }catch(_){
    customerRouteKm=null;
    customerRouteGeometry=null;
    renderCustomerRouteMap(null);
    updateCustomerTripModeDisplay(fin);
    if(hint) hint.textContent='Маршрут не определился — заявку можно отправить, детали уточнит перевозчик.';
  }
  customerRouteBusy=false;
  updateCustomerPricePreview();
}

/** БАГИ №149 п.2: каталог тарифов (общие правила) у заказчика — один раз за сессию, без цикла (№167):
 *  внешние вызовы (пересчёт ориентира) запускают загрузку только первый раз; при неудаче — один повтор по таймеру
 *  не раньше чем через 30 с (unref), дальше запросов нет. Токен — текущий (заказчика), sync-вход не делаем. */
