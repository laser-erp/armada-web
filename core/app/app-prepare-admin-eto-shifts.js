/* Общий код приложения (app.js): prepareAdminEtoShifts, adminParkOpenShiftGroupCount, adminOpenShifts … — перенесено из app.js без изменений, фаза 7.4. */
function prepareAdminEtoShifts(){
  const sig=String(state.dataEpoch||0)+':'+(state.shifts||[]).length;
  if(_prepareAdminEtoSig===sig) return;
  _prepareAdminEtoSig=sig;
  (state.shifts||[]).forEach(s=>{
    if(!s) return;
    normalizeShiftRecordForAdmin(s);
    if(s.endedAt || s.abandoned || s.status==='closed' || s.status==='abandoned') return;
    if(s.driverName || s.vehiclePlate) stampShiftOwner(s, s.driverName||null, s.vehiclePlate||null);
  });
}
/** Число групп Парка с реально открытой сменой (для сверки с ЕТО). */
function adminParkOpenShiftGroupCount(orders){
  if(typeof buildAdminShiftDayGroups!=='function') return 0;
  const {groups}=buildAdminShiftDayGroups(orders||[]);
  return groups.filter(g=>g&&g.openShift&&!adminShiftGroupIsUnassigned(g)).length;
}
/** Открытые смены водителей фирмы админа (для вкладки ЕТО). */
function adminOpenShifts(){
  prepareAdminEtoShifts();
  const see=typeof canAdminSeeShift==='function'?canAdminSeeShift:shiftBelongsToAdminView;
  return (state.shifts||[])
    .filter(s=>adminShiftIsActiveOpen(s) && see(s) && matchesShiftOwnerFilter(s))
    .sort((a,b)=>new Date(b.startedAt)-new Date(a.startedAt));
}
function etoStepLabel(shift){
  if(!shift) return '—';
  if(shift.endedAt) return 'Смена закрыта';
  if(isEtoDone(shift)) return 'ЕТО пройден';
  if(!shift.vehiclePlate&&shift.medStatus==='pending'&&!(shift.preTripMedical&&shift.preTripMedical.at)) return 'Ждёт медосмотр';
  if(!shift.vehiclePlate) return 'Выбор авто';
  if(shift.odometer==null) return 'Одометр';
  if(shift.fuelLiters==null) return 'Топливо';
  if(!(shift.gur||shift.powerSteeringLevel)) return 'Уровень ГУР';
  if(!(shift.coolant||shift.coolantLevel)) return 'Уровень ОЖ';
  const L=shift.light||{};
  if(!L.lowBeam || !L.brake || !L.turn) return 'Освещение';
  if(!(shift.oil||shift.engineOilLevel)) return 'Масло ДВС';
  return 'ЕТО не завершён';
}
function etoMark(ok){ return ok?'<b class="eto-ok">ок</b>':'<b class="eto-wait">нет</b>'; }
function openShifts(){
  return (state.shifts||[]).filter(s=>!s.endedAt)
    .sort((a,b)=>new Date(b.startedAt)-new Date(a.startedAt));
}
/** Открытые смены только текущего водителя (и его фирмы), не чужие. */
function openShiftsForDriver(){
  const sessId=typeof driverSessionDriverId==='function'?String(driverSessionDriverId()||'').trim():'';
  return openShifts().filter(s=>{
    if(s.abandoned){
      // «Брошена», но без endedAt (28.10, смена 1398bf68 после отмены «ждёт медосмотр»): её не видит никто и закрыть нечем —
      // своя смена без незакрытых заказов закрывается и уходит на сервер
      if(!s.endedAt && shiftAssignedDriverId(s) && typeof shiftBelongsToDriver==='function' && shiftBelongsToDriver(s)
        && !(typeof shiftHasBlockingOpenOrder==='function' && shiftHasBlockingOpenOrder(s))){
        s.endedAt=new Date().toISOString();
        if(s.medStatus==='pending') s.medStatus='cancelled';
        if(typeof pushSealedShiftToEntity==='function') pushSealedShiftToEntity(s);
      }
      return false;
    }
    if(shiftAssignedDriverId(s)) return typeof shiftBelongsToDriver==='function'&&shiftBelongsToDriver(s);
    // С driverId в сессии — смены без driverId не показываем (закрытые на сервере «призраки»)
    if(sessId){
      if(!s.endedAt){ s.endedAt=new Date().toISOString(); s.abandoned=true; }
      return false;
    }
    // Старые смены без driverId — только если у сессии тоже нет id
    if(!DRIVER_COMPANY_ID || !s.vehiclePlate) return false;
    return fleetVehiclesForCompany(DRIVER_COMPANY_ID).some(v=>v.plate===s.vehiclePlate);
  });
}
/* findClosedShiftTodaySamePlate → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
/* copyEtoFieldsToShift → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
function findOpenShift(){
  if(typeof pruneDriverGhostOpenShifts==='function') pruneDriverGhostOpenShifts();
  const open=openShiftsForDriver();
  if(!open.length) return null;
  // Текущая живая смена важнее «новой пустой», если у неё не хуже прогресс ЕТО
  if(state.shift && !state.shift.endedAt && open.some(s=>s.id===state.shift.id)){
    const live=open.find(s=>s.id===state.shift.id)||state.shift;
    const best=[...open].sort((a,b)=>etoProgressScore(b)-etoProgressScore(a) || new Date(b.startedAt)-new Date(a.startedAt))[0];
    if(best && etoProgressScore(best)>etoProgressScore(live)) return best;
    return live;
  }
  // Сначала полностью пройденный ЕТО, иначе — максимальный прогресс (не «самая новая пустая»)
  const done=open.find(s=>isEtoDone(s));
  if(done) return done;
  return [...open].sort((a,b)=>etoProgressScore(b)-etoProgressScore(a) || new Date(b.startedAt)-new Date(a.startedAt))[0];
}
/** Локальный календарный день YYYY-MM-DD (как isSameLocalDay). */
function localDayKey(iso){
  if(!iso) return '';
  const d=iso instanceof Date ? iso : new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
/** Есть незакрытый заказ, из‑за которого смену нельзя «забыть» автоматически. */
function shiftHasBlockingOpenOrder(s){
  return (s.orders||[]).some(o=>orderBlocksOpenShiftGroup(o));
}
/* sealForgottenOpenShift → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
/** Открытая смена прошлого дня без активного заказа (кандидат на закрытие утренним одометром). */
function sessionDriverIdForName(driverName){
  const sess=typeof driverSessionDriverId==='function'?String(driverSessionDriverId()||'').trim():'';
  if(sess) return sess;
  const rec=driverName?findDriverRecord(driverName, DRIVER_COMPANY_ID):null;
  return rec&&rec.id?String(rec.id):'';
}
/* driver-prev-day-shift: findPreviousDayOpenShift … закрытие вчерашней смены → cabinets/driver-employee/blocks/driver-prev-day-shift.js (фаза 7.3) */
function etoProgressScore(s){
  if(!s) return 0;
  let n=0;
  if(s.vehiclePlate) n++;
  if(s.odometer!=null) n++;
  if(s.fuelLiters!=null) n++;
  if(s.gur||s.powerSteeringLevel) n++;
  if(s.coolant||s.coolantLevel) n++;
  const L=s.light||{};
  if(L.lowBeam&&L.brake&&L.turn) n++;
  if(s.oil||s.engineOilLevel) n++;
  if(s.completedAt) n+=2;
  if(isEtoDone(s)) n+=5;
  return n;
}
/* ORDER_ASSIGN_KEYS → core/order/order-guards.js (загружается раньше app.js) */
function orderAssignmentMergeRevision(o){
  if(!o||typeof o!=='object') return 0;
  let rev=+(o.customerDriverDocsConfirmRev||0);
  if(Array.isArray(o.crewChangeLog)) rev=Math.max(rev, o.crewChangeLog.length);
  return rev;
}
function orderAssignmentSnapshot(o){
  if(!o) return null;
  const snap={};
  ORDER_ASSIGN_KEYS.forEach(k=>{ if(o[k]!=null&&o[k]!=='') snap[k]=o[k]; });
  if(o.transportApp) snap.transportApp=structuredClone(o.transportApp);
  if(o.customerDriverDocsConfirm) snap.customerDriverDocsConfirm=structuredClone(o.customerDriverDocsConfirm);
  return Object.keys(snap).length?snap:null;
}
/** Не подмешивать ложное закрытие из локальной копии (портал / назначен, но без выезда). */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** Назначение логиста не откатывать к «Диспетчер» при sync. */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
function restoreOrderAssignmentIfLost(cur, snap){
  if(!cur||!snap||typeof orderHasDriverVehicleAssigned!=='function') return false;
  const had=orderHasDriverVehicleAssigned(snap);
  const has=orderHasDriverVehicleAssigned(cur);
  if(!had||has) return false;
  Object.assign(cur, snap);
  if(typeof healPhantomPortalClose==='function') healPhantomPortalClose(cur);
  if(typeof syncOrderDocsOnAssign==='function') syncOrderDocsOnAssign(cur);
  return true;
}
/** Бронь и флаги линковки «до стоянки» — не затирать null с другой копии при Object.assign. */
function snapshotOrderBookAndLink(o){
  if(!o) return null;
  return {
    bookedPlate: o.bookedPlate,
    bookStatus: o.bookStatus,
    bookConfirmedAt: o.bookConfirmedAt,
    bookRejectedAt: o.bookRejectedAt,
    vehicleAt: o.vehicleAt,
    linkEmptyAfterToNext: o.linkEmptyAfterToNext,
    emptyAfterLinkedFromNext: o.emptyAfterLinkedFromNext,
    emptyKmAfter: o.emptyKmAfter,
  };
}
function restoreOrderBookAndLinkIfLost(cur, snap){
  if(!cur||!snap) return;
  const str=v=>String(v||'').trim();
  if(str(snap.bookedPlate)||snap.bookStatus){
    if(!str(cur.bookedPlate)&&!cur.bookStatus){
      cur.bookedPlate=snap.bookedPlate;
      cur.bookStatus=snap.bookStatus;
      cur.bookConfirmedAt=snap.bookConfirmedAt;
      cur.bookRejectedAt=snap.bookRejectedAt;
      if(snap.vehicleAt) cur.vehicleAt=snap.vehicleAt;
    }
  }
  if(snap.linkEmptyAfterToNext){
    if(!cur.linkEmptyAfterToNext){
      cur.linkEmptyAfterToNext=true;
      if(snap.emptyKmAfter!=null && cur.emptyKmAfter==null) cur.emptyKmAfter=snap.emptyKmAfter;
    }
  }
  if(snap.emptyAfterLinkedFromNext && !cur.emptyAfterLinkedFromNext){
    cur.emptyAfterLinkedFromNext=true;
    if(snap.emptyKmAfter!=null) cur.emptyKmAfter=snap.emptyKmAfter;
  }
}
