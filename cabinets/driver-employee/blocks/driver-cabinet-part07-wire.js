/* АРМАДА driver-cabinet — блок 07 (часть 2): wireInput, restartEtoInspection. Фаза 7.4: деление driver-cabinet-part07.js, перенос без изменений. */
function wireInput(){
  $('open-shift')&&($('open-shift').onclick=openShift);
  $('goto-eto-idle')&&($('goto-eto-idle').onclick=showEto);
  document.querySelectorAll('.plate').forEach(b=>b.onclick=()=>selectVehicle(b.dataset.plate));
  $('num-ok')&&($('num-ok').onclick=submitNumber);
  $('eto-odo-keep')&&($('eto-odo-keep').onclick=()=>{
    const sug=state.orderStep==='closePrevShiftParking'
      ? (state.draft&&state.draft.prevMinOdo)
      : (state.shift&&state.shift.etoOdometerSuggest);
    if(sug==null) return;
    const inp=$('num'); if(inp) inp.value=String(sug);
    submitNumber();
  });
  document.querySelectorAll('.fluid').forEach(b=>b.onclick=()=>selectFluid(b.dataset.level));
  $('eto-restart')&&($('eto-restart').onclick=restartEtoInspection);
  document.querySelectorAll('.yesno button[data-key]').forEach(b=>b.onclick=()=>{state.light[b.dataset.key]=b.dataset.val;state.error='';renderInput();});
  document.querySelectorAll('[data-tdoc]').forEach(b=>b.onclick=()=>selectDriverTransportDocMode(b.dataset.tdoc));
  $('lights-ok')&&($('lights-ok').onclick=submitLights);
  $('create-order')&&($('create-order').onclick=startCreateOrder);
  document.querySelectorAll('.arrive-unload').forEach(b=>b.onclick=()=>startArriveUnloading(b.dataset.id));
  document.querySelectorAll('.leave-loading').forEach(b=>b.onclick=()=>startLeaveLoading(b.dataset.id));
  document.querySelectorAll('.resume-close').forEach(b=>b.onclick=()=>resumeCloseAfterUnloading(b.dataset.id));
  $('close-shift')&&($('close-shift').onclick=startCloseShift);
  document.querySelectorAll('.depart-assigned').forEach(b=>b.onclick=()=>beginDepart(b.dataset.id));
  document.querySelectorAll('.arrive-assigned').forEach(b=>b.onclick=()=>beginArrive(b.dataset.id));
  $('depart-eto-confirm')&&($('depart-eto-confirm').onclick=()=>{
    const shift=state.shift||findOpenShift();
    const eto=shift&&departOdometerSameAsEto(shift);
    if(eto==null){ state.draft=Object.assign({}, state.draft||{}, {manualDepartOdo:true}); renderInput(); return; }
    acceptDepart(eto);
  });
  $('depart-manual-odo')&&($('depart-manual-odo').onclick=()=>{
    state.draft=Object.assign({}, state.draft||{}, {manualDepartOdo:true});
    renderInput();
    focusDriverOdoInput();
  });
  $('new-shift')&&($('new-shift').onclick=startNewShiftClick);
  document.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>selectDayNumber(+b.dataset.day));
  $('text-ok')&&($('text-ok').onclick=submitText);
  $('refuel-yes')&&($('refuel-yes').onclick=()=>answerYesNo(true));
  $('refuel-no')&&($('refuel-no').onclick=()=>answerYesNo(false));
  wireDriverFuelTypeControls('#input-bar','order');
  $('closing-sign-t4')&&($('closing-sign-t4').onclick=()=>acceptClosingSignT4());
  $('closing-etrn-operator')&&($('closing-etrn-operator').onclick=()=>{
    const o=orderBeingClosed();
    if(o&&typeof openDriverEtrnSign==='function') openDriverEtrnSign(o.id);
  });
  $('post-next-order')&&($('post-next-order').onclick=()=>finishPostCloseWhere('next'));
  $('post-to-parking')&&($('post-to-parking').onclick=()=>finishPostCloseWhere('parking'));
  $('post-already-parked')&&($('post-already-parked').onclick=()=>finishPostCloseWhere('here'));
  wireDriverChatInputs();
}

/** Сбросить незавершённый ЕТО в текущей смене и пройти заново. */
async function restartEtoInspection(){
  const shift=state.shift||findOpenShift();
  if(!shift || shift.endedAt) return;
  let ok=true;
  ok=await armadaConfirm(isEtoDone(shift) && shift.completedAt
    ? {title:'Повторить ЕТО?', message:'ЕТО на сегодня уже пройден. Пройти осмотр заново?', okLabel:'Повторить', cancelLabel:'Отмена'}
    : {title:'Сбросить ЕТО?', message:'Текущие ответы осмотра будут сброшены.', okLabel:'Сбросить', cancelLabel:'Отмена'});
  if(!ok) return;
  shift.completedAt=null;
  shift.odometer=null;
  shift.fuelLiters=null;
  shift.fuelRemainingLiters=null;
  shift.fuelPricePerLiter=null;
  shift.fuelType=null;
  shift.refuelFull=null;
  shift.etoRefueled=null;
  shift.gur=null; shift.powerSteeringLevel=null;
  shift.coolant=null; shift.coolantLevel=null;
  shift.oil=null; shift.engineOilLevel=null;
  shift.light={};
  state.light={};
  state.shift=shift;
  state.step=shift.vehiclePlate?'odometer':(typeof driverNoVehicleStep==='function'?driverNoVehicleStep(shift):'chooseVehicle');
  state.orderStep='idle'; state.draft={}; state.etoFuelSub=null; state.error='';
  if(shift.vehiclePlate){
    const prevOdo=previousShiftOdometerForPlate(shift.vehiclePlate, shift.ownCompanyId, shift.driverId||(typeof driverSessionDriverId==='function'?driverSessionDriverId():''));
    const floor=prevOdo??fallbackOdometerForPlate(shift.vehiclePlate, shift.ownCompanyId);
    if(floor!=null && shift.lastOdometerPoint==null) shift.lastOdometerPoint=floor;
    if(prevOdo!=null){
      shift.etoOdometerSuggest=prevOdo;
      add('bot',`ЕТО сброшен. Авто ${shift.vehiclePlate}. Ваш одометр на этой машине: ${prevOdo} — «Как вчера» или новый.`);
    } else {
      shift.etoOdometerSuggest=null;
      add('bot',`ЕТО сброшен. Авто ${shift.vehiclePlate}. Напишите показания одометра до выезда со стоянки.`);
    }
  } else {
    add('bot','ЕТО сброшен. Выберите автомобиль.');
  }
  bumpDataEpoch('eto-restart');
  upsertShift(); persist(); renderInput();
  maybeAutoOpenEtoTab();
}
/** Восстановить orderStep/draft из смены или хвоста чата (создание заказа / в пути). */
