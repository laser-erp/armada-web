/* Вторая половина core/app/app-upsert-order.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-upsert-order.js. */
/* openOrder → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
// allOrders — в store.js (нужен до app.js на /a/)
function isBookingRequested(o){
  return !!(o && String(o.bookedPlate||'').trim() && o.bookStatus==='requested');
}
function isBookingConfirmed(o){
  return !!(o && String(o.bookedPlate||'').trim() && o.bookStatus==='confirmed');
}
function confirmedBookingDayKey(o){
  if(!isBookingConfirmed(o) || o.cancelledAt) return '';
  return typeof dayKeyFromIso==='function'?dayKeyFromIso(o.vehicleAt):'';
}
/* monthCalHtml → cabinets/customer/blocks/portal/customer-portal-helpers.js (фаза 7.3) */
function stampConfirmedBooking(o, plate){
  if(!o) return;
  const p=String(plate||o.bookedPlate||'').trim();
  if(!p) return;
  o.bookedPlate=p;
  o.bookStatus='confirmed';
  o.bookConfirmedAt=new Date().toISOString();
  o.bookRejectedAt=null;
}
function clearOrderBooking(o){
  if(!o) return;
  o.bookedPlate=null;
  o.bookStatus=null;
  o.bookConfirmedAt=null;
  o.bookRejectedAt=null;
}
function waitingLogistDriver(name){
  const n=String(name||'').trim();
  return !n || n==='—' || n==='-' || n==='Биржа' || n==='Диспетчер';
}
function orderKeepsLogist(o){
  if(!o) return false;
  return o.executorType==='logist' || o.customerSubmitted || o.fulfillment==='logist' || o.fulfillment==='direct';
}
function orderHasEffectiveAssignment(o){
  if(!o) return false;
  if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)) return true;
  const t=o.customerDriverDocsConfirm&&o.customerDriverDocsConfirm.text;
  if(t){
    const drv=String(t.driverName||'').trim();
    const plate=String(t.plate||'').trim();
    if(drv&&plate&&!waitingLogistDriver(drv)&&plate!=='—'&&plate!=='-') return true;
  }
  const app=o.transportApp;
  if(app){
    const drv=String(app.driverName||'').trim();
    const plate=String(app.vehiclePlate||'').trim();
    if(drv&&plate&&!waitingLogistDriver(drv)&&plate!=='—'&&plate!=='-') return true;
  }
  return false;
}
/** Портал/логист: водитель и ТС ещё не назначены (одометр не учитываем — бывает ложный sync). */
function portalOrderAwaitingAssignment(o){
  if(!o||o.cancelledAt||o.onExchange) return false;
  if(!orderKeepsLogist(o)) return false;
  if(orderHasEffectiveAssignment(o)) return false;
  if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)) return false;
  return true;
}
/** Заявка логисту/с портала: выезд не начат, водитель+ТС ещё не назначены по факту. */
function portalOrderNeedsLogistAssign(o){
  if(!portalOrderAwaitingAssignment(o)) return false;
  if(o.startOdometer!=null||o.departOdometer!=null) return false;
  return true;
}
/** Сбросить ложное «назначение» (имя водителя без ТС) — во «Входящие». */
function healPortalInboxDriverStub(o){
  if(!portalOrderNeedsLogistAssign(o)) return false;
  let changed=false;
  if(o.ownFleetDriverId){ o.ownFleetDriverId=null; changed=true; }
  const drv=String(o.driverName||'').trim();
  if(drv&&!waitingLogistDriver(drv)){ o.driverName='Диспетчер'; changed=true; }
  const plate=String(o.vehiclePlate||'').trim();
  if(plate&&plate!=='—'&&plate!=='-'&&!String(o.bookedPlate||'').trim()){
    o.vehiclePlate='—'; changed=true;
  }
  return changed;
}
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
function orderLinkedToShift(shift, o){
  return !!(shift&&o&&o.id&&(shift.orders||[]).some(x=>x&&x.id===o.id));
}
/** Не закрывать заказ по старому «Заказ №N закрыт» из чата другой смены / после перенумерации. */
function canHydrateCloseFromShiftMessage(o, shift, msgAt){
  if(!o||!shift) return false;
  if(isUnassignedPortalOrder(o)) return false;
  if(o.createdAt&&msgAt){
    const tc=new Date(o.createdAt).getTime();
    const tm=new Date(msgAt).getTime();
    if(!Number.isNaN(tc)&&!Number.isNaN(tm)&&tm<tc) return false;
  }
  if(!orderLinkedToShift(shift,o)&&o.startOdometer==null) return false;
  return true;
}
