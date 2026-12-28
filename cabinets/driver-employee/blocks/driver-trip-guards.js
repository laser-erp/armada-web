/* АРМАДА driver-cabinet — проверки шагов рейса водителя: начать, выехать, прибыть, закрыть заказ (фаза 7.3, 02.11).
 * Перенесено без изменений из app.js: нужны только кабинету водителя (и частника). */
function canStartAssignedMessage(){
  const shift=syncOpenShiftRuntime();
  if(!shift && !state.shift) return 'Сначала откройте смену';
  if(!isEtoDone(shift) && !isEtoDone(state.shift)){
    if(state.step==='done') state.step=(state.shift&&state.shift.vehiclePlate)?'odometer':(typeof driverNoVehicleStep==='function'?driverNoVehicleStep(state.shift):'chooseVehicle');
    return 'Сначала завершите ЕТО';
  }
  const admShift=shift||state.shift;
  if(typeof shiftLineAdmissionBlockMessage==='function'){
    const admGate=shiftLineAdmissionBlockMessage(admShift);
    if(admGate) return admGate;
  }
  state.step='done';
  if(state.shift && state.shift.completedAt && !isSameLocalDay(state.shift.completedAt) && !state.shift.lockEto){
    state.shift.completedAt=new Date().toISOString();
  }
  upsertShift();
  if(inProgressOrder()) return 'Сначала закройте текущий заказ';
  return null;
}
/* canStartAssignedMessage → cabinets/driver-employee/blocks/driver-trip-guards.js (фаза 7.3) */
/** Для выезда со стоянки: смена+ЕТО; ЭТрН T1 не блокирует; плюс проверка статусов */
function canDepartMessage(orderId){
  const gate=canStartAssignedMessage();
  if(gate) return gate;
  const shift=syncOpenShiftRuntime()||state.shift;
  if(typeof shiftLineAdmissionBlockMessage==='function'){
    const adm=shiftLineAdmissionBlockMessage(shift);
    if(adm) return adm.replace(/^Сначала /,'Начать рейс: ').replace(/\.$/,'') || adm;
  }
  if(enRouteOrder()) return 'Сначала отметьте прибытие на загрузку по текущему заказу';
  const assignedId=orderId||(state.draft&&state.draft.assignedId);
  const order=assignedId?(state.orders||[]).find(o=>o.id===assignedId):null;
  // БАГИ №153 (Евгений 02.11): смена на другой машине, чем в заказе, — не выезжаем, спросить логиста
  if(order&&typeof driverDepartChecklist==='function'){
    const bad=driverDepartChecklist(order).find(x=>x.key==='samePlate'&&!x.ok);
    if(bad) return bad.text;
  }
  if(order&&typeof driverDepartBlockMessage==='function'){
    const queueGate=driverDepartBlockMessage(order);
    if(queueGate) return queueGate;
  }
  if(order&&typeof orderLifecycleStatusIssues==='function'){
    const pre=orderLifecycleStatusIssues(order).filter(msg=>{
      // до выезда не ругаем на шаги погрузки/выгрузки
      if(msg.indexOf('На погрузке')===0) return false;
      if(msg.indexOf('На выгрузке')===0) return false;
      if(msg.indexOf('В работе')===0) return false;
      if(msg.indexOf('В пути на погрузку:')===0) return false;
      if(msg.indexOf('Прибытие на погрузку')===0) return false;
      if(msg.indexOf('Прибытие на выгрузку')===0) return false;
      if(msg.indexOf('Одометр выгрузки')===0) return false;
      return true;
    }).filter(msg=>!(typeof driverIsEtrnIssueText==='function'&&driverIsEtrnIssueText(msg)));
    if(pre.length) return 'Статусы не сходятся: '+pre[0];
  }
  // ЭТрН с 28.12.2026 не блокирует выезд со стоянки: предупреждение показывается в подсказке/карточке, не здесь.
  return null;
}
/* canDepartMessage → cabinets/driver-employee/blocks/driver-trip-guards.js (фаза 7.3) */
/** Для прибытия: смена+ЕТО; чужие «в работе» не блокируют; статусы ЭТрН с шагом. */
function canArriveMessage(orderId){
  const shift=syncOpenShiftRuntime();
  if(!shift && !state.shift) return 'Сначала откройте смену';
  if(!isEtoDone(shift) && !isEtoDone(state.shift)){
    return 'Сначала завершите ЕТО';
  }
  state.step='done';
  const target=orderId?(state.orders||[]).find(o=>o.id===orderId):null;
  if(target && typeof orderLifecycleStatusIssues==='function'){
    const bad=orderLifecycleStatusIssues(target).filter(msg=>
      msg.indexOf('В пути на погрузку: нет T1')===0 ||
      msg.indexOf('T2 подписан раньше T1')===0 ||
      msg.indexOf('Прибытие на погрузку без выезда')===0
    );
    if(bad.length) return 'Статусы не сходятся: '+bad[0];
  }
  // Свой заказ «в пути» — как раз то, на что жмём «Прибыл»
  if(target && orderBelongsToDriver(target) && orderEnRouteToLoading(target) && !target.closedAt){
    return null;
  }
  const mineBusy=inProgressOrder();
  if(mineBusy && (!target || mineBusy.id!==target.id)) return 'Сначала закройте текущий заказ';
  return null;
}
/** Можно закрывать перевозку (одометр на выгрузке) — только после погрузки. */
function canCloseOrderMessage(order){
  if(!order) return 'Нет открытого заказа';
  const en=enRouteOrder();
  if(en&&en.id===order.id){
    return `Сначала «Прибыл на загрузку» по №${order.sequentialNumber} и одометр на погрузке.`;
  }
  if(orderEnRouteToLoading(order)){
    return `Вы в пути — отметьте «Прибыл на загрузку» (№${order.sequentialNumber}).`;
  }
  if(!orderAfterLoadingArrival(order)){
    return `Сначала «Выехал», затем «Прибыл на загрузку» с одометром (№${order.sequentialNumber||'—'}).`;
  }
  // Погрузка и выгрузка — разные статусы
  if(typeof orderLifecycleStatusIssues==='function'){
    const bad=orderLifecycleStatusIssues(order).filter(msg=>{
      if(msg.indexOf('На погрузке:')===0) return true;
      if(msg.indexOf('В работе без «Груз принял»')===0) return true;
      if(msg.indexOf('В работе: нет T1')===0) return true;
      if(msg.indexOf('Прибытие на выгрузку без погрузки')===0) return true;
      if(msg.indexOf('T2 подписан раньше T1')===0) return true;
      return false;
    });
    if(bad.length) return 'Статусы не сходятся: '+bad[0];
  }
  if(typeof orderLeftLoading==='function'&&!orderLeftLoading(order)){
    return `Сначала «Выехал с погрузки» (№${order.sequentialNumber||'—'}) — затем прибытие на выгрузку.`;
  }
  return null;
}
