/* АРМАДА owner-driver-cabinet — взять заказ с биржи (перегруз под ответственность), выставить заказ на биржу. Фаза 7.4: деление owner-driver-cabinet-part05.js, перенос без изменений. */
function ownerDriverClaimExchangeOrder(orderId){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o||!o.onExchange){ alert('Заказ уже недоступен'); return; }
  if(ownerDriverIsMyFirmOrder(o)){ alert('Это ваш заказ — снимите с биржи или назначьте себе в рейсах'); return; }
  const sid=ownerDriverSpaceId();
  if(!sid){ alert('Не определён кабинет'); return; }
  const guard=typeof billingGuard==='function'?billingGuard(sid,'claim_exchange'):{ok:true};
  const run=async()=>{
    if(!guard.ok){ alert(guard.message||ownerDriverExchangeLockMessage()); return; }
    const myCo=ownerDriverOwnCompany();
    if(!myCo){ alert('Сначала нужна ваша фирма'); return; }
    const driver=typeof DRIVER!=='undefined'?DRIVER:'';
    if(!driver){ alert('Нет сессии водителя'); return; }
    const fleet=ownerDriverFleetVehicles();
    const plate=(state.shift&&state.shift.vehiclePlate)||(fleet[0]&&fleet[0].plate)||'';
    const veh=fleet.find(v=>v.plate===plate)||fleet[0];
    if(!veh||!plate){ alert('Выберите авто в смене или во вкладке «Машина»'); return; }
    // БАГ #290: проставить запись водителя и его ТС, чтобы заказ стал «своим» (orderAssignedDriverId).
    const drvRec=(typeof ownerDriverSessionRecord==='function'&&ownerDriverSessionRecord())
      ||(typeof findDriverRecord==='function'?findDriverRecord(driver, myCo.id):null);
    const drvId=drvRec&&drvRec.id?drvRec.id:null;
    // перегруз у частника — не запрет: окно с штрафами и галочкой, запись overloadAck (cabinets/shared/overload-warning.js)
    let overloadAck=null;
    if(typeof overloadOwnerClaimGuard==='function'){
      const drvRec=typeof findDriverRecord==='function'?findDriverRecord(driver, myCo.id):null;
      const g=await overloadOwnerClaimGuard(o, veh, {id:drvRec&&drvRec.id||null, name:driver});
      if(!g.ok) return;
      overloadAck=g.overloadAck||null;
    }
    if(typeof vehicleFitsOrder==='function'&&!vehicleFitsOrder(veh,o)){ alert('Авто не подходит по требованиям заявки'); return; }
    const adm=ownerDriverLinkedAdmin();
    const customerCo=typeof findCompanyById==='function'?findCompanyById(o.ownCompanyId):null;
    o.transportApp={
      id:typeof uuid==='function'?uuid():String(Date.now()),
      signedAt:new Date().toISOString(),
      customerCompanyId:o.ownCompanyId||null,
      customerCompanyName:o.ownCompanyName||(customerCo&&customerCo.name)||'',
      carrierCompanyId:myCo.id,
      carrierCompanyName:myCo.name,
      customerAdminId:o.ownerAdminId||null,
      carrierAdminId:adm&&adm.id||null,
      driverName:driver,
      vehiclePlate:plate,
      vehiclePayloadTons:veh.payloadTons||null,
      vehicleBodyLengthM:veh.bodyLengthM||null,
      vehicleBodyWidthM:veh.bodyWidthM||null,
      vehicleBodyHeightM:veh.bodyHeightM||null,
      reqPayloadTons:o.reqPayloadTons||null,
      reqLengthM:o.reqLengthM||null,
      reqWidthM:o.reqWidthM||null,
      reqHeightM:o.reqHeightM||null,
      route:typeof routeText==='function'?routeText(o):'',
      orderSequentialNumber:o.sequentialNumber
    };
    if(overloadAck) o.overloadAck=overloadAck;
    o.onExchange=false;
    o.executorType='partner';
    o.carrierCompanyId=myCo.id;
    o.carrierCompanyName=myCo.name;
    o.driverName=driver;
    o.vehiclePlate=plate;
    o.driverPercent=typeof driverPercent==='function'?driverPercent(driver,myCo.id):null;
    o.driverPhone=typeof driverPhone==='function'?driverPhone(driver,myCo.id):'';
    o.partnerSpaceId=sid;
    o.driverId=drvId;
    o.ownFleetDriverId=drvId;
    o.carrierDriverId=drvId;
    o.carrierVehicleId=veh&&veh.id?veh.id:null;
    o.wasOnExchange=true;
    o.executorAdminId=adm&&adm.id||null;
    if(o.transportApp) o.transportApp.driverPhone=o.driverPhone||'';
    if(typeof stampOrderDriverPhone==='function') stampOrderDriverPhone(o);
    if(typeof syncOrderDocsOnAssign==='function'){
      syncOrderDocsOnAssign(o);
      if(typeof ensureOrderDocs==='function') ensureOrderDocs(o);
      if(o.transportApp&&o.transportApp.signedAt&&o.docs&&o.docs.transportApp){
        o.docs.transportApp.status='signed';
        o.docs.transportApp.updatedAt=o.transportApp.signedAt;
      }
    }
    if(typeof ensureTripContractFromTransportApp==='function') ensureTripContractFromTransportApp(o);
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-claim-exchange');
    if(typeof upsertOrder==='function') upsertOrder(o);
    if(typeof persist==='function') persist();
    renderOwnerDriverExchange();
    alert('Заказ взят. Продолжите рейс во вкладке «Рейсы».');
  };
  if(typeof billingGuardWithServer==='function'){
    billingGuardWithServer(sid,'claim_exchange').then(g=>{
      if(!g.ok){ alert(g.message||ownerDriverExchangeLockMessage()); return; }
      run();
    });
    return;
  }
  run();
}

