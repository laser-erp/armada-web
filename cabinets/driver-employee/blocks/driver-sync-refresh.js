/* АРМАДА driver-cabinet — экраны водителя после обновления данных (фаза 7.1, перенос из core/sync/sync-core.js без изменений) */
function driverSyncPulledRefresh(ctx){
  const { keepStep, keepDraft, keepUiStep, keepMessages, ordersOpen, cabinetOpen }=ctx||{};
  // не поднимаем currentAdmin поверх режима водителя
  const open=findOpenShift();
  if(open){
    state.shift=open;
    // Чат: берём более полную историю (локальная или сменная)
    const shiftMsgs=(open.messages&&open.messages.length)?open.messages.slice():[];
    const richer=keepMessages.length>shiftMsgs.length?keepMessages:shiftMsgs;
    if(keepStep && keepStep!=='idle'){
      state.orderStep=keepStep;
      state.draft=keepDraft;
      state.step=keepUiStep||'done';
      state.messages=richer.length?richer:keepMessages;
    } else {
      state.messages=richer.length?richer:keepMessages;
      state.step=isEtoDone(open)?'done':(keepUiStep||'idle');
      restoreOrderWorkflow(open);
    }
    if(typeof driverNormalizeShiftMessages==='function'){
      state.messages=driverNormalizeShiftMessages(state.messages);
    }
    // обратно в смену — чтобы не отвалилось при следующем sync
    open.messages=state.messages.slice();
  }
  renderChat(); renderInput(); renderDriverBanner();
  if(ordersOpen) showOrders();
  if(cabinetOpen) showCabinet();
  if(typeof maybeNotifyDriverScheduleUpdates==='function') maybeNotifyDriverScheduleUpdates();
}
if(typeof armadaCoreOn==='function') armadaCoreOn('sync:pulled:driver', driverSyncPulledRefresh);
