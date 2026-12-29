/* АРМАДА driver-cabinet — закрытие смены: startCloseShift, одометр стоянки, acceptCloseShiftParking, answerYesNo. Фаза 7.4: деление driver-cabinet-part12.js, перенос без изменений. */
function startCloseShift(){
  const shift=syncOpenShiftRuntime();
  if(!shift || (!isEtoDone(shift) && !isEtoDone(state.shift||{}))){
    state.error='Сначала завершите ЕТО';renderInput();return;
  }
  if(typeof shiftPostTripBlockMessage==='function'){
    const postGate=shiftPostTripBlockMessage(shift);
    if(postGate){ state.error=postGate; renderInput(); return; }
  }
  if(typeof driverOrdersBlockCloseShift==='function'&&driverOrdersBlockCloseShift()){
    const en=enRouteOrder();
    const open=inProgressOrder();
    const pend=typeof driverCloseBlockingPending==='function'?driverCloseBlockingPending():[];
    if(en){
      state.error=`Сначала «Прибыл на загрузку» по №${en.sequentialNumber}. Смену закроете после выгрузки и стоянки.`;
    } else if(open){
      const left=typeof orderLeftLoading==='function'&&orderLeftLoading(open);
      if(!left){
        state.error=`Сначала «Выехал с погрузки» по №${open.sequentialNumber}, затем выгрузка. Смену — после стоянки.`;
      } else {
        state.error=`Сначала «Прибыл на выгрузку» по №${open.sequentialNumber}. Смену — после стоянки.`;
      }
    } else if(pend.length){
      state.error=`Сначала завершите заказ №${pend[0].sequentialNumber} (выезд → погрузка → выгрузка).`;
    } else {
      state.error='Сначала завершите текущий заказ.';
    }
    renderInput(); return;
  }
  state.step='done';
  add('driver','Закрыть смену');
  beginCloseShiftFuelStep();
}
/** Минимум одометра стоянки: не ниже одометра на выгрузке последнего закрытого заказа смены. */
function unloadOdometerFloorForParking(){
  const d=state.draft||{};
  if(d.closeShiftSuggestOdo!=null) return +d.closeShiftSuggestOdo;
  const shift=state.shift;
  if(!shift) return null;
  const closed=(shift.orders||[]).filter(o=>o.closedAt && o.endOdometer!=null)
    .sort((a,b)=>new Date(a.closedAt)-new Date(b.closedAt));
  const last=closed[closed.length-1];
  return last?+last.endOdometer:null;
}
/** Евгений 26.10: пробег за смену 0 — только если водитель не выезжал со стоянки. Был рейс → одометр стоянки больше утреннего ЕТО. */
function parkingOdometerZeroShiftError(shift, value){
  if(!shift||shift.odometer==null||value==null) return '';
  // Выезжал: был одометр после утреннего ЕТО (выезд/погрузка — даже если заказ потом сняли) или заказ в смене
  const left=(shift.lastOdometerPoint!=null&&+shift.lastOdometerPoint>+shift.odometer)
    ||(shift.orders||[]).some(o=>o&&(o.startOdometer!=null||o.closedAt))
    ||(typeof inProgressOrder==='function'&&!!inProgressOrder());
  if(!left||+value>+shift.odometer) return '';
  return `Вы выезжали со стоянки — одометр на стоянке должен быть больше утреннего (${shift.odometer})`;
}
async function acceptCloseShiftParking(rawOrValue){
  if(typeof driverShiftClosePendingOrdersMessage==='function'){
    const closeBlock=driverShiftClosePendingOrdersMessage();
    if(closeBlock){
      state.error=closeBlock; state.orderStep='idle'; state.draft={};
      if(typeof upsertShift==='function') upsertShift();
      if(typeof renderInput==='function') renderInput();
      return;
    }
  }
  const raw=rawOrValue!=null?String(rawOrValue):'';
  const endOdo=unloadOdometerFloorForParking();
  const prev=state.shift.lastOdometerPoint??state.shift.odometer;
  const flow=typeof driverOdometerSubmitFlow==='function'
    ? await driverOdometerSubmitFlow(raw, { prev, floor: endOdo, companyId: state.shift&&state.shift.ownCompanyId })
    : parseDriverOdometerRaw(raw);
  if(!flow.ok){
    if(!flow.cancelled) state.error=flow.error||'Введите показания одометра';
    renderInput();
    return;
  }
  const value=flow.value;
  const zeroErr=parkingOdometerZeroShiftError(state.shift, value);
  if(zeroErr){ state.error=zeroErr; renderInput(); return; }
  add('driver',String(value));
  const open=inProgressOrder();
  let botAfterClose='';
  if(open){
    markStaysLoadedOvernight(open);
    if(!state.shift.orders) state.shift.orders=[];
    if(!state.shift.orders.some(o=>o.id===open.id)) state.shift.orders.push(open);
    upsertOrder(open);
    botAfterClose=`Смена закрыта. Заказ №${open.sequentialNumber} перенесён — машина загружена (ночей: ${open.overnightNights}).\nЗавтра после ЕТО закройте заказ после выгрузки. Админ укажет ставку хранения клиенту.`;
  } else {
    const closed=(state.shift.orders||[]).filter(o=>o.closedAt && o.endOdometer!=null)
      .sort((a,b)=>new Date(a.closedAt)-new Date(b.closedAt));
    const last=closed[closed.length-1];
    if(last){
      last.emptyKmAfter=Math.max(0, value-last.endOdometer);
      last.linkEmptyAfterToNext=false;
      last.emptyAfterLinkedFromNext=false;
      upsertOrder(last);
    }
    botAfterClose='Смена закрыта. Хорошего отдыха!';
  }
  // Заправка после последнего заказа (шаг закрытия смены): в последний закрытый заказ, без заказов — в смену
  applyCloseShiftFuelRecord(value);
  // Гонка S5 12:57: пока летит сохранение, входящая синхронизация подменяет state.shift копией без endedAt — отправляем именно эту смену
  const closing=state.shift;
  state.shift.parkingOdometer=value;
  state.shift.lastOdometerPoint=value;
  if(typeof finalizeWaybillOnShiftClose==='function') finalizeWaybillOnShiftClose(state.shift);
  if(typeof recordFleetCrewShiftClosed==='function') recordFleetCrewShiftClosed(state.shift);
  state.shift.endedAt=new Date().toISOString();
  clearCloseShiftReminder();
  syncVehicleOdometerFromShift(state.shift);
  bumpDataEpoch('shift-end-odo');
  upsertShift();
  const push=await driverFlushPersistAndPushServer('PB shift-close push', { shift:closing });
  // сервер ответил ok, но без закрытия (endedAt) — не считаем закрытой
  if(push&&push.ok&&push.serverEndedAt===null){
    push.ok=false; push.message='Сервер не принял закрытие смены. Смена остаётся открытой — повторите.';
  }
  if(!push||!push.ok){
    closing.endedAt=null; if(state.shift&&state.shift.id===closing.id) state.shift.endedAt=null;
    state.error=(push&&push.message)||'Не удалось сохранить закрытие смены. Смена остаётся открытой.';
    upsertShift();
    renderInput();
    return;
  }
  if(botAfterClose) add('bot', botAfterClose);
  resetChat();
  armExitGuard();
}
function answerYesNo(yes){
  if(state.orderStep==='closeShiftFuelAsk'){ answerCloseShiftRefuel(yes); return; }
  if(state.orderStep==='closeShiftFuelFull'){ answerCloseShiftFuelFull(yes); return; }
  if(state.orderStep==='closeShiftStaysLoaded'){
    add('driver', yes?'Да':'Нет');
    if(!yes){
      add('bot','Сначала закройте заказ — либо подтвердите, что машина осталась загружена до завтра.');
      state.orderStep='idle'; state.error='Сначала закройте текущий заказ';
      upsertShift(); renderInput(); return;
    }
    add('bot','Укажите показания одометра по возвращении на стоянку. Заказ останется открытым до выгрузки.');
    state.orderStep='closeShiftParking'; state.error=''; upsertShift(); renderInput();
    return;
  }
  answerRefuel(yes);
}
