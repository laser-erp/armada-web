/* Вторая половина core/etrn/etrn-etrn-persist-order.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ etrn-etrn-persist-order.js. */
function orderEtrnTitulPending(o, key){
  const t=o&&o.etrn&&o.etrn.tituls;
  return !!(t && t[key]==='pending');
}
function orderEtrnTitulSigned(o, key){
  return !!(o&&o.etrn&&o.etrn.tituls&&o.etrn.tituls[key]==='signed');
}
/** ЭТрН: выезд со стоянки не ждёт T1. T1+T2 — до выезда с грузом от грузоотправителя. */
function orderEtrnReadyForDepart(o){
  if(!o) return {ok:false, message:'Нет заказа'};
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return {ok:true};
  return {ok:true};
}
/** Выезд с погрузки с грузом — после T1 (ГО) и T2 (приём перевозчиком). */
function orderEtrnReadyForLeaveLoading(o){
  if(!o) return {ok:false, message:'Нет заказа'};
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return {ok:true};
  if(typeof orderEtrnRequiredForTrip==='function'&&!orderEtrnRequiredForTrip(o)) return {ok:true};
  if(!orderEtrnEligible(o)) return {ok:true};
  if(!o.etrn) return {ok:false, message:'Сначала оформите ЭТрН: T1 грузоотправителя и T2 перевозчика'};
  if(!orderEtrnTitulSigned(o,'t1')) return {ok:false, message:'Сначала подпись T1 грузоотправителя — без неё нельзя выехать с грузом'};
  if(!orderEtrnDriverNepAt(o,'load')) return {ok:false, message:'Подтвердите «Груз принял» (подпись водителя) — затем выезд'};
  return {ok:true};
}
/** QR инспектору — после T2 (перевозчик принял груз на погрузке). */
function orderEtrnQrAllowed(o){
  return orderEtrnTitulSigned(o,'t2');
}
function orderTransportAppSignedForEtrn(o){
  if(!o) return false;
  if(typeof orderTransportDocUsesEtrn==='function'&&!orderTransportDocUsesEtrn(o)) return true;
  if(o.transportApp&&o.transportApp.signedAt) return true;
  const st=o.docs&&o.docs.transportApp&&o.docs.transportApp.status;
  return st==='signed';
}
/** Выехал с погрузки (с грузом на выгрузку) — статус «В работе». */
function orderLeftLoading(o){
  if(!o||o.startOdometer==null) return false;
  if(o.loadedDepartAt) return true;
  if(o.endOdometer!=null) return true;
  if(o.staysLoadedOvernight) return true;
  return false;
}
/**
 * Шаг рейса (погрузка ≠ выезд с грузом ≠ выгрузка):
 * inbox | assigned | en_route_to_load | at_load | en_route_to_unload | at_unload | closed | cancelled
 */
function orderLifecycleStepKey(o){
  if(!o||o.cancelledAt) return 'cancelled';
  if(typeof looksClosedOrder==='function'&&looksClosedOrder(o)) return 'closed';
  if(o.endOdometer!=null) return 'at_unload';
  if(o.startOdometer!=null||o.arrivedAt){
    return orderLeftLoading(o)?'en_route_to_unload':'at_load';
  }
  if(o.departOdometer!=null||o.departAt) return 'en_route_to_load';
  if(typeof orderHasDriverVehicleAssigned==='function'&&orderHasDriverVehicleAssigned(o)) return 'assigned';
  return 'inbox';
}
function orderLifecycleStepLabel(step){
  const m={
    inbox:'Входящие',
    assigned:'Назначен',
    en_route_to_load:'В пути на погрузку',
    at_load:'На погрузке',
    en_route_to_unload:'В работе',
    at_unload:'На выгрузке',
    closed:'Закрыт',
    cancelled:'Отменён'
  };
  return m[step]||'Статус';
}
/**
 * Чеклист ЭТрН на карточке: T1 · T2 · QR · T3 · T4 (галочки только показ).
 * compact — для канбана.
 */
function orderEtrnChecklistHtml(o, opts){
  opts=opts||{};
  if(!o) return '';
  if(typeof orderEtrnLegsChecklistHtml==='function'){ const multi=orderEtrnLegsChecklistHtml(o,opts); if(multi) return multi; }
  const usesEtrn=typeof orderTransportDocUsesEtrn==='function'?orderTransportDocUsesEtrn(o):!!(o.etrn);
  if(!usesEtrn&&!o.etrn) return '';
  const t=o.etrn&&o.etrn.tituls||{};
  const qrOk=typeof orderEtrnQrAllowed==='function'?orderEtrnQrAllowed(o):(t.t1==='signed');
  const items=[
    {k:'T1', ok:t.t1==='signed', tip:'Грузоотправитель · до выезда с грузом'},
    {k:'T2', ok:t.t2==='signed', tip:'Перевозчик · приём на погрузке'},
    {k:'QR', ok:!!qrOk, tip:'QR инспектору · после T2'},
    {k:'T3', ok:t.t3==='signed', tip:'Грузополучатель · на выгрузке'},
    {k:'T4', ok:t.t4==='signed', tip:'Перевозчик · подтверждение доставки'}
  ];
  const step=typeof orderLifecycleStepKey==='function'?orderLifecycleStepKey(o):'';
  const stepLbl=typeof orderLifecycleStepLabel==='function'?orderLifecycleStepLabel(step):'';
  const row=items.map(it=>
    `<span class="etrn-check${it.ok?' etrn-check--on':''}" title="${esc(it.tip)}"><span class="etrn-check-mark" aria-hidden="true">${it.ok?'✓':'○'}</span>${esc(it.k)}</span>`
  ).join('');
  const head=opts.compact?'':`<div class="etrn-check-step">${esc(stepLbl||'ЭТрН')}</div>`;
  return `<div class="etrn-checklist${opts.compact?' etrn-checklist--compact':''}" role="group" aria-label="ЭТрН">${head}<div class="etrn-check-row">${row}</div></div>`;
}
