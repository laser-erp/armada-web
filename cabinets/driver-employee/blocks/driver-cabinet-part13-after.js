/* АРМАДА driver-cabinet — вопрос «куда дальше» после закрытия, выбор дня, текст, режим транспортного документа. Фаза 7.4: деление driver-cabinet-part13.js, перенос без изменений. */
function finishPostCloseWhere(where){
  if(where==='here'||where==='parking'){
    const closeBlock=typeof driverShiftClosePendingOrdersMessage==='function'?driverShiftClosePendingOrdersMessage():'';
    if(closeBlock){
      state.error=closeBlock;
      if(typeof renderInput==='function') renderInput();
      return;
    }
  }
  const order=orderById(state.draft&&state.draft.postCloseOrderId);
  const end=(order&&order.endOdometer!=null)?order.endOdometer:(state.draft&&state.draft.closeOdo);
  if(state.shift && end!=null) state.shift.lastOdometerPoint=end;
  if(order){
    if(where==='here'){
      order.emptyKmAfter=0;
      order.linkEmptyAfterToNext=false;
      order.emptyAfterLinkedFromNext=false;
      order.parkingAt=new Date().toISOString();
      recomputeOrderTimes(order);
      applyClientTariff(order);
      bumpDataEpoch('post-close-here');
      upsertOrder(order);
      add('driver','Уже на стоянке');
      add('bot',`Заказ №${order.sequentialNumber}: после выгрузки 0 км. Закрываем смену.`);
    } else if(where==='parking'){
      // Пробег до стоянки посчитается при закрытии смены по одометру стоянки
      if(order.emptyKmAfter==null) order.emptyKmAfter=0;
      order.linkEmptyAfterToNext=false;
      order.emptyAfterLinkedFromNext=false;
      upsertOrder(order);
      add('driver','На стоянку');
    } else {
      // следующий заказ: «до стоянки» проставится = «нулевой до» нового
      order.emptyKmAfter=0;
      order.linkEmptyAfterToNext=true;
      order.emptyAfterLinkedFromNext=false;
      upsertOrder(order);
      if(state.shift) state.shift.pendingEmptyAfterOrderId=order.id;
      add('driver','На следующий заказ');
      add('bot',`Ок. Точка отсчёта — одометр ${end}.\nКогда укажете одометр на загрузке следующего заказа, «нулевой до» него и «до стоянки» у заказа №${order.sequentialNumber} станут одинаковыми.`);
    }
  } else {
    add('driver', where==='here'?'Уже на стоянке':where==='parking'?'На стоянку':'На следующий заказ');
  }
  // На стоянку / уже там — напоминание + сразу закрытие смены
  if(where==='here'||where==='parking'){
    const refuelAsked=!!(state.draft && state.draft.closeRefuelAsked);
    markCloseShiftReminder();
    state.step='done';
    state.error='';
    if(where==='here' && end!=null && state.shift && !state.shift.endedAt && !inProgressOrder()){
      if(!refuelAsked){
        state.draft={closeShiftSuggestOdo:+end, closeShiftDirectOdo:+end};
        beginCloseShiftFuelStep();
        closeShiftPushServerState();
        return;
      }
      state.orderStep='idle';
      state.draft={};
      upsertShift(); persist();
      clearTimeout(persistTimer);
      pushServerStateQueued().then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else syncStatus='ok'; }).catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB post-where push'); else { syncStatus='error'; console.warn('PB post-where push', err); } });
      acceptCloseShiftParking(+end);
      return;
    }
    state.draft={closeShiftSuggestOdo:end!=null?+end:null};
    if(!refuelAsked){
      beginCloseShiftFuelStep();
      closeShiftPushServerState();
      return;
    }
    state.orderStep='closeShiftParking';
    add('bot', end!=null
      ? `Укажите одометр на стоянке — смена закроется. Пробег после выгрузки посчитается от ${end}.`
      : 'Укажите одометр на стоянке — смена закроется.');
    upsertShift(); persist();
    clearTimeout(persistTimer);
    pushServerStateQueued().then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else syncStatus='ok'; }).catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB post-where push'); else { syncStatus='error'; console.warn('PB post-where push', err); } });
    renderInput();
    return;
  }
  // Следующий заказ — напоминание про смену не нужно
  clearCloseShiftReminder();
  state.orderStep='idle'; state.draft={}; state.error='';
  upsertShift(); persist();
  clearTimeout(persistTimer);
  pushServerStateQueued().then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else syncStatus='ok'; }).catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB post-where push'); else { syncStatus='error'; console.warn('PB post-where push', err); } });
  renderInput();
}
function selectDayNumber(n){ state.draft.dayNumber=n; add('bot',n<2?'Рейс 1 за день':'Рейс '+n+' за день'); add('bot','Укажите адрес загрузки в виде: Город, адрес, номер дома, строение.'); state.orderStep='loading'; state.error=''; upsertShift(); renderInput(); }
function submitText(){
  const text=($('text')?.value||'').trim(); if(!text){state.error='Введите адрес';renderInput();return;}
  if(state.orderStep==='loading'){ state.draft.loading=text; add('driver',text); add('bot','Укажите адрес выгрузки в виде: Город, адрес, номер дома, строение.'); state.orderStep='unloading'; state.error=''; upsertShift(); renderInput(); return; }
  if(state.orderStep==='unloading'){
    state.draft.unloading=text;
    add('driver',text);
    add('bot','Как оформляем документы на перевозку?\n· ТН на бумаге — бланк для печати (если у клиента нет своей).\n· ЭТрН: T1 — грузоотправитель (КЭП); T2 — вы на погрузке; T3 — грузополучатель; T4 — вы на выгрузке.');
    state.orderStep='transportDocMode';
    state.error='';
    upsertShift();
    renderInput();
    return;
  }
}
function selectDriverTransportDocMode(mode){
  if(mode!=='paper_tn'&&mode!=='etrn') return;
  const unloading=state.draft&&state.draft.unloading;
  if(!unloading){ state.error='Сначала укажите адрес выгрузки'; renderInput(); return; }
  state.draft.transportDocMode=mode;
  const label=mode==='paper_tn'?'ТН на бумаге':'ЭТрН';
  add('driver',label);
  finishOrder(unloading);
}
