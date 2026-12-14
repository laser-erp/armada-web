/* АРМАДА logist / exchange — выставить, снять, вернуть на биржу (фаза 3 C.1) */
async function unpublishFromExchange(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o || !o.onExchange) return;
  if(!isMyFirmOrder(o) && !adminSuperUiActive()){ alert('Снять с биржи может только фирма‑заказчик'); return; }
  if(!(await armadaAsk('Снять заказ с биржи?'))) return;
  o.onExchange=false;
  const keep=typeof orderKeepsLogist==='function' && orderKeepsLogist(o);
  o.executorType=keep?'logist':'own';
  if(typeof waitingLogistDriver==='function' ? waitingLogistDriver(o.driverName) : (o.driverName==='Биржа'||!o.driverName)){
    o.driverName=keep?'Диспетчер':'—';
  }
  bumpDataEpoch('unpublish-exchange');
  upsertOrder(o);
  renderAdmin();
}
function canReturnOrderToExchange(o){
  if(!o || looksClosedOrder(o) || o.cancelledAt || o.startOdometer!=null || o.onExchange) return false;
  if(typeof isLogistInboxOrder==='function' && isLogistInboxOrder(o)) return false;
  if(typeof waitingLogistDriver==='function' && waitingLogistDriver(o.driverName)) return false;
  const assigned=o.driverName && o.driverName!=='Биржа' && o.driverName!=='—';
  if(!assigned) return false;
  if(isMyFirmOrder(o) || adminSuperUiActive()) return true;
  return false;
}
function returnOrderToExchange(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o){ alert('Заказ не найден'); return; }
  if(!canReturnOrderToExchange(o)){ alert('Вернуть на биржу можно только до выезда, если заказ уже назначен'); return; }
  if(!isMyFirmOrder(o) && !adminSuperUiActive()){ alert('Чужой заказ'); return; }
  billingGuardWithServer(o.spaceId||currentSpaceId(), 'publish_exchange').then(async g=>{
    if(!g.ok){ alert(g.message); return; }
    if(!(o.reqPayloadTons>0)){ alert('Укажите грузоподъёмность в карточке заказа'); openDetail(id); return; }
    if(!(typeof orderCarrierPriceBase==='function'?orderCarrierPriceBase(o):0)){ alert('Укажите цену перевозчику'); openDetail(id); return; }
    if(!(await armadaAsk(typeof orderKeepsLogist==='function' && orderKeepsLogist(o)
      ? 'Вернуть на биржу? Там вы снова заказчик перевозки. Назначение водителя и договор‑заявка будут сброшены.'
      : 'Вернуть заказ на биржу? Назначение водителя и договор‑заявка будут сброшены.'))) return;
    o.onExchange=true;
    o.exchangeListedAt=new Date().toISOString();
    o.wasOnExchange=true;
    const keep=typeof orderKeepsLogist==='function' && (o.customerSubmitted || o.fulfillment==='logist' || o.fulfillment==='direct');
    o.executorType=keep?'logist':'exchange';
    o.driverName=keep?'Диспетчер':'Биржа';
    o.vehiclePlate='—';
    o.transportApp=null;
    o.partnerSpaceId=null;
    o.carrierCompanyId=null;
    o.carrierCompanyName=null;
    o.carrierDriverId=null;
    o.carrierVehicleId=null;
    o.executorAdminId=null;
    o.driverPhone='';
    if(typeof clearOrderBooking==='function') clearOrderBooking(o);
    bumpDataEpoch('return-exchange');
    upsertOrder(o);
    if(state.detailId===id && typeof openDetail==='function') openDetail(id);
    else renderAdmin();
  });
}
function publishToExchange(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o || o.closedAt || o.startOdometer!=null){ alert('Нельзя выставить на биржу'); return; }
  if(!isMyFirmOrder(o) && !adminSuperUiActive()){ alert('Чужой заказ'); return; }
  const firm=findCompanyById(o.ownCompanyId)||currentOwnCompany();
  if(typeof isDispatcherCompany==='function' && !isDispatcherCompany(firm)){
    alert('Включите «Диспетчер» в справочнике нашей фирмы — тогда появится Биржа. Биржа входит в тариф «Бизнес».');
    return;
  }
  billingGuardWithServer(o.spaceId||currentSpaceId(), 'publish_exchange').then(async g=>{
    if(!g.ok){ alert(g.message); return; }
    if(!(o.reqPayloadTons>0)){ alert('Укажите грузоподъёмность в карточке заказа (требования к ТС), затем выставьте на биржу'); openDetail(id); return; }
    if(!(typeof orderCarrierPriceBase==='function'?orderCarrierPriceBase(o):0)){ alert('Укажите цену перевозчику'); openDetail(id); return; }
    const free=(typeof companyHasOwnPark==='function' && !companyHasOwnPark(findCompanyById(o.ownCompanyId)||currentOwnCompany()))
      ? []
      : (typeof freeOwnFleetForOrder==='function'?freeOwnFleetForOrder(o):[]);
    if(free.length){
      const plates=free.slice(0,6).map(v=>v.plate).join(', ')+(free.length>6?'…':'');
      if(!(await armadaAsk(`Свободных своих машин под заявку: ${free.length} (${plates}).\n\nСначала свой парк. Остаток можно отдать на биржу — там вы заказчик перевозки.\n\nВсё равно выставить на биржу?`))) return;
    } else if(!(await armadaAsk(typeof orderKeepsLogist==='function' && orderKeepsLogist(o)
      ? 'Выставить на биржу? Там вы заказчик перевозки, партнёр везёт, для грузоотправителя исполнителем остаётесь вы. Биржа — в тарифе «Бизнес».'
      : 'Выставить заказ на биржу для других фирм? Там вы заказчик этой перевозки.'))) return;
    o.onExchange=true;
    o.exchangeListedAt=new Date().toISOString();
    o.wasOnExchange=true;
    const keep=typeof orderKeepsLogist==='function' && orderKeepsLogist(o);
    o.executorType=keep?'logist':'exchange';
    o.driverName=keep?'Диспетчер':'Биржа';
    o.vehiclePlate='—';
    o.transportApp=null;
    o.partnerSpaceId=null;
    o.executorAdminId=null;
    if(typeof clearOrderBooking==='function') clearOrderBooking(o);
    bumpDataEpoch('publish-exchange');
    upsertOrder(o);
    setAdminNav('exchange');
  });
}
