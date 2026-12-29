/* Гейт закрытия смены при активных назначенных заказах (БАГ №267):
   путь «Куда дальше → Уже на стоянке/На стоянку» не должен обходить правило
   «Закрыть смену только без активных заказов». Перенесённые (в работе) заказы
   в assignedPending() не входят и закрытию смены не мешают. */
function driverShiftClosePendingOrdersMessage(){
  const pend=(typeof driverCloseBlockingPending==='function')?driverCloseBlockingPending()
    :((typeof assignedPending==='function')?assignedPending():[]);
  if(!pend.length) return '';
  const nums=pend.slice(0,3).map(o=>'№'+(o&&o.sequentialNumber!=null?o.sequentialNumber:'—')).join(', ');
  const more=pend.length>3?` и ещё ${pend.length-3}`:'';
  return `Смена не закрыта: есть назначенные заказы ${nums}${more}. Сначала завершите их.`;
}
