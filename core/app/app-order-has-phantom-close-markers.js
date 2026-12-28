/* Общий код приложения (app.js): orderHasPhantomCloseMarkers, logistMargin, logistMarginLine … — перенесено из app.js без изменений, фаза 7.4. */
function orderHasPhantomCloseMarkers(o){
  if(!o) return false;
  return !!(o.closedAt || o.endOdometer!=null || o.loadedKm!=null || o.emptyKmAfter!=null);
}
/** Снять ложное «закрытие» у портальных/логистских заявок без выезда (до и после назначения). */
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
/** Заявка с портала / order.html без назначения — одометр «выезд» с sync/shift ложный → во «Входящие». */
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
function logistMargin(o){
  const client=+(o.price??o.priceForClient)||0;
  const carr=+(o.carrierPrice??o.priceForCarrier)||0;
  if(!(client>0) && !(carr>0)) return null;
  return {
    client:client||null,
    carrier:carr||null,
    margin:(client>0 && carr>0)?Math.round((client-carr)*100)/100:null
  };
}
function logistMarginLine(o){
  const m=logistMargin(o);
  if(!m) return '';
  if(m.margin!=null) return `Заказчику ${fmt(m.client)} ₽ · перевозчику ${fmt(m.carrier)} ₽ · вам ${fmt(m.margin)} ₽`;
  if(m.client) return `Заказчику ${fmt(m.client)} ₽ · ставку перевозчику ещё не задали`;
  return `Перевозчику ${fmt(m.carrier)} ₽`;
}
/** Подача в прошлом, рейс не начат и не закрыт — «просрочена» в канбане. */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** Подпись данных заказа, которые водитель подтверждает. Ход рейса и скрытый от водителя заказчик сюда не входят. */
function orderDriverAckKey(o){
  const pts=(Array.isArray(o&&o.routePoints)?o.routePoints:[]).map(p=>String((p&&p.kind)||'')+':'+String((p&&p.address)||'').trim()).join('|');
  return JSON.stringify([
    String((o&&o.date)||''),String((o&&o.time)||''),String((o&&o.vehicleAt)||''),
    String((o&&o.driverId)||''),String((o&&o.vehicleId)||''),String((o&&o.vehiclePlate)||''),
    String((o&&o.loadingAddress)||''),String((o&&o.unloadingAddress)||''),pts,
    String((o&&o.cargoDescription)||''),String((o&&o.requirements)||''),'',
    String((o&&o.priceForClient)??''),String((o&&o.loadingContactName)||''),String((o&&o.loadingContactPhone)||''),
    String((o&&o.unloadingContactName)||''),String((o&&o.unloadingContactPhone)||''),
    String((o&&o.contactName)||''),String((o&&o.contactPhone)||''),
    String((o&&o.comment)||''),String((o&&o.notes)||''),String((o&&o.transportDocMode)||''),
    String((o&&o.cargoWeightKg)??''),String((o&&o.cargoVolumeM3)??''),
    String((o&&o.price)??''),String((o&&o.driverPercent)??''),String((o&&o.salaryBonus)??'')
  ]);
}
function orderDriverAckState(o){
  if(!o||!(o.driverId||o.driverName)||o.cancelledAt||looksClosedOrder(o)) return '';
  // Подтверждение нужно только до старта рейса и только на сегодня/будущие даты.
  // Старые незакрытые заказы не должны висеть как «Ожидает подтверждения».
  if(o.startOdometer!=null||o.departOdometer!=null||o.departAt||o.arrivedAt) return '';
  const raw=String((o.vehicleAt||o.date)||'');
  if(!raw) return '';
  const day=(typeof moscowDayKey==='function')?moscowDayKey(raw):(Number.isFinite(Date.parse(raw))?new Date(Date.parse(raw)+3*36e5).toISOString().slice(0,10):'');
  const today=(typeof moscowDayKey==='function')?moscowDayKey(new Date()):new Date(Date.now()+3*36e5).toISOString().slice(0,10);
  if(!day||!today||day<today) return '';
  if(!o.driverAckAt) return 'pending';
  return o.driverAckSig===orderDriverAckKey(o)?'confirmed':'pending';
}
function statusText(o){
  if(o.cancelledAt || (o.closedAt && o.cancelReason)) return 'Отменён';
  if(looksClosedOrder(o)){
    // Статус из базы бота: payment = «рассчитан», unpay = «закрыт, не рассчитан». calcRequired/calcDone — с сервера.
    const done=o.calcDone===true||(o.calcDone==null&&(typeof orderCalcDone==='function'?orderCalcDone(o):o.botStatus==='payment'));
    const req=o.calcRequired===true||o.botStatus==='unpay'||(o.calcRequired==null&&typeof orderCalcRequired==='function'&&orderCalcRequired(o));
    if(done) return 'Рассчитан';
    if(req) return 'Закрыт · не рассчитан';
    return 'Закрыт';
  }
  const ack=(typeof orderDriverAckState==='function')?orderDriverAckState(o):'';
  if(ack==='pending') return 'Ожидает подтверждения';
  if(ack==='confirmed') return 'Подтверждён';
  if(isLogistInboxOrder(o)){
    if(typeof isBookingRequested==='function' && isBookingRequested(o)) return 'Бронь · жду подтверждения';
    if(typeof isBookingConfirmed==='function' && isBookingConfirmed(o)) return o.fulfillment==='direct'?'Прямой · бронь в календаре':'Входящая · бронь в календаре';
    return o.fulfillment==='direct'?'Прямой · жду парк':'Входящая';
  }
  if(o.onExchange && o.startOdometer==null) return 'На бирже (ищем партнёра)';
  if(o.startOdometer!=null && o.staysLoadedOvernight) return 'В работе · до выгрузки';
  if(typeof orderAwaitingFinalize==='function'&&orderAwaitingFinalize(o)) return 'На выгрузке · ждём закрытие';
  // После погрузки: «В работе» только когда выехал с грузом на выгрузку
  if(o.startOdometer!=null && typeof orderLeftLoading==='function'&&orderLeftLoading(o)) return 'В работе';
  if(o.startOdometer!=null||o.arrivedAt) return 'На погрузке';
  if(o.departOdometer!=null) return 'В пути · ждём загрузку';
  if(o.executorType==='partner' && o.transportApp) return 'Партнёр везёт';
  if(!o.onExchange && o.startOdometer==null && o.departOdometer==null && waitingLogistDriver(o.driverName)){
    return 'Черновик';
  }
  return 'Назначен';
}
/* cancelOrder → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-delete-cancel.js (фаза 7.3) */
/** Boot/heal: убрать только tombstone из списков; отменённые по cancelledAt не трогаем. */
function purgeCancelledOrders(){
  return purgeDeadOrdersEverywhere();
}
