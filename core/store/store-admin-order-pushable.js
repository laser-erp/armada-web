/* Заказ из super-hub — проекция для списка, не для записи (16.12.2026).
   Маркер hubSlim ставит slimOrderForSuperHub (armada-api/src/super/super-payload.mjs),
   routeBrief — тоже только он (у полных заказов routeBrief не используется).
   «Нет status» признаком slim НЕ является: у старых полных заказов status часто отсутствует. */
function adminOrderIsHubProjection(order){
  if(!order||typeof order!=='object') return false;
  if(order.hubSlim===true) return true;
  return typeof order.routeBrief==='string'&&order.routeBrief.trim()!=='';
}
function adminOrderPushable(order){
  return !!(order&&order.id&&!adminOrderIsHubProjection(order));
}
