/* Общий код приложения (app.js): migrateEtoFromMessages, dayTotal, dayTotalAdminHint … — перенесено из app.js без изменений, фаза 7.4. */
function migrateEtoFromMessages(){
  const epoch=state.dataEpoch;
  if(_migrateEtoFromMessagesEpoch===epoch) return false;
  let changed=false;
  (state.shifts||[]).forEach(s=>{
    if(!s || s.endedAt) return;
    if(hydrateEtoFromMessages(s)) changed=true;
  });
  if(state.shift && !state.shift.endedAt){
    if(hydrateEtoFromMessages(state.shift)) changed=true;
  }
  _migrateEtoFromMessagesEpoch=epoch;
  return changed;
}
/* syncOpenShiftRuntime → cabinets/driver-employee/blocks/driver-open-shift-runtime.js (фаза 7.3) */
function dayTotal(o){ if(o.emptyKmBefore==null && o.loadedKm==null && o.emptyKmAfter==null) return null; return (o.emptyKmBefore||0)+(o.loadedKm||0)+(o.emptyKmAfter||0); }
/** Км по заказу для таблицы логиста: сверх DRIVER_DAY_KM_MAX — не показываем (как у водителя). */
function dayTotalForAdmin(o){
  const t=dayTotal(o);
  if(t==null) return null;
  if(t>DRIVER_DAY_KM_MAX) return null;
  return t;
}
function dayTotalAdminHint(o){
  const t=dayTotal(o);
  if(t!=null && t>DRIVER_DAY_KM_MAX) return 'проверьте одометр';
  return '';
}
/** Сумма км по заказу для денег: зеркальный «после» не дублируем с «до» следующего. */
function orderKmForLogistSum(o){
  if(!o) return null;
  let t;
  if(o.emptyAfterLinkedFromNext){
    if(o.emptyKmBefore==null && o.loadedKm==null) t=kmParkingToEnd(o);
    else t=(o.emptyKmBefore||0)+(o.loadedKm||0);
  } else t=dayTotal(o);
  if(t==null) return null;
  if(t>DRIVER_DAY_KM_MAX) return null;
  return t;
}
/** Итог км за день для сумм логиста: приоритет — одометры смены (ЕТО→стоянка). */
function sumOrdersKmMoney(list, shift){
  if(shift && shift.odometer!=null){
    const dk=typeof driverShiftDayKm==='function'?driverShiftDayKm(shift):null;
    if(dk!=null) return dk;
  }
  let sum=0;
  let any=false;
  (list||[]).forEach(o=>{
    const t=orderKmForLogistSum(o);
    if(t!=null){ sum+=t; any=true; }
  });
  return any?round2(sum):0;
}
/** Минуты между ISO-метками; null если нет данных. */
function minutesBetween(fromIso, toIso){
  if(!fromIso || !toIso) return null;
  const a=new Date(fromIso).getTime(), b=new Date(toIso).getTime();
  if(Number.isNaN(a)||Number.isNaN(b)||b<a) return null;
  return Math.round((b-a)/60000);
}
function hoursFromMinutes(min){
  if(min==null) return null;
  return round2(min/60);
}
/** «1 ч 25 мин» / «45 мин» / «2 ч» */
function formatDurationMin(min){
  if(min==null || min<0) return '—';
  const h=Math.floor(min/60), m=min%60;
  if(h<=0) return `${m} мин`;
  if(m===0) return `${h} ч`;
  return `${h} ч ${m} мин`;
}
/**
 * Времена по заказу:
 * — до заказа: выезд → прибытие на загрузку
 * — с грузом: загрузка → окончание перевозки
 * — до стоянки: окончание → стоянка
 * — всего: выезд (или загрузка) → стоянка (или окончание)
 */
function recomputeOrderTimes(o){
  if(!o) return o;
  o.timeToOrderMin=minutesBetween(o.departAt, o.arrivedAt);
  o.timeLoadedMin=minutesBetween(o.arrivedAt, o.endAt);
  o.timeToParkingMin=minutesBetween(o.endAt, o.parkingAt);
  const start=o.departAt||o.arrivedAt||null;
  const end=o.parkingAt||o.endAt||o.closedAt||null;
  o.timeTotalMin=minutesBetween(start, end);
  o.timeToOrderHours=hoursFromMinutes(o.timeToOrderMin);
  o.timeLoadedHours=hoursFromMinutes(o.timeLoadedMin);
  o.timeToParkingHours=hoursFromMinutes(o.timeToParkingMin);
  o.timeTotalHours=hoursFromMinutes(o.timeTotalMin);
  return o;
}
function orderTimesLines(o){
  if(!o) return '';
  recomputeOrderTimes(o);
  // Всегда показываем в карточке — иначе кажется, что времени нет
  return `<div class="schedule-box">
    <strong>Время на заказ</strong><br>
    до заказа: <b>${esc(formatDurationMin(o.timeToOrderMin))}</b>
    · с грузом: <b>${esc(formatDurationMin(o.timeLoadedMin))}</b>
    · до стоянки: <b>${esc(formatDurationMin(o.timeToParkingMin))}</b>
    · <b>всего: ${esc(formatDurationMin(o.timeTotalMin))}</b>
  </div>`;
}
/* orderTimesText → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
/** Восстановить закрытие/одометры, если sync стёр closedAt, но км остались. */
function healOrderCloseState(o){
  if(!o||o.cancelledAt) return false;
  if(healPhantomPortalClose(o)) return true;
  if(healFalseClosedInboxOrder(o)) return true;
  let changed=false;
  if(o.loadedKm!=null && o.startOdometer!=null && o.endOdometer==null){
    o.endOdometer=o.startOdometer+o.loadedKm;
    changed=true;
  }
  if(o.endOdometer!=null && o.startOdometer!=null && o.loadedKm==null){
    o.loadedKm=Math.max(0, o.endOdometer-o.startOdometer);
    changed=true;
  }
  if(looksClosedOrder(o) && !o.closedAt && !isUnassignedPortalOrder(o)
    && !(orderNeverStartedTrip(o) && typeof orderKeepsLogist==='function' && orderKeepsLogist(o))
    && !(typeof orderAwaitingFinalize==='function' && orderAwaitingFinalize(o))){
    o.closedAt=o.parkingAt||o.endAt||o.arrivedAt||o.createdAt||new Date().toISOString();
    changed=true;
  }
  return changed;
}
/** Добиваем метки на старых заказах, где одометр уже есть, а ISO-времени нет. */
function ensureOrderTimeStamps(o){
  if(!o) return o;
  healOrderCloseState(o);
  if(o.departOdometer!=null && !o.departAt) o.departAt=o.createdAt||null;
  if(o.startOdometer!=null && !o.arrivedAt) o.arrivedAt=o.departAt||o.createdAt||null;
  if(o.endOdometer!=null && !o.endAt) o.endAt=o.closedAt||null;
  if(o.emptyKmAfter!=null && o.endOdometer!=null && !o.parkingAt && o.closedAt) o.parkingAt=o.closedAt;
  recomputeOrderTimes(o);
  return o;
}
