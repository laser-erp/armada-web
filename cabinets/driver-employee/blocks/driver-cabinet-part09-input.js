/* АРМАДА driver-cabinet — ввод чисел и ЕТО: submitNumber, selectFluid, submitLights. Фаза 7.4: деление driver-cabinet-part09.js, перенос без изменений. */
function submitNumber(){
  const raw=($('num')?.value||'').trim().replace(',','.');
  if(state.orderStep==='arrivalOdometer'){
    const digits=raw.replace(/\D/g,''); if(!digits){state.error='Введите целое число километров';renderInput();return;}
    const value=+digits; const prev=state.shift.lastOdometerPoint??state.shift.odometer;
    if(prev==null){state.error='Нет одометра смены';renderInput();return;}
    if(value<prev){state.error=`Одометр не может быть меньше предыдущего (${prev})`;renderInput();return;}
    state.draft.startOdo=value; state.draft.prevOdo=prev; state.draft.arrivedAt=new Date().toISOString();
    add('driver',String(value));
    /* Евгений 23.11: номер рейса за день считает программа — водитель не выбирает. */
    if(typeof orderTripNumberOfDay==='function'){ const now=new Date().toISOString(); selectDayNumber(orderTripNumberOfDay({driverName:DRIVER, vehiclePlate:state.draft.plate||(state.shift&&state.shift.vehiclePlate)||'', vehicleAt:now, createdAt:now}, state.orders)); return; }
    add('bot','Укажите номер заказа за день.'); state.orderStep='dayNumber'; state.error=''; upsertShift(); renderInput(); return;
  }
  if(state.orderStep==='departAssignedOdometer'){
    const digits=raw.replace(/\D/g,''); if(!digits){state.error='Введите целое число километров';renderInput();return;}
    acceptDepart(+digits); return;
  }
  if(state.orderStep==='arriveAssignedOdometer'||state.orderStep==='startAssignedOdometer'){
    const digits=raw.replace(/\D/g,''); if(!digits){state.error='Введите целое число километров';renderInput();return;}
    acceptArrive(+digits); return;
  }
  if(state.orderStep==='closePrevShiftParking'){
    const digits=raw.replace(/\D/g,''); if(!digits){state.error='Введите целое число километров';renderInput();return;}
    acceptClosePrevThenOpen(+digits); return;
  }
  if(state.orderStep==='closeShiftParking'){
    acceptCloseShiftParking(raw); return;
  }
  if(state.orderStep==='closeShiftFuelPrice'||state.orderStep==='closeShiftFuelLiters'){
    submitCloseShiftFuelNumber(raw); return;
  }
  if(state.orderStep==='closingOdometer'){
    const digits=raw.replace(/\D/g,''); if(!digits){state.error='Введите целое число километров';renderInput();return;}
    const value=+digits; const order=openOrder();
    if(!order){state.error='Нет открытого заказа';renderInput();return;}
    const tripGate=typeof canCloseOrderMessage==='function'?canCloseOrderMessage(order):null;
    if(tripGate){ state.error=tripGate; renderInput(); return; }
    if(value<order.startOdometer){state.error=`Одометр на выгрузке не может быть меньше одометра на погрузке (${order.startOdometer})`;renderInput();return;}
    acceptUnloadingOdometer(order, value); return;
  }
  if(state.orderStep==='fuelPrice'){
    const price=+raw; if(!(price>0)){state.error='Введите стоимость литра, например 56.5';renderInput();return;}
    state.draft=state.draft||{};
    state.draft.fuelPrice=price;
    state.draft.orderFuelType=driverFuelTypeResolved(state.draft.orderFuelType);
    add('driver',`${price} ₽/л`); add('bot','Укажите количество литров.');
    state.orderStep='fuelAmount'; state.error=''; upsertShift(); renderInput(); return;
  }
  if(state.orderStep==='fuelAmount'){
    const liters=+raw; if(!(liters>0)){state.error='Введите количество литров, например 40';renderInput();return;}
    add('driver',`${liters} л`);
    askClosingEmptyAfter(true, state.draft.fuelPrice, liters, state.draft.orderFuelType, state.draft.orderFuelFull);
    return;
  }
  if(state.orderStep==='postCloseEmptyAfter'||state.orderStep==='postCloseWhere'){
    // Старый шаг с ручным одометром больше не нужен — спросим куда едут
    state.orderStep='postCloseWhere';
    state.error='';
    renderInput();
    return;
  }
  // Совместимость: старый шаг closingEmptyAfter → сразу закрыть
  if(state.orderStep==='closingEmptyAfter'){
    const digits=raw.replace(/\D/g,''); if(!digits){state.error='Введите целое число километров';renderInput();return;}
    const value=+digits; const end=state.draft.closeOdo;
    if(end!=null && value<end){state.error=`Одометр не может быть меньше окончания заказа (${end})`;renderInput();return;}
    state.draft.parkingAfterOdo=value;
    state.draft.parkingAt=new Date().toISOString();
    if(!state.draft.closingOrderId){
      const o=orderBeingClosed(); if(o) state.draft.closingOrderId=o.id;
    }
    add('driver',String(value));
    finalizeClose(!!state.draft.closeRefueled, state.draft.fuelPrice||null, state.draft.closeLiters||null); return;
  }
  if(state.step==='odometer'){
    const digits=raw.replace(/\D/g,''); if(!digits){state.error='Введите целое число километров';renderInput();return;}
    const value=+digits;
    const prev=typeof driverEtoOdometerMin==='function'?driverEtoOdometerMin(state.shift):(state.shift.etoOdometerSuggest??state.shift.lastOdometerPoint);
    if(prev!=null && value<+prev){ state.error=`Одометр не может быть меньше последнего известного (${prev})`; renderInput(); return; }
    const maxDelta=(typeof DRIVER_DAY_KM_MAX==='number'?DRIVER_DAY_KM_MAX:2000);
    if(prev!=null && value-+prev>maxDelta){ state.error=`Пробег за день больше ${maxDelta} км — проверьте одометр`; renderInput(); return; }
    state.shift.odometer=value; state.shift.lastOdometerPoint=value;
    // Наоборот: этим же одометром ЕТО закрываем вчерашнюю незакрытую смену
    if(DRIVER && state.shift.vehiclePlate && closePreviousDayShiftsWithOdo(DRIVER, value, state.shift.vehiclePlate)){
      bumpDataEpoch('eto-odo-closed-prev-shift');
      add('bot',`Вчерашняя смена на ${state.shift.vehiclePlate} закрыта одометром ЕТО ${value} (стоянка).`);
    }
    if(state.shift.vehiclePlate && typeof applyMorningEtoToAutoClosedShift==='function'){
      const plate=state.shift.vehiclePlate;
      const cid=state.shift.ownCompanyId||null;
      applyMorningEtoToAutoClosedShift(plate, cid, value).then(r=>{
        if(!r||!r.applied) return;
        if(r.kmWithoutShift>0){
          add('bot',`Пробег без смены: ${r.kmWithoutShift} км (утро ${r.morningOdometer}, стоянка смены ${r.parkingOdometer}). Логисту на разбор.`);
        } else {
          add('bot',`Автозакрытая смена на ${plate}: одометр стоянки ${r.parkingOdometer} (из утреннего ЕТО).`);
        }
        bumpDataEpoch('morning-eto-auto-close-odo');
        persist(); renderChat();
      }).catch(()=>{});
    }
    add('driver',String(value)); add('bot','Заправлялись перед сменой?'); state.step='fuel'; state.etoFuelSub='choose';
  } else if(state.step==='fuel'){
    if(state.etoFuelSub==='price'){
      const price=+raw; if(!(price>0)){state.error='Введите стоимость литра, например 56.5';renderInput();return;}
      state.draft=state.draft||{}; state.draft.etoFuelPrice=price;
      add('driver',`${price} ₽/л`); add('bot','Укажите количество литров.');
      state.etoFuelSub='liters'; state.error=''; upsertShift(); renderInput(); return;
    }
    if(state.etoFuelSub==='liters'){
      const liters=+raw; if(!(liters>0)){state.error='Введите количество литров, например 40';renderInput();return;}
      const price=state.draft&&state.draft.etoFuelPrice;
      if(!(price>0)){state.error='Сначала укажите цену литра';state.etoFuelSub='price';renderInput();return;}
      add('driver',`${liters} л`);
      finishEtoFuelStep(true, price, liters, state.draft&&state.draft.etoFuelType, state.draft&&state.draft.etoFuelFull); return;
    }
    state.error='Выберите «Заправлялся» или «Не заправлялся»'; renderInput(); return;
  }
  state.error=''; upsertShift(); renderInput();
}
function selectFluid(level){
  if(state.step==='gur'){ state.shift.gur=level; add('driver',`ГУР: ${level}`); add('bot','Проверьте и укажите уровень ОЖ:\n• Максимум\n• Середина\n• Минимум'); state.step='coolant'; }
  else if(state.step==='coolant'){ state.shift.coolant=level; add('driver',`ОЖ: ${level}`); add('bot','Проверьте осветительные приборы. Отметьте каждый пункт.'); state.light={}; state.step='lights'; }
  else if(state.step==='oil'){
    state.shift.oil=level;
    state.shift.engineOilLevel=level;
    state.shift.completedAt=new Date().toISOString();
    stampShiftOwner(state.shift, DRIVER, state.shift.vehiclePlate);
    state.step='done';
    state.orderStep='idle';
    add('driver',`Масло ДВС: ${level}`);
    add('bot','Спасибо за прохождение ЕТО. Счастливого пути! Если есть назначенный заказ — нажмите «Выехал» перед выездом со стоянки.');
    bumpDataEpoch('eto-complete');
    state.error=''; upsertShift(); syncOpenShiftRuntime();
    persist();
    // Сразу на сервер — иначе remote_ahead с другой вкладки может затереть ЕТО
    clearTimeout(persistTimer);
    pushServerStateQueued().then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else syncStatus='ok'; }).catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB eto push'); else { syncStatus='error'; console.warn('PB eto push', err); } });
    renderInput();
    showDriverHome();
    return;
  }
  state.error=''; upsertShift(); syncOpenShiftRuntime(); persist(); renderInput();
}
function submitLights(){
  const {lowBeam,brake,turn}=state.light; if(!lowBeam||!brake||!turn){state.error='Отметьте все пункты';renderInput();return;}
  state.shift.light={lowBeam,brake,turn};
  add('driver',`Ближний свет: ${lowBeam}\nСтоп-сигналы: ${brake}\nУказатели поворотов: ${turn}`);
  add('bot','Укажите уровень масла в ДВС:\n• Максимум\n• Середина\n• Минимум'); state.step='oil'; state.error=''; upsertShift(); renderInput();
}
/** Шаг 1: выезд со стоянки */
