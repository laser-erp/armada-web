/* Очередь «Выехал» и рабочий день назначенных заказов (Евгений, 28.12.2026).
 * Отдельный модуль: assignedPending() не меняем (от него зависит блокировка закрытия смены).
 * День заказа: подача vehicleAt → date → createdAt, всё по Москве. dayNumber — № рейса за день, не дата. */
function driverOrderWorkDayKey(o){
  if(!o) return '';
  const veh=typeof moscowDayKey==='function'?moscowDayKey(o.vehicleAt):'';
  if(veh) return veh;
  const day=typeof docDayIso==='function'?docDayIso(o.date):'';
  if(day) return day;
  return typeof moscowDayKey==='function'?moscowDayKey(o.createdAt):'';
}
/** «Сегодня» для тестов можно заморозить: globalThis.ARMADA_DRIVER_TODAY = ISO/Date. */
function driverWorkDayNow(now){
  if(now) return now;
  try{
    const g=typeof globalThis!=='undefined'?globalThis:null;
    const raw=g&&g.ARMADA_DRIVER_TODAY;
    if(raw){ const d=raw instanceof Date?raw:new Date(raw); if(!Number.isNaN(d.getTime())) return d; }
  }catch(_){}
  return new Date();
}
function driverOrderWorkDayState(o, now){
  const today=typeof moscowDayKey==='function'?moscowDayKey(driverWorkDayNow(now)):'';
  const key=driverOrderWorkDayKey(o);
  if(!key||!today) return 'today'; // без даты не скрываем: заказ должен остаться у водителя
  if(key===today) return 'today';
  return key<today?'past':'future';
}
function driverOrderWorkDayRu(o){
  const key=driverOrderWorkDayKey(o);
  return key?key.split('-').reverse().join('.'):'';
}
/** Миллисекунды для сортировки: подача (полное время), иначе дата (только день). */
function driverQueueTs(v, dateOnly){
  if(!v) return Number.MAX_SAFE_INTEGER;
  const s=String(v).trim();
  const raw=dateOnly&&typeof docDayIso==='function'?docDayIso(s):s;
  if(!raw) return Number.MAX_SAFE_INTEGER;
  const t=Date.parse(raw);
  return Number.isFinite(t)?t:Number.MAX_SAFE_INTEGER;
}
/** Ключ «время подачи / дата перевозки»: vehicleAt, при его отсутствии — date. */
function driverQueueWhen(o){
  if(!o) return Number.MAX_SAFE_INTEGER;
  const v=driverQueueTs(o.vehicleAt,false);
  return v!==Number.MAX_SAFE_INTEGER?v:driverQueueTs(o.date,true);
}
/** Порядок очереди: vehicleAt/date → createdAt → sequentialNumber. */
function driverDepartQueueOrder(a,b){
  const aw=driverQueueWhen(a), bw=driverQueueWhen(b);
  if(aw!==bw) return aw-bw;
  const ad=driverQueueTs(a&&a.date,true), bd=driverQueueTs(b&&b.date,true);
  if(ad!==bd) return ad-bd;
  const ac=driverQueueTs(a&&a.createdAt,false), bc=driverQueueTs(b&&b.createdAt,false);
  if(ac!==bc) return ac-bc;
  return (+((a&&a.sequentialNumber)||0))-(+((b&&b.sequentialNumber)||0));
}
/** Назначен и ещё не начинал рейс — кандидат на «Выехал». */
function driverDepartQueueCandidate(o, now){
  if(!o) return false;
  if(typeof orderCancelled==='function'&&orderCancelled(o)) return false;
  if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)) return false;
  if(o.startOdometer!=null||o.departOdometer!=null||o.departAt||o.onExchange) return false;
  if(typeof orderBelongsToDriver==='function'&&!orderBelongsToDriver(o)) return false;
  return driverOrderWorkDayState(o, now)==='today';
}
/** Активные к выезду ИМЕННО СЕГОДНЯ, первый — тот, у кого «Выехал». */
function driverDepartQueue(now){
  return (state.orders||[]).filter(o=>driverDepartQueueCandidate(o, now)).sort(driverDepartQueueOrder);
}
function driverDepartQueueHead(now){
  return driverDepartQueue(now)[0]||null;
}
function driverOrderTripActive(){
  return (state.orders||[]).some(o=>o&&typeof orderBelongsToDriver==='function'&&orderBelongsToDriver(o)
    &&!(typeof looksClosedOrder==='function'&&looksClosedOrder(o))
    &&!(typeof orderCancelled==='function'&&orderCancelled(o))
    &&(o.startOdometer!=null||o.departOdometer!=null||o.departAt));
}
/** Можно ли прямо сейчас предложить «Выехал» / «Продолжить на главной». */
function driverOrderCanDepartToday(o, now){
  if(!o) return false;
  if(o.startOdometer!=null||o.departOdometer!=null||o.departAt||o.onExchange) return false;
  if(typeof driverOrderTripActive==='function'&&driverOrderTripActive()) return false;
  const head=driverDepartQueueHead(now);
  return !!head&&String(head.id)===String(o.id);
}
/** Вчерашние незакрытые и НЕначатые: «просрочен, не выехал». */
function driverOverdueUnstartedOrders(now){
  return (state.orders||[]).filter(o=>{
    if(!o) return false;
    if(typeof orderBelongsToDriver==='function'&&!orderBelongsToDriver(o)) return false;
    if(typeof orderCancelled==='function'&&orderCancelled(o)) return false;
    if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)) return false;
    if(o.startOdometer!=null||o.departOdometer!=null||o.departAt||o.onExchange) return false;
    return driverOrderWorkDayState(o, now)==='past';
  }).sort(driverDepartQueueOrder);
}
/** Сообщения ЭТрН (с 28.12.2026 не блокируют выезд, но остаются видимым предупреждением). */
function driverIsEtrnIssueText(msg){
  const s=String(msg||'');
  return /ЭТрН/i.test(s)||/[TТ][1-4]\b/.test(s);
}
function driverEtrnDepartWarnings(order){
  if(!order||typeof orderLifecycleStatusIssues!=='function') return [];
  return orderLifecycleStatusIssues(order).filter(driverIsEtrnIssueText);
}
function driverEtrnDepartWarningHtml(order){
  const list=driverEtrnDepartWarnings(order);
  if(!list.length) return '';
  return `<div class="hint driver-etrn-warning">ЭТрН: ${esc(list[0])}${list.length>1?` (ещё ${list.length-1})`:''} — выезд не блокируется.</div>`;
}
/** Одна кнопка «Выехал» у первого + строки «следующий» у остальных сегодняшних. */
function driverDepartQueueHtml(now){
  const queue=driverDepartQueue(now);
  let html='';
  if(queue.length){
    const head=queue[0];
    const ackWait=typeof orderDriverAckState==='function'&&orderDriverAckState(head)==='pending';
    const ready=typeof driverDepartChecklistReady==='function'?driverDepartChecklistReady(head):true;
    const notReady=!ready||ackWait;
    if(ackWait) html+=`<div class="hint">Сначала подтвердите заказ №${head.sequentialNumber} в разделе «Заявки».</div>`;
    else if(notReady&&typeof driverDepartChecklistHtml==='function') html+=driverDepartChecklistHtml(head);
    const etrnWarn=typeof driverEtrnDepartWarningHtml==='function'?driverEtrnDepartWarningHtml(head):'';
    if(etrnWarn) html+=etrnWarn;
    html+=`<button class="primary depart-assigned" data-id="${head.id}"${notReady?' disabled':''}>Выехал · заказ №${head.sequentialNumber}</button>`;
    queue.slice(1).forEach(o=>{
      html+=`<div class="hint driver-queue-next">Следующий: заказ №${o.sequentialNumber} — после №${head.sequentialNumber}</div>`;
    });
  }
  return html;
}
/** Подсказка на Главной о вчерашних неначатых (не удаляем, «Выехал» сегодня не даём). */
function driverOverdueQueueHtml(now){
  return driverOverdueUnstartedOrders(now).map(o=>{
    const ru=driverOrderWorkDayRu(o);
    return `<div class="hint driver-queue-overdue" data-overdue-id="${o.id}">Заказ №${o.sequentialNumber} на ${ru} — просрочен, не выехал. Свяжитесь с логистом.</div>`;
  }).join('');
}
/** Плашка дня в карточке заявки: будущий — с датой; вчерашний начатый — «в работе»; неначатый — просрочен. */
function driverOrderWorkDayNoteHtml(o, now){
  if(!o) return '';
  const st=driverOrderWorkDayState(o, now);
  if(st==='today') return '';
  const ru=driverOrderWorkDayRu(o);
  if(!ru) return '';
  if(st==='future') return `<div class="meta drv-workday drv-workday-future" data-workday="future">Заказ на ${esc(ru)}</div>`;
  const started=o.startOdometer!=null||o.departOdometer!=null||o.departAt;
  if(started) return `<div class="meta drv-workday drv-workday-past" data-workday="past-started">Заказ на ${esc(ru)} — в работе</div>`;
  return `<div class="meta drv-workday drv-workday-overdue" data-workday="overdue">Заказ на ${esc(ru)} — просрочен, не выехал</div>`;
}
/** Текст запрета выезда не по правилу дня/очереди (для canDepartMessage). */
function driverDepartBlockMessage(order, now){
  if(!order) return '';
  if(order.startOdometer!=null||order.departOdometer!=null||order.departAt) return '';
  if(typeof orderBelongsToDriver==='function'&&!orderBelongsToDriver(order)) return '';
  const st=driverOrderWorkDayState(order, now);
  if(st==='future') return `Заказ на ${driverOrderWorkDayRu(order)} — ещё не наступил рабочий день.`;
  if(st==='past') return `Заказ на ${driverOrderWorkDayRu(order)} — просрочен, сегодня выезд недоступен. Свяжитесь с логистом.`;
  const head=driverDepartQueueHead(now);
  if(head&&String(head.id)!==String(order.id)) return `Сначала выезд по заказу №${head.sequentialNumber} — он первый в очереди.`;
  return '';
}
