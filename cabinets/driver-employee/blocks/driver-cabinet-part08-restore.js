/* АРМАДА driver-cabinet — восстановление рабочего процесса заказа (restoreOrderWorkflow). Фаза 7.4: деление driver-cabinet-part08.js, перенос без изменений. */
function restoreOrderWorkflow(shift){
  if(!shift) return false;
  // Сначала снимем залипшие шаги (закрытый заказ после синка и т.п.)
  try{ healStuckOrderSteps(); }catch(_){}
  // Живой заказ «в пути» важнее сохранённого create-order
  const enRoute=(state.orders||[]).find(o=>(typeof orderEnRouteToLoading==='function'?orderEnRouteToLoading(o):(!looksClosedOrder(o)&&!o.cancelledAt&&o.departOdometer!=null&&o.startOdometer==null))
    && (typeof orderBelongsToShiftDriver==='function'?orderBelongsToShiftDriver(o,shift):orderBelongsToDriver(o)));
  if(enRoute){
    state.orderStep='arriveAssignedOdometer';
    state.draft=Object.assign({}, shift.draft||{}, {assignedId:enRoute.id, plate:shift.vehiclePlate||enRoute.vehiclePlate||''});
    return true;
  }
  const saved=shift.orderStep && shift.orderStep!=='idle' ? shift.orderStep : '';
  if(saved){
    // Старый шаг closingEmptyAfter: заказ уже должен быть закрыт сразу после заправки
    if(saved==='closingEmptyAfter' && shift.draft && shift.draft.closeOdo!=null){
      state.draft=shift.draft?structuredClone(shift.draft):{};
      if(!state.draft.closingOrderId){
        const open=inProgressOrder();
        if(open) state.draft.closingOrderId=open.id;
      }
      state.orderStep='closingEmptyAfter'; // обработаем в resume → auto finalize
      return true;
    }
    // Старый ручной «доп. пробег» → вопрос куда едут
    if(saved==='postCloseEmptyAfter'){
      state.draft=shift.draft?structuredClone(shift.draft):{};
      state.orderStep='postCloseWhere';
      return true;
    }
    if(isAssignedFlowStep(saved)){
      // без enRoute выше — шаг мёртвый
      shift.orderStep='idle'; shift.draft={};
      return false;
    }
    if(isCreateFlowStep(saved)){
      if(inProgressOrder()){
        // открытый заказ важнее полусозданного
        shift.orderStep='idle'; shift.draft={};
        return false;
      }
      // Старый шаг: одометр при создании → теперь сразу номер дня / адреса
      if(saved==='arrivalOdometer'){
        if(!draftHasCreateProgress(shift.draft)){
          const msgs=shift.messages||[];
          const healed=msgs.some(m=>/восстановлен в смене|Заказ №\d+: закрыт/i.test(String(m.text||'')));
          if(healed){
            shift.orderStep='idle'; shift.draft={};
            return false;
          }
        }
        state.orderStep='dayNumber';
        state.draft=shift.draft?structuredClone(shift.draft):{};
        if(!state.draft.plate && shift.vehiclePlate) state.draft.plate=shift.vehiclePlate;
        delete state.draft.startOdo; delete state.draft.prevOdo; delete state.draft.arrivedAt;
        return true;
      }
    }
    state.orderStep=saved;
    state.draft=shift.draft?structuredClone(shift.draft):{};
    if(!state.draft.plate && shift.vehiclePlate) state.draft.plate=shift.vehiclePlate;
    return true;
  }
  const msgs=shift.messages||[];
  // Хвост чата: не откатываемся к «прибытию», если позже заказ уже закрыли/восстановили
  const lastMeaningful=[...msgs].reverse().find(m=>{
    if(m.author!=='bot') return false;
    const t=String(m.text||'');
    return !/^Продолжаем оформление заказа/i.test(t) && !/^Продолжаем закрытие заказа/i.test(t);
  });
  const t=String(lastMeaningful&&lastMeaningful.text||'');
  if(/закрыт \(восстановлен|восстановлен в смене|Заказ №\d+: закрыт/i.test(t)){
    return false;
  }
  if(/уже в пути|прибытию на загрузку|одометр.*прибыт.*загруз/i.test(t)){
    const en=(state.orders||[]).find(o=>(typeof orderEnRouteToLoading==='function'?orderEnRouteToLoading(o):(!looksClosedOrder(o)&&!o.cancelledAt&&o.departOdometer!=null&&o.startOdometer==null)) && (typeof orderBelongsToShiftDriver==='function'?orderBelongsToShiftDriver(o,shift):orderBelongsToDriver(o)));
    if(en){
      state.orderStep='arriveAssignedOdometer';
      state.draft={assignedId:en.id, plate:shift.vehiclePlate||''};
      return true;
    }
    // Старое самосоздание с одометром при создании — продолжаем с номера дня
    const idx=msgs.findLastIndex?msgs.findLastIndex(m=>m===lastMeaningful):msgs.lastIndexOf(lastMeaningful);
    const after=idx>=0?msgs.slice(idx+1):[];
    if(after.some(m=>/закрыт|восстановлен в смене/i.test(String(m.text||'')))) return false;
    state.orderStep='dayNumber';
    state.draft=Object.assign({}, shift.draft||{}, {plate:shift.vehiclePlate||(shift.draft&&shift.draft.plate)||''});
    delete state.draft.startOdo; delete state.draft.prevOdo; delete state.draft.arrivedAt;
    return true;
  }
  if(/номер заказа за день/i.test(t)){
    state.orderStep='dayNumber';
    state.draft=Object.assign({}, shift.draft||{}, {plate:shift.vehiclePlate||''});
    return true;
  }
  if(/адрес загрузки/i.test(t)){ state.orderStep='loading'; state.draft=Object.assign({}, shift.draft||{}); return true; }
  if(/адрес выгрузки/i.test(t)){ state.orderStep='unloading'; state.draft=Object.assign({}, shift.draft||{}); return true; }
  if(/Как оформляем документы/i.test(t)){ state.orderStep='transportDocMode'; state.draft=Object.assign({}, shift.draft||{}); return true; }
  if(/Выберите автомобиль для заказа/i.test(t)){ state.orderStep='chooseVehicle'; state.draft={}; return true; }
  return false;
}
