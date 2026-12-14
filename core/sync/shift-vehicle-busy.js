/* БАГИ №183 (клиент): сервер отказал — машина уже в открытой смене другого водителя (409 vehicle_in_open_shift).
   Показать текст один раз, новую (ещё не сохранённую на сервере) смену снять — водитель выбирает другую машину;
   повторы отправки не крутить. Вызывается из sync-entity.js (отправка смены водителя). */
function driverShiftVehicleBusy(shift, data){
  const msg=String((data&&data.message)||'Машина уже в открытой смене другого водителя — выберите другую машину.');
  const isNew=!shift||shift._entityRev==null;
  if(isNew&&state.shift&&shift&&state.shift.id===shift.id){
    state.shift=null;
    if(typeof persistLocalOnly==='function') persistLocalOnly();
  }
  if(typeof abortQueuedStatePush==='function') abortQueuedStatePush();
  const key=String(shift&&shift.id||'')+'|'+msg;
  if(driverShiftVehicleBusy._shown!==key){
    driverShiftVehicleBusy._shown=key;
    setTimeout(()=>{
      alert(msg);
      if(typeof renderDriverHome==='function') renderDriverHome();
    }, 0);
  }
  return { ok:false, err:'vehicle_in_open_shift', message:msg, rejected:true };
}
