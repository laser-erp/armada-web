/* Вторая половина core/app/app-shift-assigned-driver-id.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-shift-assigned-driver-id.js. */
/** Отмена заказа (не путать с looksClosedOrder — отменённые не «закрыты»). */
function orderCancelled(o){
  if(!o) return false;
  if(o.cancelledAt || o.cancelled || (o.closedAt && o.cancelReason)) return true;
  const st=String(o.status||'').toLowerCase();
  if(st==='cancelled'||st==='canceled') return true;
  return String(o.bookStatus||'').toLowerCase()==='cancelled';
}
/** Заказ держит карточку «смена/день открыт» в кабинете логиста. */
function orderBlocksOpenShiftGroup(o){
  if(!o || orderCancelled(o)) return false;
  return !looksClosedOrder(o);
}
/** Одометр на выгрузке введён, финальное закрытие ещё не завершено. */
function orderAwaitingFinalize(o){
  if(!o||o.cancelledAt||o.closedAt||looksClosedOrder(o)) return false;
  return o.startOdometer!=null && o.endOdometer!=null;
}
/** Погрузка принята: одометр на загрузке + метка прибытия. */
function orderAfterLoadingArrival(o){
  if(!o||looksClosedOrder(o)||o.cancelledAt) return false;
  if(o.startOdometer==null||!o.arrivedAt) return false;
  return true;
}
/** Есть заказ, который не даёт закрыть смену (назначен / в пути / на выгрузке). */
function driverOrdersBlockCloseShift(){
  if(enRouteOrder()||inProgressOrder()) return true;
  if(typeof driverCloseBlockingPending==='function'&&driverCloseBlockingPending().length) return true;
  return false;
}
/** Назначенные, блокирующие закрытие смены: только сегодня/просроченные, НЕ будущие (подача завтра/позже). */
function driverCloseBlockingPending(){
  const pend=typeof assignedPending==='function'?assignedPending():[];
  return pend.filter((o)=>{
    if(typeof driverOrderWorkDayState==='function') return driverOrderWorkDayState(o)!=='future';
    return true;
  });
}
/* canCloseOrderMessage → cabinets/driver-employee/blocks/driver-trip-guards.js (фаза 7.3) */
/** Заказ текущего водителя уже на загрузке / в работе (не чужие!). */
function inProgressOrder(){
  return (state.orders||[]).find(o=>orderAfterLoadingArrival(o)&&orderBelongsToDriver(o))||null;
}
/** Выезд отмечен, прибытие на погрузку ещё нет (одометр и/или departAt). */
function healOrderDepartFields(o){
  if(!o||o.startOdometer!=null||o.departOdometer!=null) return false;
  if(!o.departAt) return false;
  const shift=state.shift||findOpenShift();
  const guess=o.previousOdometer??(shift&&shift.lastOdometerPoint)??(shift&&shift.odometer);
  if(guess==null) return false;
  o.departOdometer=+guess;
  if(o.previousOdometer==null) o.previousOdometer=+guess;
  return true;
}
function orderEnRouteToLoading(o){
  if(!o||looksClosedOrder(o)||o.cancelledAt||o.onExchange) return false;
  if(o.startOdometer!=null) return false;
  healOrderDepartFields(o);
  return o.departOdometer!=null||!!o.departAt;
}
/** Слить заказы из смен — после sync «Выехал» часто только в shift.orders. */
function syncDriverOrderCopiesFromShifts(){
  if(typeof DRIVER==='undefined'||!DRIVER) return false;
  let changed=false;
  const touch=(so)=>{
    if(!so||!so.id) return;
    let cur=(state.orders||[]).find(x=>x.id===so.id);
    if(!cur){
      state.orders=state.orders||[];
      state.orders.unshift(so);
      cur=so;
      changed=true;
    }
    if(mergeTwoOrderCopies(cur, so)) changed=true;
  };
  (state.shifts||[]).forEach(s=>{
    if(shiftAssignedDriverId(s) && typeof shiftBelongsToDriver==='function' && !shiftBelongsToDriver(s)) return;
    (s.orders||[]).forEach(touch);
  });
  if(state.shift&&(state.shift.orders||[]).length){
    (state.shift.orders||[]).forEach(touch);
  }
  (state.orders||[]).forEach(o=>{
    if(orderBelongsToDriver(o)&&healOrderDepartFields(o)) changed=true;
  });
  if(typeof hydrateOrdersFromMessages==='function'&&hydrateOrdersFromMessages()) changed=true;
  return changed;
}
/** Выехал, но ещё не отметил прибытие на загрузку */
function enRouteOrder(){
  if(typeof syncDriverOrderCopiesFromShifts==='function') syncDriverOrderCopiesFromShifts();
  return (state.orders||[]).find(o=>orderEnRouteToLoading(o)&&orderBelongsToDriver(o))||null;
}
/* hasOpenOrder → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
/** Назначен, ещё не выехал */
function assignedPending(){
  return (state.orders||[]).filter(o=>!looksClosedOrder(o) && !orderCancelled(o) && o.startOdometer==null && !orderEnRouteToLoading(o) && !o.onExchange && orderBelongsToDriver(o));
}
function awaitingArrive(){
  if(typeof syncDriverOrderCopiesFromShifts==='function') syncDriverOrderCopiesFromShifts();
  return (state.orders||[]).filter(o=>orderEnRouteToLoading(o)&&orderBelongsToDriver(o));
}
function rollbackNewOrderLocal(orderId){
  const oid=String(orderId||'').trim();
  if(!oid) return;
  state.orders=(state.orders||[]).filter(o=>o&&o.id!==oid);
  (state.shifts||[]).forEach(s=>{
    if(Array.isArray(s.orders)) s.orders=s.orders.filter(o=>o&&o.id!==oid);
  });
  if(state.shift&&Array.isArray(state.shift.orders)){
    state.shift.orders=state.shift.orders.filter(o=>o&&o.id!==oid);
  }
  if(typeof persistLocalOnly==='function') persistLocalOnly();
}
