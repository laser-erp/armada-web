/* АРМАДА driver-cabinet — блок 11 */
function acceptArrive(value){
  syncOpenShiftRuntime();
  const shift=state.shift||findOpenShift();
  if(!shift||shift.endedAt){ state.error='Сначала откройте смену'; renderInput(); return; }
  state.shift=shift;
  let orderId=state.draft&&state.draft.assignedId;
  if(!orderId&&typeof enRouteOrder==='function'){
    const en=enRouteOrder();
    if(en) orderId=en.id;
  }
  const order=state.orders.find(o=>o.id===orderId);
  const blocked=typeof driverOrderStepBlock==='function'?driverOrderStepBlock(order):'';
  if(!order||blocked||order.startOdometer!=null||(order.departOdometer==null&&!order.departAt)){
    state.error=blocked||(order?(order.departOdometer==null&&!order.departAt?'Сначала отметьте выезд («Выехал»)':'Заказ недоступен'):'Заказ не найден');
    state.draft={}; state.orderStep='idle';
    if(typeof upsertShift==='function') upsertShift();
    renderInput(); return;
  }
  const prev=order.previousOdometer??shift.lastOdometerPoint??shift.odometer;
  const minOdo=order.departOdometer!=null?order.departOdometer:prev;
  if(prev==null){ state.error='Нет одометра смены'; renderInput(); return; }
  if(value<minOdo){ state.error=`Одометр не может быть меньше выезда (${minOdo})`; renderInput(); return; }
  order.startOdometer=value;
  order.previousOdometer=prev;
  order.emptyKmBefore=value-prev;
  order.arrivedAt=new Date().toISOString();
  recomputeOrderTimes(order);
  shift.lastOdometerPoint=value;
  if(!shift.orders) shift.orders=[];
  if(!shift.orders.some(o=>o.id===order.id)) shift.orders.push(order);
  upsertOrder(order); add('driver',String(value));
  const linked=linkEmptyAfterFromNextEmptyBefore(order);
  const tTo=order.timeToOrderMin!=null?`\nВремя до заказа: ${formatDurationMin(order.timeToOrderMin)}`:'';
  const linkNote=linked?`\nУ заказа №${linked.sequentialNumber} «до стоянки» = ${order.emptyKmBefore} км (как нулевой до этого).`:'';
  if(typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(order, {silent:true});
  add('bot',`На погрузке🔔\n\n№${order.sequentialNumber}${orderDayLabelSuffix(order.dayNumber)}\n${routeText(order)}\nОдометр на загрузке: ${value}\nНулевой до заказа: ${order.emptyKmBefore} км${tTo}${linkNote}\n\nЭТрН: T1 — грузоотправитель; T2 (приём) — вы, до «Выехал с погрузки». На выгрузке T3 — грузополучатель, T4 (подтверждение доставки) — вы.`);
  add('bot','После T1 и T2 нажмите «Выехал с погрузки». На выгрузке — «Прибыл на выгрузку».');
  state.draft={}; state.orderStep='idle'; state.error=''; upsertShift(); persist(); renderInput(); renderDriverBanner();
  if(typeof renderDriverHome==='function') renderDriverHome();
  if(typeof persistOrderAssignmentImmediate==='function') persistOrderAssignmentImmediate().catch(()=>{});
  if(document.querySelector('#orders-panel.show')&&typeof showOrders==='function') showOrders();
}
/** Выехал с погрузки — движение с грузом на выгрузку («В работе»). */
function startLeaveLoading(orderId){
  syncOpenShiftRuntime();
  const order=orderId?orderById(orderId):inProgressOrder();
  if(!order||order.startOdometer==null){ state.error='Сначала «Прибыл на загрузку»'; renderInput(); return; }
  if(typeof orderLeftLoading==='function'&&orderLeftLoading(order)){
    state.error='Уже выехали с погрузки'; renderInput(); return;
  }
  if(typeof orderTransportDocUsesEtrn==='function'&&orderTransportDocUsesEtrn(order)){
    if(typeof orderEtrnReadyForLeaveLoading==='function'){
      const gate=orderEtrnReadyForLeaveLoading(order);
      if(!gate.ok){ state.error=gate.message; renderInput(); return; }
    } else if(typeof orderEtrnTitulSigned==='function'&&!orderEtrnTitulSigned(order,'t2')){
      state.error='Сначала подпишите T2 (приём груза перевозчиком на погрузке)'; renderInput(); return;
    }
  }
  order.loadedDepartAt=new Date().toISOString();
  try{ if(typeof routeDriverAfterLoaded==='function'){ const nxt=routeDriverAfterLoaded(order); if(nxt) add('bot',`Догруз: следующая точка — загрузка, ${nxt.address||''}. Нажмите «Прибыл на загрузку».`); } }catch(_){}
  upsertOrder(order);
  add('driver',`Выехал с погрузки · заказ №${order.sequentialNumber}`);
  add('bot',`В работе🔔\n№${order.sequentialNumber}\nЕдете с грузом на выгрузку.\nПо прибытии — «Прибыл на выгрузку» и одометр.`);
  state.error=''; upsertShift(); persist(); renderInput(); renderDriverBanner();
  if(typeof renderDriverHome==='function') renderDriverHome();
  if(typeof persistOrderAssignmentImmediate==='function') persistOrderAssignmentImmediate().catch(()=>{});
  if(document.querySelector('#orders-panel.show')&&typeof showOrders==='function') showOrders();
}
/** Одометр на выгрузке — сразу в заказ (не только draft), как на погрузке. */
function acceptUnloadingOdometer(order, value){
  syncOpenShiftRuntime();
  const shift=state.shift||findOpenShift();
  if(!shift||shift.endedAt){ state.error='Сначала откройте смену'; renderInput(); return; }
  state.shift=shift;
  if(!order||order.startOdometer==null){ state.error='Нет одометра на погрузке'; renderInput(); return; }
  if(value<order.startOdometer){ state.error=`Одометр на выгрузке не может быть меньше одометра на погрузке (${order.startOdometer})`; renderInput(); return; }
  const now=new Date().toISOString();
  if(!order.loadedDepartAt) order.loadedDepartAt=now;
  order.endOdometer=value;
  order.loadedKm=value-order.startOdometer;
  order.endAt=now;
  shift.lastOdometerPoint=value;
  if(!shift.orders) shift.orders=[];
  if(!shift.orders.some(o=>o.id===order.id)) shift.orders.push(order);
  if(!state.draft.closingOrderId) state.draft.closingOrderId=order.id;
  state.draft.closeOdo=value;
  state.draft.endAt=now;
  upsertOrder(order);
  add('driver',String(value));
  add('bot',`Одометр на выгрузке сохранён: ${value} км (с грузом: ${order.loadedKm} км).`);
  state.orderStep='askRefuel';
  state.step='done';
  state.error='';
  hideDriverPanels();
  setDriverNav('btn-home');
  upsertShift();
  persist();
  renderDriverHome();
  renderInput();
  renderDriverBanner();
  if(typeof persistOrderAssignmentImmediate==='function') persistOrderAssignmentImmediate().catch(()=>{});
}
function resumeCloseAfterUnloading(orderId){
  syncOpenShiftRuntime();
  const order=orderById(orderId)||orderBeingClosed();
  if(!order||order.startOdometer==null){ state.error='Нет открытого заказа'; renderInput(); return; }
  if(order.endOdometer==null){
    startArriveUnloading(order.id);
    return;
  }
  hideDriverPanels();
  state.draft=Object.assign({}, state.draft||{}, {
    closingOrderId:order.id,
    closeOdo:order.endOdometer,
    endAt:order.endAt||new Date().toISOString(),
    plate:order.vehiclePlate||(state.shift&&state.shift.vehiclePlate)||''
  });
  state.step='done';
  if(typeof orderEtrnNeedsT4BeforeClose==='function' && orderEtrnNeedsT4BeforeClose(order)){
    state.orderStep='closingSignT4';
    add('driver','Продолжить закрытие');
    add('bot',`Заказ №${order.sequentialNumber}: одометр на выгрузке ${order.endOdometer} км.\nПодтвердите «Груз сдал» — затем заказ закроется.`);
  } else if(order.refueled===true||order.refueled===false){
    proceedCloseAfterUnloading(!!order.refueled, order.fuelPricePerLiter||null, order.fuelLiters||null);
    return;
  } else {
    state.orderStep='askRefuel';
    add('driver','Продолжить закрытие');
    add('bot',`Заказ №${order.sequentialNumber}: одометр на выгрузке ${order.endOdometer} км.`);
  }
  state.error='';
  upsertShift();
  renderChat();
  renderInput();
}
function continueDriverOrder(orderId, fromOrders){
  const order=orderById(orderId);
  if(!order) return;
  if(fromOrders){
    showDriverHome();
    renderChat();
    renderInput();
  }
  if(typeof orderEnRouteToLoading==='function'&&orderEnRouteToLoading(order)) return beginArrive(order.id, fromOrders);
  if(order.startOdometer==null && !order.departOdometer && !order.departAt) return beginDepart(order.id, fromOrders);
  if(typeof orderAwaitingFinalize==='function'&&orderAwaitingFinalize(order)) return resumeCloseAfterUnloading(order.id);
  if(typeof orderAfterLoadingArrival==='function'&&orderAfterLoadingArrival(order)){
    if(typeof orderLeftLoading==='function'&&!orderLeftLoading(order)) return startLeaveLoading(order.id);
    return startArriveUnloading(order.id);
  }
  if(fromOrders) showOrdersError('Действие недоступно — откройте «Главная».');
}
function startCreateOrder(){
  const gate=canDepartMessage();
  if(gate){state.error=gate;renderInput();return;}
  syncOpenShiftRuntime();
  const shift=state.shift||findOpenShift();
  if(!shift || !isEtoDone(shift)){
    state.error='Сначала завершите ЕТО'; renderInput(); return;
  }
  const plate=shift.vehiclePlate||'';
  state.draft={};
  add('driver','Создать заказ');
  // Авто уже выбрано при открытии смены / ЕТО — не спрашиваем снова.
  // Одометр — только через «Выехал» / «Прибыл», как у назначенных заявок.
  if(plate){
    state.draft.plate=plate;
    add('bot',`Заказ на авто ${plate} (из текущей смены).\nУкажите номер заказа за день.`);
    state.orderStep='dayNumber';
  } else {
    add('bot','Выберите автомобиль для заказа.');
    state.orderStep='chooseVehicle';
  }
  state.error=''; upsertShift(); renderInput();
}
function startArriveUnloading(orderId){
  syncOpenShiftRuntime();
  const order=orderId?orderById(orderId):orderBeingClosed();
  if(!order){ state.error='Нет открытого заказа'; renderInput(); return; }
  state.draft=Object.assign({}, state.draft||{}, {closingOrderId:order.id, plate:order.vehiclePlate||(state.shift&&state.shift.vehiclePlate)||''});
  startCloseOrder();
}
function startCloseOrder(){
  syncOpenShiftRuntime();
  const order=orderBeingClosed(); if(!order){state.error='Нет открытого заказа';renderInput();return;}
  const tripGate=typeof canCloseOrderMessage==='function'?canCloseOrderMessage(order):null;
  if(tripGate){ state.error=tripGate; renderInput(); return; }
  if(!findOpenShift() || (!isEtoDone(state.shift||{}) && state.step!=='done')){
    state.error='Сначала завершите ЕТО'; renderInput(); return;
  }
  if(!state.draft.closingOrderId) state.draft.closingOrderId=order.id;
  if(!state.draft.plate) state.draft.plate=order.vehiclePlate||(state.shift&&state.shift.vehiclePlate)||'';
  add('driver',`Прибыл на выгрузку · заказ №${order.sequentialNumber}`);
  add('bot',`Заказ №${order.sequentialNumber}${orderDayLabelSuffix(order.dayNumber)}.\nВведите одометр по прибытию на выгрузку.`);
  state.orderStep='closingOdometer'; state.error=''; upsertShift(); persist(); renderInput();
}
