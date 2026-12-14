/* Номер рейса за день (Евгений 23.11: «я задумывал это как водитель должен записывать номер рейса за день»;
 * «пускай программа сама считает номера»). Поле заявки dayNumber: 1 — первый рейс водителя/машины за день.
 * Считается автоматически: заявки того же водителя (или машины) с той же датой подачи, созданные раньше, + 1. */
function otnDayKey(o){
  const t=o&&(o.vehicleAt||o.arrivedAt||o.createdAt);
  if(!t) return '';
  const d=new Date(t);
  if(Number.isNaN(d.getTime())) return '';
  return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
}
function otnWhoKeys(o){
  const plate=String(o&&o.vehiclePlate||'').replace(/\s+/g,'').toUpperCase();
  return [o&&o.driverId?'d:'+o.driverId:'', o&&o.driverName?'n:'+String(o.driverName).trim().toLowerCase():'', plate&&plate!=='—'?'p:'+plate:''].filter(Boolean);
}
/** Номер рейса за день для заявки o среди orders (сама o в списке может быть — не считается). */
function orderTripNumberOfDay(o, orders){
  const who=otnWhoKeys(o), day=otnDayKey(o);
  if(!who.length||!day) return 1;
  const mine=String(o.createdAt||'');
  const n=(orders||[]).filter(x=>x&&x!==o&&x.id!==o.id&&!x.cancelledAt&&otnDayKey(x)===day
    &&otnWhoKeys(x).some(k=>who.includes(k))&&(!mine||String(x.createdAt||'')<=mine)).length;
  return n+1;
}
