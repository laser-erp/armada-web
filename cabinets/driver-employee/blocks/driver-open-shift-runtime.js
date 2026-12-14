/* АРМАДА driver-cabinet — состояние открытой смены водителя после загрузки/синхронизации (фаза 7.3, 02.11).
 * Перенесено без изменений из app.js: нужна только кабинету водителя (и частника). */
function syncOpenShiftRuntime(){
  if(typeof pruneDriverGhostOpenShifts==='function'&&pruneDriverGhostOpenShifts()){
    bumpDataEpoch('prune-driver-ghost-shifts');
    persist();
  }
  // Без стоянки вчерашнюю не закрываем сами — ждём одометр с утреннего ЕТО
  if(DRIVER && sealPreviousDayOpenShiftsForDriver(DRIVER, {allowGuessOdo:false})){
    bumpDataEpoch('seal-prev-day-shift');
    if(state.shift && state.shift.endedAt) state.shift=null;
    persist();
  }
  // Если уже идём по «закрыть вчера → открыть сегодня» — не переключаем смену
  if(state.orderStep==='closePrevShiftParking') return state.shift||null;
  let shift=findOpenShift();
  if(!shift && state.shift && !state.shift.endedAt
    && (!DRIVER || (typeof shiftBelongsToDriver==='function' && shiftBelongsToDriver(state.shift)))){
    shift=state.shift;
  }
  if(!shift) return null;
  // Вчерашняя на той же машине без активного заказа → закрыть утренним одометром
  if(DRIVER && shift && !shift.endedAt && shift.vehiclePlate){
    const today=localDayKey(new Date());
    const day=localDayKey(shift.startedAt);
    if(day && day<today && !shiftHasBlockingOpenOrder(shift)){
      beginClosePrevAndOpenNew(shift);
      return null;
    }
  }
  if(state.shift && state.shift.id===shift.id){
    const live=state.shift;
    ['completedAt','oil','engineOilLevel','gur','coolant','vehiclePlate','light','powerSteeringLevel','coolantLevel'].forEach(k=>{
      if(live[k]!=null && shift[k]==null) shift[k]=live[k];
    });
    if(live.odometer!=null && shift.odometer==null) shift.odometer=live.odometer;
    if(live.fuelLiters!=null && shift.fuelLiters==null) shift.fuelLiters=live.fuelLiters;
    if(live.lastOdometerPoint!=null) shift.lastOdometerPoint=live.lastOdometerPoint;
    state.shift=live;
  } else if(state.shift && !state.shift.endedAt && isEtoDone(state.shift) && !isEtoDone(shift)){
    // Не затираем живую смену с пройденным ЕТО «пустой» из списка
    shift=state.shift;
  } else {
    state.shift=shift;
  }
  invalidateStaleEto(state.shift);
  // Медосмотр первым: после входа/F5 смена «ждёт медосмотр» без машины — сразу её экран, не «Главная» с ЕТО (№135)
  if(!state.shift.vehiclePlate && typeof shiftMedFirstPending==='function' && shiftMedFirstPending(state.shift)
    && (!state.step || state.step==='idle' || state.step==='chooseVehicle' || state.step==='done')){
    state.step='awaitMedical';
  }
  if(isEtoDone(state.shift)){
    state.step='done';
    if(!state.shift.completedAt) state.shift.completedAt=new Date().toISOString();
  } else if(state.step==='done'){
    state.step=state.shift.vehiclePlate?'odometer':(typeof driverNoVehicleStep==='function'?driverNoVehicleStep(state.shift):'chooseVehicle');
  }
  healDuplicateOpenShifts(state.shift);
  armExitGuard();
  return state.shift;
}