function ownerDriverPublishOrderToExchange(orderId){
  const o=(state.orders||[]).find(x=>x&&x.id===orderId);
  if(!o||o.closedAt||o.startOdometer!=null){ alert('Нельзя выставить на биржу'); return; }
  if(!ownerDriverIsMyFirmOrder(o)){ alert('Чужой заказ'); return; }
  const sid=ownerDriverSpaceId();
  if(!sid) return;
  const prep=()=>{
    if(!(typeof orderCarrierPriceBase==='function'?orderCarrierPriceBase(o):0)&&o.rateCash>0) o.priceForCarrier=+o.rateCash;
    const fleet=ownerDriverFleetVehicles();
    const veh=fleet.find(v=>v.plate===o.vehiclePlate)||fleet[0];
    if(!o.reqPayloadTons&&veh&&veh.payloadTons) o.reqPayloadTons=veh.payloadTons;
    if(!(typeof orderCarrierPriceBase==='function'?orderCarrierPriceBase(o):0)){
      alert('Укажите цену перевозчику (сумма в заказе)'); return;
    }
    if(!confirm('Выставить заказ на биржу? Партнёр повезёт, вы остаётесь заказчиком перевозки.')) return;
    o.onExchange=true;
    o.exchangeListedAt=new Date().toISOString();
    o.wasOnExchange=true;
    o.executorType='exchange';
    o.driverName='Биржа';
    o.vehiclePlate='—';
    o.transportApp=null;
    o.partnerSpaceId=null;
    o.executorAdminId=null;
    if(typeof clearOrderBooking==='function') clearOrderBooking(o);
    if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-publish-exchange');
    if(typeof upsertOrder==='function') upsertOrder(o);
    if(typeof persist==='function') persist();
    renderOwnerDriverExchange();
  };
  if(typeof billingGuardWithServer==='function'){
    billingGuardWithServer(sid,'publish_exchange').then(g=>{
      if(!g.ok){ alert(g.message||ownerDriverExchangeLockMessage()); return; }
      prep();
    });
    return;
  }
  const g=typeof billingGuard==='function'?billingGuard(sid,'publish_exchange'):{ok:true};
  if(!g.ok){ alert(g.message); return; }
  prep();
}

