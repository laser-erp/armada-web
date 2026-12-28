/* Расчёт закрытого заказа (как в боте): после закрытия подтверждаем итоговую стоимость. */
const ORDER_CALC_SINCE = '2026-12-28'; // старые закрытые (до этой даты) не считаем нерассчитанными

function orderCalcDay(o){
  const t = Date.parse(String((o && o.closedAt) || ''));
  return Number.isFinite(t) ? new Date(t + 3 * 3600000).toISOString().slice(0, 10) : '';
}
/** Уже рассчитан: статус бота «payment» или подтверждение стоимости в Армаде (calcAt). */
function orderCalcDone(o){ return !!(o && (o.botStatus === 'payment' || o.calcAt)); }
/** Сумма расчёта: 0, пока для закрытого с 28.12 расчёт не подтверждён; иначе calcAmount/priceForClient. */
function orderCalcAmount(o){
  if(!o || orderCalcRequired(o)) return 0;
  const rates={withVat:o.rateWithVat,withoutVat:o.rateWithoutVat,cash:o.rateCash};
  let v=Number(o.calcAmount);
  if(!(v>0)) v=Number(o.priceForClient!=null?o.priceForClient:o.price);
  if(!(v>0)) v=Number(rates[o.paymentForm]);
  if(!(v>0)) v=Number(o.rateCash);
  if(!(v>0)) v=Number(o.freight);
  return Number.isFinite(v)&&v>0?v:0;
}
function orderCalcNew(o){ return orderCalcDay(o) >= ORDER_CALC_SINCE; }
/** Закрытый заказ с 28.12, по которому расчёт ещё не подтверждён. */
function orderCalcRequired(o){
  if(!o || !o.closedAt || o.cancelledAt || o.deletedAt) return false;
  if(orderCalcDone(o)) return false;
  return orderCalcDay(o) >= ORDER_CALC_SINCE;
}
