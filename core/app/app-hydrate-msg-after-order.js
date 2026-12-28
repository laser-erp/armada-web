/* Вынесено из app-hydrate-orders-from-messages.js (правило 15, ≤200 строк). Грузится ДО него. */
/** №214: сообщение «Выехал · заказ №N» из старой смены не применяем к новой заявке с повторившимся номером —
 *  только если сообщение написано не раньше создания заявки. */
function hydrateMsgAfterOrder(o, msg){
  const created=o&&o.createdAt?Date.parse(o.createdAt):NaN;
  const at=msg&&msg.at?Date.parse(msg.at):NaN;
  if(!Number.isFinite(created)||!Number.isFinite(at)) return true;
  return at>=created-60000;
}

/** Закрытый/отменённый заказ не восстанавливаем из старого сообщения «Выехал». */
function hydrateOrderCanTakeDepart(o){
  if(!o||o.startOdometer!=null) return false;
  if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)) return false;
  if(typeof orderCancelled==='function'&&orderCancelled(o)) return false;
  return true;
}
