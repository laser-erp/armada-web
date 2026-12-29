/* Общий код приложения (app.js): shiftAssignedDriverId, orderBelongsToDriver, shiftBelongsToDriver … — перенесено из app.js без изменений, фаза 7.4. */
function shiftAssignedDriverId(s){
  if(!s) return '';
  return String(s.driverId||'').trim();
}
function orderBelongsToDriver(o, name){
  if(!o) return false;
  if(typeof healOrderDriverAssignment==='function') healOrderDriverAssignment(o);
  let orderDrvId=orderAssignedDriverId(o);
  if(!orderDrvId&&typeof ownerDriverClaimedOrderDriverId==='function') orderDrvId=ownerDriverClaimedOrderDriverId(o);
  if(!orderDrvId) return false;
  const sessId=typeof driverSessionDriverId==='function'?String(driverSessionDriverId()||'').trim():'';
  if(sessId) return sessId===orderDrvId;
  const who=name||DRIVER;
  const sessionRec=who?findDriverRecord(who, DRIVER_COMPANY_ID||o.ownCompanyId):null;
  return !!(sessionRec&&sessionRec.id&&String(sessionRec.id)===orderDrvId);
}
/** БАГ #290: взятый с биржи заказ owner_driver'а без driverId (partnerSpaceId наш, executorType partner) — его.
 *  Только сессия owner_driver и только свой space: наёмным водителям чужие заказы не открываются. */
function ownerDriverClaimedOrderDriverId(o){
  if(!o) return '';
  if(String(o.driverId||o.ownFleetDriverId||'').trim()) return '';
  if(o.executorType!=='partner') return '';
  if(typeof ownerDriverTrustedSpaceId!=='function') return '';
  const sid=ownerDriverTrustedSpaceId();
  if(!sid||String(o.partnerSpaceId||'').trim()!==String(sid).trim()) return '';
  const rec=typeof ownerDriverSessionRecord==='function'?ownerDriverSessionRecord():null;
  return rec&&rec.id?String(rec.id):'';
}
function shiftBelongsToDriver(s){
  if(!s) return false;
  const shiftDrvId=shiftAssignedDriverId(s);
  if(!shiftDrvId) return false;
  const sessId=typeof driverSessionDriverId==='function'?String(driverSessionDriverId()||'').trim():'';
  if(sessId) return sessId===shiftDrvId;
  const rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID||s.ownCompanyId);
  return !!(rec&&rec.id&&String(rec.id)===shiftDrvId);
}
/** Заказ относится к водителю смены — только по driverId. */
function orderBelongsToShiftDriver(o, shift){
  if(!o||!shift) return false;
  const sid=shiftAssignedDriverId(shift);
  if(!sid) return false;
  if(typeof healOrderDriverAssignment==='function') healOrderDriverAssignment(o);
  return orderAssignedDriverId(o)===sid;
}
function orderSameDriverAsShift(order, shift){
  const sid=shiftAssignedDriverId(shift);
  const oid=orderAssignedDriverId(order);
  if(sid&&oid) return sid===oid;
  return !sid&&!oid;
}
function orderNeverStartedTrip(o){
  return !!(o && o.startOdometer==null && o.departOdometer==null);
}
/** Есть признаки закрытия, даже если closedAt снёс sync. */
/** Адрес погрузки/выгрузки (как при «Повторить» у логиста). */
function orderAddressByKind(o, kind){
  if(!o) return '';
  if(kind==='loading' && o.loadingAddress) return String(o.loadingAddress).trim();
  if(kind==='unloading' && o.unloadingAddress) return String(o.unloadingAddress).trim();
  const pts=Array.isArray(o.routePoints)?o.routePoints:[];
  const hit=pts.find(p=>p&&p.address&&p.kind===kind);
  return hit?String(hit.address).trim():'';
}
/**
 * Поля для «Повторить» (логист create + портал /z): груз, маршрут, контакты, кузов, способы, комментарии.
 * Без даты подачи, цен, номера, статусов и документов.
 */
function orderRepeatSourceFields(o){
  if(!o) return null;
  return {
    loadingAddress:orderAddressByKind(o,'loading'),
    unloadingAddress:orderAddressByKind(o,'unloading'),
    loadingContactName:o.loadingContactName||'',
    loadingContactPhone:o.loadingContactPhone||'',
    unloadingContactName:o.unloadingContactName||'',
    unloadingContactPhone:o.unloadingContactPhone||'',
    contactName:o.contactName||'',
    contactPhone:o.contactPhone||'',
    cargoDescription:o.cargoDescription||'',
    cargoKind:o.cargoKind||'',
    reqPayloadTons:o.reqPayloadTons??'',
    reqLengthM:o.reqLengthM??'',
    reqWidthM:o.reqWidthM??'',
    reqHeightM:o.reqHeightM??'',
    loadingAddressNote:o.loadingAddressNote||'',
    unloadingAddressNote:o.unloadingAddressNote||'',
    vehicleTypeIds:Array.isArray(o.vehicleTypeIds)?o.vehicleTypeIds.slice():[],
    loadingMethods:Array.isArray(o.loadingMethods)?o.loadingMethods.slice():[],
    unloadingMethods:Array.isArray(o.unloadingMethods)?o.unloadingMethods.slice():[],
    loadMatchAll:!!o.loadMatchAll,
    unloadMatchAll:!!o.unloadMatchAll,
    cargoPlaces:o.cargoPlaces??'',
    cargoVolumeM3:o.cargoVolumeM3??'',
    cargoPackaging:o.cargoPackaging||'',
    cargoFragile:!!o.cargoFragile,
    cargoTempFromC:o.cargoTempFromC??'',
    cargoTempToC:o.cargoTempToC??'',
    cargoWeightKg:o.cargoWeightKg??'',
    shipperSameAsCustomer:o.shipperSameAsCustomer!==false,
    shipperName:o.shipperName||'',
    shipperInn:o.shipperInn||'',
    shipperPhone:o.shipperPhone||'',
    cargoItems:Array.isArray(o.cargoItems)?o.cargoItems.map(it=>({...it})):[]
  };
}
function looksClosedOrder(o){
  if(!o||o.cancelledAt) return false;
  if(o.status==='closed') return true;  // 19.12: бот-заказы приходят со status closed, но без closedAt
  // Исторический перенос из бота: заказ закрыт по closedAt, но одометров выезда в боте нет.
  // Без этой ветки такие заказы считались «не начатыми» и висели в «Просроченных».
  if(o.closedAt && (o.sourceTrackId!=null || o.botTrackId!=null || (o.sequentialNumber!=null && !Number.isFinite(Number(o.sequentialNumber))))) return true;
  if(typeof isUnassignedPortalOrder==='function' && isUnassignedPortalOrder(o)) return false;
  // Заявка с портала без выезда — «закрыт» из чата/синка ложный (closedAt/km без startOdometer)
  if(orderNeverStartedTrip(o) && typeof orderKeepsLogist==='function' && orderKeepsLogist(o)) return false;
  if(o.closedAt) return true;
  // Одометр на выгрузке без closedAt — заказ ещё открыт (заправка / T4 / стоянка).
  if(o.endOdometer!=null && o.startOdometer!=null && o.loadedKm!=null && !o.closedAt) return false;
  if(o.endOdometer!=null && o.emptyKmAfter!=null && o.startOdometer!=null && o.loadedKm!=null) return true;
  if(o.loadedKm!=null && o.emptyKmAfter!=null && o.startOdometer!=null && o.endOdometer!=null) return true;
  return false;
}
