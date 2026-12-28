/* АРМАДА driver-cabinet — guard шагов рейса: выезд/прибытие/одометр только по активному заказу этого водителя.
 * Закрытый (closedAt или status='closed'), отменённый, чужой, уже начатый или выставленный на биржу заказ не выбирается. */
function driverOrderStepBlock(o){
  if(!o) return 'Заказ не найден';
  if(typeof orderCancelled==='function'&&orderCancelled(o)) return 'Заказ отменён';
  if(o.closedAt||(typeof looksClosedOrder==='function'&&looksClosedOrder(o))) return 'Заказ закрыт';
  if(typeof orderBelongsToDriver==='function'&&!orderBelongsToDriver(o)) return 'Это заказ другого водителя';
  if(o.onExchange) return 'Заказ на бирже';
  return '';
}
/** Заказ подходит для конкретного шага (выезд/прибытие), а не просто «активен». */
function driverOrderStepMatchesDraft(step,o){
  if(!o||driverOrderStepBlock(o)) return false;
  if(step==='departAssignedOdometer'){
    if(o.startOdometer!=null||o.departOdometer!=null||o.departAt) return false;
    if(typeof orderEnRouteToLoading==='function'&&orderEnRouteToLoading(o)) return false;
    return true;
  }
  if(step==='arriveAssignedOdometer'){
    if(o.startOdometer!=null) return false;
    return o.departOdometer!=null||!!o.departAt;
  }
  return true;
}
/** Заказ из state.draft.assignedId, если он всё ещё активен для шага. */
function driverActiveOrderForDraft(step){
  const id=state.draft&&state.draft.assignedId;
  if(!id) return null;
  const o=(state.orders||[]).find(x=>x&&x.id===id)||null;
  return driverOrderStepMatchesDraft(step,o)?o:null;
}
/** Старый черновик шага (например, №32) зачищается, как только заказ закрыт/чужой/уже начат. */
function healStaleDriverShiftStep(s){
  if(!s||(s.orderStep!=='departAssignedOdometer'&&s.orderStep!=='arriveAssignedOdometer')) return false;
  const id=s.draft&&s.draft.assignedId;
  if(!id) return false;
  const o=(state.orders||[]).find(x=>x&&x.id===id)||null;
  if(!o) return false;
  if(driverOrderStepMatchesDraft(s.orderStep,o)&&(typeof orderBelongsToShiftDriver!=='function'||orderBelongsToShiftDriver(o,s))) return false;
  s.orderStep='idle'; s.draft={};
  return true;
}
/** То же для текущего state.orderStep/state.draft (после sync или появления нового активного заказа). */
function healStaleDriverOrderStep(){
  if(state.orderStep!=='departAssignedOdometer'&&state.orderStep!=='arriveAssignedOdometer') return false;
  const id=state.draft&&state.draft.assignedId;
  if(!id) return false;
  const o=(state.orders||[]).find(x=>x&&x.id===id)||null;
  if(!o) return false;
  if(driverOrderStepMatchesDraft(state.orderStep,o)) return false;
  state.orderStep='idle'; state.draft={}; state.error='';
  const s=state.shift||(typeof findOpenShift==='function'?findOpenShift():null);
  if(s){ s.orderStep='idle'; s.draft={}; if(typeof upsertShift==='function') upsertShift(); }
  return true;
}
