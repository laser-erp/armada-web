/* АРМАДА driver-cabinet — заправка при закрытии смены (как в боте): после последнего заказа вопрос → цена → литры → «до полного?» → одометр стоянки.
   Запись: последний закрытый заказ смены (добавляем к его топливу, как бот add_refuel_liters), без заказов — смена. shift.fuelLiters (утренняя ЕТО) не трогаем, если есть заказ. */
function closeShiftFuelDraft(){
  const d=state.draft=state.draft||{};
  if(!d.closeShiftFuel||typeof d.closeShiftFuel!=='object') d.closeShiftFuel={};
  return d.closeShiftFuel;
}
function beginCloseShiftFuelStep(){
  state.step='done';
  state.orderStep='closeShiftFuelAsk';
  state.draft=state.draft||{};
  state.draft.closeShiftFuel={};
  state.error='';
  add('bot','Заправляли машину после последнего заказа?');
  upsertShift(); renderInput();
}
function closeShiftFuelQuestionHtml(os){
  const q=os==='closeShiftFuelFull'?'Залили до полного бака?':'Заправляли машину после последнего заказа?';
  return `<div class="hint driver-step-hint"><strong>${esc(q)}</strong></div>`+
    `<div class="yesno driver-refuel-yesno"><button type="button" class="primary" id="refuel-yes">Да</button>`+
    `<button type="button" class="secondary" id="refuel-no">Нет</button></div>`;
}
function closeShiftFuelInputHtml(os){
  const f=closeShiftFuelDraft();
  const isPrice=os==='closeShiftFuelPrice';
  const keep=isPrice?f.priceRaw:f.litersRaw;
  const ph=isPrice?'Например, 56.5':'Например, 40';
  return driverNumInputRow(`inputmode="decimal" placeholder="${esc(ph)}"${keep?` value="${esc(String(keep))}"`:''}`);
}
/** Сохранить черновик закрытия смены на сервер (как в «Куда дальше?»). */
function closeShiftPushServerState(){
  clearTimeout(typeof persistTimer!=='undefined'?persistTimer:null);
  pushServerStateQueued().then(()=>{ if(typeof applySyncPushSuccess==='function') applySyncPushSuccess(); else syncStatus='ok'; }).catch(err=>{ if(typeof applySyncPushFailure==='function') applySyncPushFailure(err, 'PB post-where push'); else { syncStatus='error'; console.warn('PB post-where push', err); } });
}
function answerCloseShiftRefuel(yes){
  add('driver', yes?'Да':'Нет');
  state.error='';
  const f=closeShiftFuelDraft();
  if(!yes){ f.skipped=true; askCloseShiftParkingStep(); return; }
  f.skipped=false;
  add('bot','Стоимость литра, ₽');
  state.orderStep='closeShiftFuelPrice';
  upsertShift(); renderInput();
}
function answerCloseShiftFuelFull(yes){
  add('driver', yes?'Да':'Нет');
  const f=closeShiftFuelDraft();
  f.full=!!yes;
  askCloseShiftParkingStep();
}
function askCloseShiftParkingStep(){
  state.error='';
  const direct=state.draft&&state.draft.closeShiftDirectOdo!=null?+state.draft.closeShiftDirectOdo:null;
  state.orderStep='closeShiftParking';
  if(direct!=null){
    upsertShift(); renderInput();
    acceptCloseShiftParking(direct);
    return;
  }
  add('bot','Укажите показания одометра по возвращении на стоянку.');
  upsertShift(); renderInput();
}
function submitCloseShiftFuelNumber(raw){
  const f=closeShiftFuelDraft();
  const entered=(($('num')&&$('num').value)||String(raw||'')).trim();
  const value=String(raw!=null?raw:entered).replace(',','.');
  if(state.orderStep==='closeShiftFuelPrice'){
    const price=+value;
    if(!(price>0)||!isFinite(price)){
      f.priceRaw=entered||value;
      state.error='Введите стоимость литра числом, например 56,5';
      renderInput(); return;
    }
    f.price=price; f.priceRaw=null;
    add('driver',`${price} ₽/л`);
    add('bot','Сколько литров заправили?');
    state.orderStep='closeShiftFuelLiters'; state.error=''; upsertShift(); renderInput(); return;
  }
  const liters=+value;
  if(!(liters>0)||!isFinite(liters)){
    f.litersRaw=entered||value;
    state.error='Введите число литров, например 40 или 35,5';
    renderInput(); return;
  }
  f.liters=liters; f.litersRaw=null;
  add('driver',`${liters} л`);
  add('bot','Залили до полного бака?');
  state.orderStep='closeShiftFuelFull'; state.error=''; upsertShift(); renderInput();
}
/** Последний закрытый заказ смены; если заказов нет — сама смена. */
function closeShiftFuelTarget(){
  const shift=state.shift;
  if(!shift) return {rec:null, kind:''};
  const closed=(shift.orders||[])
    .filter(o=>o&&o.closedAt&&o.endOdometer!=null&&!o.cancelledAt)
    .sort((a,b)=>new Date(a.closedAt)-new Date(b.closedAt));
  const last=closed[closed.length-1];
  if(last){
    const live=(state.orders||[]).find(o=>o.id===last.id);
    return {rec:live||last, kind:'order'};
  }
  return {rec:shift, kind:'shift'};
}
/** Записать заправку из draft в последний заказ (или смену): литры/цена/сумма добавляются, как bot add_refuel_liters. */
function applyCloseShiftFuelRecord(odometer){
  const f=state.draft&&state.draft.closeShiftFuel;
  if(!f||!(+f.price>0)||!(+f.liters>0)) return null;
  const price=+f.price, liters=+f.liters;
  const {rec, kind}=closeShiftFuelTarget();
  if(!rec) return null;
  const oldL=+rec.fuelLiters>0?+rec.fuelLiters:0;
  const oldPrice=rec.fuelPricePerLiter!=null&&+rec.fuelPricePerLiter>0?+rec.fuelPricePerLiter:null;
  const oldCost=rec.fuelTotalCost!=null&&+rec.fuelTotalCost>0?+rec.fuelTotalCost:(oldL>0&&oldPrice?oldL*oldPrice:0);
  const totalL=round2(oldL+liters);
  const totalCost=round2((oldCost||0)+price*liters);
  rec.fuelLiters=totalL;
  rec.fuelTotalCost=totalCost;
  rec.fuelPricePerLiter=totalL>0?round2(totalCost/totalL):price;
  rec.fuelType=driverFuelTypeResolved(rec.fuelType);
  rec.refuelFull=!!f.full;
  rec.refuelOdometer=odometer!=null?+odometer:null;
  if(rec.fuelRemainingLiters!=null) rec.fuelRemainingLiters=round2(+rec.fuelRemainingLiters+liters);
  else if(kind==='shift') rec.fuelRemainingLiters=totalL;
  if(kind==='order'){
    rec.refueled=true;
    upsertOrder(rec);
    const list=state.shift&&Array.isArray(state.shift.orders)?state.shift.orders:[];
    const i=list.findIndex(o=>o&&o.id===rec.id);
    if(i>=0) list[i]=rec; else list.push(rec);
  } else {
    rec.etoRefueled=true;
  }
  // Данные перенесены в запись — повторное закрытие не добавит их второй раз
  if(state.draft) state.draft.closeShiftFuel=null;
  return {rec, kind, liters, price, totalCost:rec.fuelTotalCost};
}
