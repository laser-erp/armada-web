/* АРМАДА owner-driver-cabinet — создание и завершение заказа частником. Фаза 7.4: деление owner-driver-cabinet-part07.js, перенос без изменений. */
function ownerDriverSubmitCreateOrder(){
  ownerDriverSetFormError('');
  if(typeof canDepartMessage==='function'){
    const gate=canDepartMessage();
    if(gate){ ownerDriverSetFormError(gate); return; }
  }
  if(typeof syncOpenShiftRuntime==='function') syncOpenShiftRuntime();
  const shift=state.shift||(typeof findOpenShift==='function'?findOpenShift():null);
  if(!shift||typeof isEtoDone!=='function'||!isEtoDone(shift)){
    ownerDriverSetFormError('Сначала откройте смену и завершите ЕТО');
    return;
  }
  const sid=ownerDriverSpaceId();
  if(!sid){ ownerDriverSetFormError('Не определён кабинет фирмы'); return; }

  const loading=String(($('od-loading')||{}).value||'').trim();
  const unloading=String(($('od-unloading')||{}).value||'').trim();
  const priceRaw=String(($('od-price')||{}).value||'').replace(',','.').trim();
  const price=+priceRaw;
  const pickId=String(($('od-customer-select')||{}).value||'').trim();
  const newName=String(($('od-customer-new')||{}).value||'').trim();

  if(!loading||!unloading){ ownerDriverSetFormError('Укажите адреса загрузки и выгрузки'); return; }
  if(!(price>0)){ ownerDriverSetFormError('Укажите цену больше нуля'); return; }

  let customer='';
  let customerId=null;
  if(pickId){
    const co=typeof findCompanyById==='function'?findCompanyById(pickId):null;
    if(!co||co.spaceId!==sid){ ownerDriverSetFormError('Заказчик не из вашей фирмы'); return; }
    customer=co.name||'';
    customerId=co.id;
  } else if(newName){
    customer=newName;
    if(typeof upsertCompany==='function'){
      const co=upsertCompany({name:newName, roles:['customer'], spaceId:sid});
      if(co){
        customerId=co.id;
        customer=co.name||newName;
        ownerDriverPersistDirectoryLocalOnly();
      }
    }
  } else {
    ownerDriverSetFormError('Выберите заказчика или введите нового');
    return;
  }

  state.draft={
    dayNumber:1,
    plate:shift.vehiclePlate||'',
    loading,
    unloading,
    transportDocMode:'paper_tn'
  };
  const ok=ownerDriverFinishOrder(unloading, {customer, customerId, rateCash:price});
  if(!ok) return;
  ownerDriverShowView('trips');
}

/** Как finishOrder в driver.js + заказчик и цена (существующие поля заказа). */
function ownerDriverFinishOrder(unloading, extra){
  extra=extra||{};
  const d=state.draft;
  if(!d||!DRIVER){ ownerDriverSetFormError('Нет сессии водителя'); return false; }
  const seqNo=typeof nextSequentialNumber==='function'?nextSequentialNumber():1;
  const createdAt=new Date().toISOString();
  const plate=d.plate||(state.shift&&state.shift.vehiclePlate)||'';
  const bind=typeof resolveDriverOrderBinding==='function'?resolveDriverOrderBinding(DRIVER, plate):{};
  const trustedCid=typeof ownerDriverTrustedCompanyId==='function'?ownerDriverTrustedCompanyId():null;
  const bindCompanyId=trustedCid||(typeof DRIVER_COMPANY_ID!=='undefined'?DRIVER_COMPANY_ID:null);
  if(bindCompanyId){
    const rec=typeof findDriverRecord==='function'?findDriverRecord(DRIVER, bindCompanyId):null;
    bind.ownCompanyId=bindCompanyId;
    if(rec){
      bind.ownCompanyName=rec.companyName||bind.ownCompanyName;
      bind.spaceId=rec.spaceId||bind.spaceId;
      bind.ownerAdminId=rec.ownerAdminId||bind.ownerAdminId;
      bind.ownerAdminName=rec.ownerAdminName||bind.ownerAdminName;
    } else {
      const co=typeof findCompanyById==='function'?findCompanyById(bindCompanyId):null;
      if(co){ bind.ownCompanyName=co.name; bind.spaceId=co.spaceId||bind.spaceId; }
    }
  }
  if(state.shift&&state.shift.ownCompanyId){
    bind.ownCompanyId=state.shift.ownCompanyId;
    bind.ownCompanyName=state.shift.ownCompanyName||bind.ownCompanyName;
    bind.spaceId=state.shift.spaceId||bind.spaceId;
    bind.ownerAdminId=state.shift.ownerAdminId||bind.ownerAdminId;
    bind.ownerAdminName=state.shift.ownerAdminName||bind.ownerAdminName;
  }
  const order={
    id:typeof uuid==='function'?uuid():String(Date.now()),
    sequentialNumber:seqNo,
    dayNumber:d.dayNumber,
    createdAt,
    source:'driver',
    vehiclePlate:plate,
    startOdometer:null,
    departOdometer:null,
    previousOdometer:null,
    loadingAddress:d.loading,
    unloadingAddress:unloading,
    loading:d.loading,
    unloading:unloading,
    routePoints:typeof defaultRoutePoints==='function'?defaultRoutePoints(d.loading,unloading):[],
    driverName:DRIVER,
    customer:extra.customer||'',
    customerId:extra.customerId||null,
    rateCash:extra.rateCash!=null?extra.rateCash:null,
    emptyKmBefore:null,
    driverPercent:typeof driverPercent==='function'?driverPercent(DRIVER, bind.ownCompanyId||bindCompanyId):null,
    ownerAdminId:bind.ownerAdminId,
    ownerAdminName:bind.ownerAdminName,
    spaceId:bind.spaceId,
    ownCompanyId:bind.ownCompanyId||bindCompanyId,
    ownCompanyName:bind.ownCompanyName,
    executorType:'own',
    onExchange:false,
    transportDocMode:(d.transportDocMode==='paper_tn'||d.transportDocMode==='etrn')?d.transportDocMode:'paper_tn'
  };
  if(typeof stampOrderDriverPhone==='function') stampOrderDriverPhone(order);
  if(typeof ensureRoutePoints==='function') ensureRoutePoints(order);
  if(typeof recomputeOrderTimes==='function') recomputeOrderTimes(order);
  if(!state.shift.orders) state.shift.orders=[];
  state.shift.orders.push(order);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-driver-create-order');
  if(typeof upsertOrder==='function') upsertOrder(order);
  if(typeof upsertShift==='function') upsertShift();
  if(typeof persist==='function') persist();
  state.draft={};
  state.orderStep='idle';
  state.error='';
  if(typeof renderInput==='function') renderInput();
  if(typeof renderDriverHome==='function') renderDriverHome();
  return true;
}

