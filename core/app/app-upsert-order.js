/* Общий код приложения (app.js): upsertOrder, orderById, orderCustomerIsIndividual … — перенесено из app.js без изменений, фаза 7.4. */
async function upsertOrder(order){
  if(!order||!order.id) return { ok:false, err:'no_order' };
  if(typeof applyOrderSchedule==='function'&&order&&order.vehicleAt) applyOrderSchedule(order);
  // 14.12 БАГИ №240: order.status не должен «вечно» оставаться new — синхронизируем с этапом заявки
  if(typeof syncOrderStatusField==='function') syncOrderStatusField(order);
  const i=state.orders.findIndex(o=>o.id===order.id);
  const isNew=i<0;
  if(i>=0) state.orders[i]=order; else state.orders.unshift(order);
  let linked=false;
  state.shifts.forEach(s=>{
    const j=(s.orders||[]).findIndex(o=>o.id===order.id);
    if(j>=0){ s.orders[j]=order; linked=true; }
  });
  // Не оставляем заказ только в общем списке — привязываем к смене
  if(!linked){
    const host=findShiftForOrder(order);
    if(host){
      host.orders=host.orders||[];
      host.orders.push(order);
    } else if(state.shift && !state.shift.endedAt && state.shift.id){
      if(!state.shift.orders) state.shift.orders=[];
      if(!state.shift.orders.some(o=>o.id===order.id)) state.shift.orders.push(order);
      const si=state.shifts.findIndex(s=>s.id===state.shift.id);
      if(si>=0) state.shifts[si]=state.shift;
    }
  }
  rememberCustomer(order);
  if(typeof persistLocalOnly==='function') persistLocalOnly();
  else persist();
  const customerPortalUpsert=(function(){
    try{
      if(typeof currentAdmin!=='undefined'&&currentAdmin) return false;
      if(typeof armadaCustomerPortalActive==='function'&&armadaCustomerPortalActive()) return true;
      if(typeof currentCustomer!=='undefined'&&currentCustomer) return true;
    }catch(_){}
    return false;
  })();
  if(navigator.onLine===false){
    if(!customerPortalUpsert&&typeof persist==='function') persist();
    return { ok:false, offline:true, err:'offline' };
  }
  if(typeof persistAdminOrderImmediate==='function'&&typeof currentAdmin!=='undefined'&&currentAdmin){
    const r=await persistAdminOrderImmediate(order, { isNew });
    if(!r||!r.ok){
      if(isNew) rollbackNewOrderLocal(order.id);
      const msg=r&&r.message?String(r.message):'';
      const errObj=r&&r.err?r.err:null;
      const errMsg=errObj&&errObj.message?String(errObj.message):'';
      return {
        ok:false,
        offline:!!(r&&r.offline),
        err:r&&r.err?r.err:'push_failed',
        message:msg||errMsg||'Не удалось сохранить заказ на сервере',
      };
    }
    return { ok:true };
  }
  if(customerPortalUpsert) return { ok:true, portalLocalOnly:true };
  persist();
  // Водитель: ход рейса — и в таблицу заявок (БАГИ №123)
  if(typeof DRIVER!=='undefined'&&DRIVER&&typeof persistDriverOrderTripImmediate==='function'){
    // ошибки — в очередь с повтором и «не сохранено» на экране (внутри функции)
    persistDriverOrderTripImmediate(order);
  }
  return { ok:true };
}
function orderById(id){ return id?(state.orders||[]).find(o=>o.id===id)||null:null; }
function normTransportDocInn(inn){
  return String(inn||'').replace(/\D/g,'');
}
function orderCustomerIsIndividual(o){
  if(!o) return false;
  if(o.customerIsIndividual===true) return true;
  const t=String(o.customerType||'').trim().toLowerCase();
  if(t==='individual'||t==='person'||t==='physical') return true;
  const cid=String(o.customerId||'').trim();
  if(!cid&&!normTransportDocInn(o.customerInn)) return true;
  return false;
}
function orderShipperSameAsConsignee(o){
  if(!o) return false;
  const si=o.shipperSameAsCustomer!==false
    ? normTransportDocInn(o.customerInn)
    : normTransportDocInn(o.shipperInn);
  const ci=normTransportDocInn(o.consigneeInn);
  if(!si||!ci) return false;
  return si===ci;
}
/** Бумажная ТН или ЭТрН. Физлицо → бумага; ГО=ГП (свой груз) допустимо в ЭТрН; иначе по полю или ЭТрН. */
function orderTransportDocMode(o){
  if(orderCustomerIsIndividual(o)) return 'paper_tn';
  const m=String(o&&o.transportDocMode||'').trim();
  if(m==='paper_tn'||m==='etrn') return m;
  return 'etrn';
}
function orderTransportDocUsesEtrn(o){ return orderTransportDocMode(o)!=='paper_tn'; }
/* orderTransportDocModeLabel → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
/** Заказ, который сейчас закрываем (по id из draft, иначе открытый в работе). */
function orderBeingClosed(){
  const pinned=orderById(state.draft&&state.draft.closingOrderId);
  if(pinned && !pinned.cancelledAt && pinned.startOdometer!=null && !looksClosedOrder(pinned)) return pinned;
  const sortOpen=(list)=>list.sort((a,b)=>new Date(b.endAt||b.arrivedAt||b.createdAt||0)-new Date(a.endAt||a.arrivedAt||a.createdAt||0));
  // Одометр на выгрузке введён — закрытие в процессе (заправка / T4 / стоянка)
  const awaiting=(state.orders||[])
    .filter(o=>typeof orderAwaitingFinalize==='function'&&orderAwaitingFinalize(o)&&orderBelongsToDriver(o));
  if(awaiting.length) return sortOpen(awaiting)[0];
  // fallback: самый «свежий» открытый у водителя
  const open=(state.orders||[])
    .filter(o=>orderAfterLoadingArrival(o)&&orderBelongsToDriver(o));
  return sortOpen(open)[0]||null;
}


/** 14.12 БАГИ №240: order.status — в соответствии с этапом заявки (для сервера/выгрузок; UI статус производный). */
function syncOrderStatusField(o){
  if(!o||typeof o!=='object') return;
  let st='new';
  if(o.cancelledAt) st='cancelled';
  else if(o.closedAt||o.closed) st='closed';
  else if(o.startOdometer!=null||o.departOdometer!=null||o.arrivedAt||o.departAt||o.endOdometer!=null) st='in_progress';
  else if(String(o.driverName||'').trim()||o.driverId||o.vehiclePlate||o.executorType==='partner') st='assigned';
  if(o.status!==st) o.status=st;
}
