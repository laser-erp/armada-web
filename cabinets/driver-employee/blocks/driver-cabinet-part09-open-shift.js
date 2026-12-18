/* АРМАДА driver-cabinet — открытие смены и выбор машины: openShift, selectVehicle. Фаза 7.4: деление driver-cabinet-part09.js, перенос без изменений. */
function openShift(){
  try{
    if(!DRIVER){
      state.error='Сначала войдите по телефону и PIN';
      openDriverLogin(!!peekAdminSessionName());
      return;
    }
    // Демо-машины — только без сервера; с сервером список = машины организации водителя
    if((!state.vehicles||!state.vehicles.length)&&!(typeof API_BASE==='string'&&API_BASE)){
      state.vehicles=DEFAULT_VEHICLES.map(v=>({...v}));
    }
    // Вчера не закрыта на известной машине → одометр закроет вчера и откроет сегодня на той же машине
    const prevDay=findPreviousDayOpenShift(DRIVER);
    if(prevDay && prevDay.vehiclePlate){
      beginClosePrevAndOpenNew(prevDay);
      return;
    }
    // Если стоянка уже была проставлена, но смена «висела» — дожмём
    if(sealPreviousDayOpenShiftsForDriver(DRIVER, {allowGuessOdo:false})){
      bumpDataEpoch('seal-prev-day-before-open');
      if(state.shift && state.shift.endedAt) state.shift=null;
      persist();
    }
    const existing=findOpenShift();
    if(existing){ resumeOpenShift(existing); return; }
    // Медосмотр первым (Евгений 26.10) — только при подключённом модуле «medical» (Евгений 28.10); иначе прежний порядок
    state.shift={id:uuid(),startedAt:new Date().toISOString(),vehiclePlate:null,odometer:null,lastOdometerPoint:null,orders:[],messages:[],endedAt:null,parkingOdometer:null,completedAt:null,driverName:DRIVER};
    stampShiftOwner(state.shift, DRIVER, null);
    // ПЛ на открытии смены — до медосмотра/техконтроля (как в боте)
    if(typeof ensureWaybillForShift==='function') ensureWaybillForShift(state.shift);
    const medFirst=typeof driverMedFirstEnabled==='function'&&driverMedFirstEnabled(state.shift);
    if(medFirst) state.shift.medStatus='pending';
    add('driver','Открыть смену');
    const carry=inProgressOrder();
    const carryHint=carry&&carry.staysLoadedOvernight
      ? `
Есть перенесённый заказ №${carry.sequentialNumber} (машина загружена с прошлого дня) — после ЕТО закройте его по выгрузке.`
      : '';
    const firmHint=state.shift.ownCompanyName?` Фирма: ${state.shift.ownCompanyName}.`:'';
    if(medFirst){
      add('bot',`Смена открыта в ${timeNow()} (${DRIVER}).${firmHint} Пройдите предрейсовый медосмотр — после допуска выберите автомобиль.${carryHint}`);
      state.step='awaitMedical';
    } else {
      add('bot',`Смена открыта в ${timeNow()} (${DRIVER}).${firmHint} Выберите автомобиль, на котором вы сегодня работаете.${carryHint}`);
      state.step='chooseVehicle';
    }
    state.orderStep='idle'; state.error='';
    bumpDataEpoch('open-shift');
    upsertShift(); renderInput();
    // смена «ждёт медосмотр» — сразу на сервер (её видит медик); без модуля — как раньше, после выбора машины
    if(medFirst&&typeof persistDriverShiftImmediate==='function') persistDriverShiftImmediate().catch(()=>{});
    maybeAutoOpenEtoTab();
    armExitGuard();
  }catch(err){
    console.error('openShift', err);
    state.error='Не удалось открыть смену. Обновите страницу и попробуйте снова.';
    renderInput();
  }
}
function selectVehicle(plate){
  if(state.orderStep==='chooseVehicle'){
    state.draft.plate=plate; add('driver',plate);
    add('bot',`Вы выбрали автомобиль с гос.номером ${plate}.\nУкажите номер заказа за день.`);
    state.orderStep='dayNumber'; state.error=''; upsertShift(); renderInput(); return;
  }
  // Медосмотр первым: машину — только после допуска медика (№135: выбирали машину в смене «ждёт медосмотр»)
  // блок — только если «ждёт медосмотр» и в state.shift, и в свежей копии из state.shifts (A2 04:38: устаревшая state.shift без отметки медика блокировала машину по кругу)
  const medFresh=typeof driverMedFirstFreshShift==='function'?driverMedFirstFreshShift():state.shift;
  if(state.shift&&typeof shiftMedFirstPending==='function'&&shiftMedFirstPending(state.shift)&&shiftMedFirstPending(medFresh||state.shift)){
    state.step='awaitMedical'; state.error='Сначала медосмотр: машину можно выбрать после допуска медика.'; renderInput(); return;
  }
  state.shift.vehiclePlate=plate;
  if(typeof ensureWaybillForShift==='function') ensureWaybillForShift(state.shift);
  if(state.orderStep!=='chooseVehicle'&&typeof recordFleetCrewFromShift==='function'){
    recordFleetCrewFromShift(state.shift, 'Выбор ТС в смене');
  }
  stampShiftOwner(state.shift, DRIVER, plate);
  add('driver',plate);
  const sameDayPrior=typeof findClosedShiftTodaySamePlate==='function'?findClosedShiftTodaySamePlate(plate):null;
  if(sameDayPrior&&typeof copyEtoFieldsToShift==='function'){
    copyEtoFieldsToShift(state.shift, sameDayPrior);
    state.shift.lockEto=true;
    state.light=state.shift.light||{};
    add('bot',`Авто ${plate}. ЕТО на сегодня уже было в прошлой смене — повторять не нужно. Можно работать с заказами.`);
    state.step='done'; state.orderStep='idle'; state.error='';
    bumpDataEpoch('same-day-eto-inherit');
    upsertShift(); renderInput();
    maybeAutoOpenEtoTab();
    return;
  }
  // Одометр уже проставлен при «закрыть вчера → открыть сегодня»
  if(state.shift.odometer!=null){
    add('bot',`Авто ${plate}. Одометр ЕТО уже ${state.shift.odometer}.\nЗаправлялись перед сменой?`);
    state.step='fuel'; state.etoFuelSub='choose'; state.error=''; upsertShift(); renderInput(); return;
  }
  const prevOdo=previousShiftOdometerForPlate(plate, state.shift.ownCompanyId, state.shift.driverId||(typeof driverSessionDriverId==='function'?driverSessionDriverId():''));
  const floor=prevOdo??fallbackOdometerForPlate(plate, state.shift.ownCompanyId);
  if(floor!=null) state.shift.lastOdometerPoint=floor;
  if(prevOdo!=null){
    state.shift.etoOdometerSuggest=prevOdo;
    add('bot',`Вы выбрали автомобиль с госномером ${plate}.\nВаш одометр на этой машине (стоянка прошлой смены): ${prevOdo}.\nЕсли не ездили — «Как вчера», иначе введите новый.`);
  } else if(floor!=null){
    state.shift.etoOdometerSuggest=floor;
    add('bot',`Вы выбрали автомобиль с госномером ${plate}.\nПоследний известный одометр по машине: не меньше ${floor}.\nВведите показания до выезда со стоянки.`);
  } else {
    state.shift.etoOdometerSuggest=null;
    add('bot',`Вы выбрали автомобиль с госномером ${plate}.\nНапишите показания одометра до выезда со стоянки.`);
  }
  // Если вчерашняя смена этого водителя на этой же машине ещё открыта — закроем её одометром ЕТО
  state.step='odometer'; state.error=''; upsertShift(); renderInput();
}
