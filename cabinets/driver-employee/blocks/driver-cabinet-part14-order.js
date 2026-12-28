/* АРМАДА driver-cabinet — завершение заказа, сброс чата, новая смена, оплата и профиль водителя. Фаза 7.4: деление driver-cabinet-part14.js, перенос без изменений. */
function finishOrder(unloading){
  // 28.12: самозаказ в /v убран; создавать заказы может только кабинет частного перевозчика /o/ (owner_driver).
  if(typeof isOwnerDriverCabinetMode==='function' && !isOwnerDriverCabinetMode()){
    state.draft={}; state.orderStep='idle'; state.error=''; renderInput(); return;
  }
  const d=state.draft; const seqNo=nextSequentialNumber(); const createdAt=new Date().toISOString();
  const plate=d.plate || (state.shift&&state.shift.vehiclePlate) || '';
  // Жёстко от сессии водителя / смены — не от чужой копии ФИО
  const bind=resolveDriverOrderBinding(DRIVER, plate);
  if(DRIVER_COMPANY_ID){
    const rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID);
    bind.ownCompanyId=DRIVER_COMPANY_ID;
    if(rec){
      bind.ownCompanyName=rec.companyName||bind.ownCompanyName;
      bind.spaceId=rec.spaceId||bind.spaceId;
      bind.ownerAdminId=rec.ownerAdminId||bind.ownerAdminId;
      bind.ownerAdminName=rec.ownerAdminName||bind.ownerAdminName;
    } else {
      const co=findCompanyById(DRIVER_COMPANY_ID);
      if(co){ bind.ownCompanyName=co.name; bind.spaceId=co.spaceId||bind.spaceId; }
    }
  }
  if(state.shift && state.shift.ownCompanyId){
    bind.ownCompanyId=state.shift.ownCompanyId;
    bind.ownCompanyName=state.shift.ownCompanyName||bind.ownCompanyName;
    bind.spaceId=state.shift.spaceId||bind.spaceId;
    bind.ownerAdminId=state.shift.ownerAdminId||bind.ownerAdminId;
    bind.ownerAdminName=state.shift.ownerAdminName||bind.ownerAdminName;
  }
  // Как у заявки диспетчера: сразу «Назначен», одометр — через Выехал / Прибыл
  const order={
    id:uuid(), sequentialNumber:seqNo, dayNumber:d.dayNumber, createdAt, source:'driver',
    vehiclePlate:plate, startOdometer:null, departOdometer:null, previousOdometer:null,
    loadingAddress:d.loading, unloadingAddress:unloading,
    loading:d.loading, unloading:unloading,
    routePoints:defaultRoutePoints(d.loading,unloading),
    driverName:DRIVER, customer:'', emptyKmBefore:null,
    driverPercent:driverPercent(DRIVER, bind.ownCompanyId||DRIVER_COMPANY_ID),
    ownerAdminId:bind.ownerAdminId, ownerAdminName:bind.ownerAdminName,
    spaceId:bind.spaceId, ownCompanyId:bind.ownCompanyId||DRIVER_COMPANY_ID, ownCompanyName:bind.ownCompanyName,
    executorType:'own', onExchange:false,
    transportDocMode:(d.transportDocMode==='paper_tn'||d.transportDocMode==='etrn')?d.transportDocMode:'etrn'
  };
  stampOrderDriverPhone(order);
  ensureRoutePoints(order);
  recomputeOrderTimes(order);
  add('driver',unloading); if(!state.shift.orders) state.shift.orders=[]; state.shift.orders.push(order);
  bumpDataEpoch('driver-create-order');
  upsertOrder(order);
  const route=routeText(order);
  const docLbl=typeof orderTransportDocModeLabel==='function'?orderTransportDocModeLabel(order):'ЭТрН';
  add('bot',`Заявка оформлена🔔\n\nИнформация о заявке❗\n🔵Номер заказа${orderDayLabelSuffix(order.dayNumber)||' за смену'}\n🔵Порядковый номер - ${order.sequentialNumber}\n🔵Дата - ${dateTime(createdAt)}\n🔵Водитель - ${order.driverName}\n🔵Автомобиль - ${order.vehiclePlate}\n🔵Маршрут - ${route}\n🔵Документы - ${docLbl}\n🔵Статус - Назначен`);
  if(order.transportDocMode==='paper_tn'){
    add('bot','На погрузке — бумажная ТН. Логист дополнит грузоотправителя и груз в карточке. Бланк: кнопка «Печать бланка ТН» в заявке или у логиста в «Документы».');
  }
  add('bot','Когда выезжаете со стоянки — нажмите «Выехал». По прибытии на загрузку — «Прибыл на загрузку».');
  state.draft={}; state.orderStep='idle'; state.error=''; upsertShift();
  persist();
  clearTimeout(persistTimer);
  pushServerStateQueued().then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else syncStatus='ok'; }).catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB order push'); else { syncStatus='error'; console.warn('PB order push', err); } });
  renderInput();
  renderDriverHome();
}
function resetChat(){
  syncOpenShiftRuntime();
  const existing=findOpenShift();
  if(existing){ resumeOpenShift(existing); return; }
  state.step='idle'; state.orderStep='idle'; state.shift=null; state.draft={}; state.error=''; state.light={}; state.messages=[];
  add('bot','Здравствуйте! Чтобы начать работу, откройте смену. Затем пройдём ежедневный технический осмотр (ЕТО).');
  renderInput();
}
function startNewShiftClick(){
  if(findOpenShift()){ state.error='Сначала закройте текущую смену'; renderInput(); return; }
  resetChat();
}
function effectivePay(o){ return o.earnings??metrics(o).driverPay??null; }
function payDate(o){ return o.closedAt||o.createdAt; }
function dayOnly(d){ return new Date(d).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}); }
function driverPayText(o){
  const pay=effectivePay(o);
  if(pay!=null) return `ЗП: ${fmt(pay)} ₽`;
  if(o.closedAt) return 'ЗП: ожидает расчёта администратора';
  return 'ЗП: —';
}
function driverProfilePlate(){
  const rec=findDriverRecord(DRIVER, DRIVER_COMPANY_ID);
  const assigned=rec&&typeof vehicleForDriver==='function'?vehicleForDriver(rec):null;
  if(assigned&&assigned.plate) return assigned.plate;
  const open=state.shift&&!state.shift.endedAt?state.shift:(findOpenShift()||null);
  if(open && open.vehiclePlate) return open.vehiclePlate;
  const last=(state.shifts||[])
    .filter(s=>(typeof shiftBelongsToDriver==='function'?shiftBelongsToDriver(s):false) && s.vehiclePlate)
    .sort((a,b)=>new Date(b.endedAt||b.startedAt||0)-new Date(a.endedAt||a.startedAt||0))[0];
  return (last&&last.vehiclePlate)||'—';
}
