/* Отменённые заказы водителя (БАГ №266, решение lead 28.12): видны только в
   «Закрытых» и «Истории» как «Отменён»; активные списки, назначенные, счётчики
   и кнопки действий не меняются — для них остаётся driverPortalOrderEligible(). */
function driverCancelledOrders(name){
  const who=name||(typeof DRIVER!=='undefined'?DRIVER:'');
  if(!who||typeof orderBelongsToDriver!=='function') return [];
  return (state.orders||[]).filter(o=>o&&o.cancelledAt&&!o.onExchange&&orderBelongsToDriver(o,who));
}
/** Для истории: обычные заказы как раньше + отменённые этого водителя. */
function driverHistoryDisplayEligible(o){
  if(!o) return false;
  if(typeof driverHistEligibleOrder==='function'&&driverHistEligibleOrder(o)) return true;
  return !!(o.cancelledAt&&typeof orderBelongsToDriver==='function'&&orderBelongsToDriver(o));
}
