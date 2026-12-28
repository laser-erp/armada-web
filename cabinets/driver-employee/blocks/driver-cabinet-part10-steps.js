/* АРМАДА driver-cabinet — шаги рейса: выезд, прибытие, назначенный заказ, ошибки, фокус на одометре. Фаза 7.4: деление driver-cabinet-part10.js, перенос без изменений. */
function beginDepart(id, fromOrders){
  if(typeof healStaleDriverOrderStep==='function') healStaleDriverOrderStep();
  const order=state.orders.find(o=>o.id===id);
  const blocked=typeof driverOrderStepBlock==='function'?driverOrderStepBlock(order):'';
  if(blocked){
    if(fromOrders){ showOrdersError(blocked); return false; }
    state.error=blocked; renderInput(); return false;
  }
  if(state.orderStep==='departAssignedOdometer'&&state.draft&&state.draft.assignedId===id){
    hideDriverPanels();
    state.error='';
    renderChat(); renderDriverBanner(); renderInput();
    focusDriverOdoInput();
    return true;
  }
  const gate=canDepartMessage(id);
  if(gate){
    if(fromOrders){ showOrdersError(gate); return false; }
    state.error=gate; renderInput(); return false;
  }
  if(!order||order.startOdometer!=null||order.departOdometer!=null||order.departAt||order.onExchange){
    const msg='Заказ недоступен для выезда';
    if(fromOrders){ showOrdersError(msg); return false; }
    state.error=msg; renderInput(); return false;
  }
  syncOpenShiftRuntime();
  hideDriverPanels();
  const shift=state.shift||findOpenShift();
  state.draft=Object.assign({}, state.draft||{}, {assignedId:id, manualDepartOdo:false});
  const etoOdo=shift?departOdometerSameAsEto(shift):null;
  if(etoOdo!=null){
    state.orderStep='departAssignedOdometer'; state.error=''; state.step='done';
    upsertShift();
    acceptDepart(etoOdo);
    return true;
  }
  add('driver',`Выехал · заказ №${order.sequentialNumber}`);
  add('bot',`Заказ №${order.sequentialNumber}${orderDayLabelSuffix(order.dayNumber)}\nАвто: ${order.vehiclePlate}\nМаршрут: ${routeText(order)}\nВведите одометр при выезде (или отметьте на вкладке ЕТО).`);
  state.orderStep='departAssignedOdometer'; state.error=''; state.step='done';
  upsertShift(); renderChat(); renderDriverBanner(); renderInput();
  focusDriverOdoInput();
  return true;
}
/** Шаг 2: прибытие на загрузку */
function beginArrive(id, fromOrders){
  if(typeof healStaleDriverOrderStep==='function') healStaleDriverOrderStep();
  const order=state.orders.find(o=>o.id===id);
  const blocked=typeof driverOrderStepBlock==='function'?driverOrderStepBlock(order):'';
  if(blocked){
    if(fromOrders){ showOrdersError(blocked); return false; }
    state.error=blocked; renderInput(); return false;
  }
  if(state.orderStep==='arriveAssignedOdometer'&&state.draft&&state.draft.assignedId===id){
    hideDriverPanels();
    state.error='';
    renderChat(); renderDriverBanner(); renderInput();
    focusDriverOdoInput();
    return true;
  }
  const gate=canArriveMessage(id);
  if(gate){
    if(fromOrders){ showOrdersError(gate); return false; }
    state.error=gate; renderInput(); return false;
  }
  if(typeof healOrderDepartFields==='function') healOrderDepartFields(order);
  if(!order||order.startOdometer!=null||!(order.departOdometer!=null||order.departAt)){
    const msg=order&&order.departOdometer==null&&!order.departAt?'Сначала отметьте выезд («Выехал»)':'Заказ недоступен';
    if(fromOrders){ showOrdersError(msg); return false; }
    state.error=msg; renderInput(); return false;
  }
  if(!orderBelongsToDriver(order)){
    const msg='Это заказ другого водителя';
    if(fromOrders){ showOrdersError(msg); return false; }
    state.error=msg; renderInput(); return false;
  }
  syncOpenShiftRuntime();
  hideDriverPanels();
  state.draft.assignedId=id;
  // Не дублируем чат, если уже ждём одометр прибытия по этому заказу
  const already=state.orderStep==='arriveAssignedOdometer' && state.draft && state.draft.assignedId===id;
  if(!already){
    add('driver',`Прибыл на загрузку · заказ №${order.sequentialNumber}`);
    add('bot',`Заказ №${order.sequentialNumber}\nМаршрут: ${routeText(order)}\nУкажите одометр по прибытию на загрузку.`);
  }
  state.orderStep='arriveAssignedOdometer'; state.error=''; state.step='done';
  upsertShift(); renderChat(); renderDriverBanner(); renderInput();
  focusDriverOdoInput();
  return true;
}
function beginAssigned(id, fromOrders){
  const order=state.orders.find(o=>o.id===id);
  if(order&&order.departOdometer!=null&&order.startOdometer==null) return beginArrive(id, fromOrders);
  return beginDepart(id, fromOrders);
}
function showOrdersError(msg){
  const el=$('orders-error');
  const text=typeof armadaUserFacingError==='function'?armadaUserFacingError(msg):String(msg||'');
  if(el) el.textContent=text;
  else state.error=text;
}
function focusDriverOdoInput(){
  setTimeout(()=>{
    const bar=$('input-bar');
    const inp=$('num');
    if(bar&&bar.scrollIntoView) bar.scrollIntoView({block:'nearest',behavior:'smooth'});
    if(inp&&inp.focus){ inp.focus(); try{ inp.select(); }catch(_){} }
  }, 100);
}
/** Заказ, по которому ждём одометр (выезд / прибытие). */
function driverAwaitingOdoOrder(){
  if(typeof healStaleDriverOrderStep==='function') healStaleDriverOrderStep();
  const step=state.orderStep;
  if(step!=='departAssignedOdometer'&&step!=='arriveAssignedOdometer') return null;
  if(typeof driverActiveOrderForDraft==='function') return driverActiveOrderForDraft(step);
  const id=state.draft&&state.draft.assignedId;
  return id?((state.orders||[]).find(o=>o.id===id)||null):null;
}
