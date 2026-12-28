/* АРМАДА driver-cabinet — баннер ожидающих заказов, одометр выезда, быстрый выезд, acceptDepart. Фаза 7.4: деление driver-cabinet-part10.js, перенос без изменений. */
function driverPendingForBanner(){
  let list=typeof driverDepartQueue==='function'?driverDepartQueue():assignedPending();
  const awaitId=state.draft&&state.draft.assignedId;
  if(state.orderStep==='departAssignedOdometer'&&awaitId){
    list=list.filter(o=>o.id!==awaitId);
  }
  return list;
}
/** Со стоянки после ЕТО км ещё не накручивали — выезд с тем же одометром, что при осмотре. */
function departOdometerSameAsEto(shift){
  if(!shift||shift.odometer==null) return null;
  const floor=shift.lastOdometerPoint??shift.odometer;
  if(floor==null||+floor!==+shift.odometer) return null;
  return +floor;
}
function driverOdometerManualRow(ph, okLabel, min){
  const val=ph!=null?String(ph):'';
  const hint=typeof driverOdometerMinHintHtml==='function'?driverOdometerMinHintHtml(min!=null?min:ph):'';
  return `${hint}<div class="driver-odo-row">
    <label class="driver-odo-label" for="num">Показания одометра</label>
    <input ${driverNumInputAttrs(`inputmode="numeric" pattern="[0-9]*" maxlength="7" autocomplete="off" placeholder="${esc(val||'Только цифры')}" ${val?`value="${esc(val)}"`:''}`)} />
    <button type="button" class="primary" id="num-ok">${esc(okLabel||'Подтвердить')}</button>
  </div>`;
}
function driverOdometerStepHtml(os){
  const o=driverAwaitingOdoOrder()||(state.draft&&state.draft.assignedId?orderById(state.draft.assignedId):null);
  const shift=state.shift||findOpenShift();
  const floor=shift&&(shift.lastOdometerPoint??shift.odometer);
  const ph=floor!=null?String(floor):'';
  if(os==='departAssignedOdometer'){
    const eto=shift&&departOdometerSameAsEto(shift);
    const manual=!!(state.draft&&state.draft.manualDepartOdo);
    let hint=`<div class="hint driver-step-hint">Заказ №${o?o.sequentialNumber:'?'} · выезд со стоянки.</div>`;
    if(eto!=null&&!manual){
      return hint+`<button type="button" class="primary driver-odo-main" id="depart-eto-confirm">Выехать · ${eto} км<br><span class="sub">тот же одометр, что при ЕТО — нажмите при выезде</span></button>
        <button type="button" class="secondary" id="depart-manual-odo">Другой одометр (уже ездил)</button>`;
    }
    hint=`<div class="hint driver-step-hint">Заказ №${o?o.sequentialNumber:'?'}: введите одометр на момент выезда.${floor!=null?` Не меньше ${floor}.`:''}</div>`;
    if(eto!=null&&manual){
      hint+=`<button type="button" class="secondary" id="depart-eto-confirm">← Как при ЕТО: ${eto} км</button>`;
    }
    return hint+driverOdometerManualRow(ph,'Подтвердить выезд');
  }
  if(os==='arriveAssignedOdometer'){
    const min=o&&o.departOdometer!=null?o.departOdometer:floor;
    const hint=`<div class="hint driver-step-hint">Заказ №${o?o.sequentialNumber:'?'}: одометр по прибытию на загрузку.${min!=null?` Не меньше ${min}.`:''}</div>`;
    return hint+driverOdometerManualRow(min!=null?String(min):ph,'Подтвердить');
  }
  if(os==='closingOdometer'){
    const order=orderBeingClosed()||openOrder();
    const min=order&&order.startOdometer!=null?order.startOdometer:floor;
    const hint=`<div class="hint driver-step-hint">Заказ №${order?order.sequentialNumber:'?'}: одометр по прибытию на выгрузку.${min!=null?` Не меньше ${min}.`:''}</div>`;
    return hint+driverOdometerManualRow(min!=null?String(min):ph,'Подтвердить');
  }
  return driverOdometerManualRow(ph,'Готово');
}
function renderEtoDepartQuickHtml(shift){
  const pending=typeof driverDepartQueue==='function'?driverDepartQueue():assignedPending();
  if(!pending.length||!shift||!isEtoDone(shift)) return '';
  let html=`<div class="eto-depart-block"><div class="drv-section-label">Первый выезд</div>
    <p class="hint">Одометр при ЕТО: <b>${esc(String(shift.odometer??'—'))}</b> — для выезда со стоянки на первый заказ можно тот же.</p>`;
  pending.slice(0,1).forEach(o=>{
    const eto=departOdometerSameAsEto(shift);
    html+=`<div class="eto-depart-card">
      <div class="eto-depart-title">Заказ №${o.sequentialNumber}</div>
      <div class="eto-depart-route">${esc(routeText(o))}</div>`;
    if(eto!=null){
      html+=`<button type="button" class="primary eto-depart-go" data-id="${esc(o.id)}">Выехать · ${eto} км<br><span class="sub">тот же одометр, что при ЕТО — нажмите при выезде</span></button>`;
    } else {
      html+=`<button type="button" class="primary eto-depart-go" data-id="${esc(o.id)}">Выехать · указать одометр</button>`;
    }
    html+=`</div>`;
  });
  return html+`</div>`;
}
function wireEtoDepartQuick(){
  document.querySelectorAll('#eto-body .eto-depart-go').forEach(b=>{
    b.onclick=()=>beginDepart(b.dataset.id, false);
  });
}
function acceptDepart(value){
  syncOpenShiftRuntime();
  const shift=state.shift||findOpenShift();
  if(!shift||shift.endedAt){ state.error='Сначала откройте смену'; renderInput(); return; }
  state.shift=shift;
  const order=state.orders.find(o=>o.id===state.draft.assignedId);
  const blocked=typeof driverOrderStepBlock==='function'?driverOrderStepBlock(order):'';
  if(!order||blocked||order.startOdometer!=null||order.departOdometer!=null||order.departAt){
    state.error=blocked||'Заказ недоступен для выезда';
    state.draft={}; state.orderStep='idle';
    if(typeof upsertShift==='function') upsertShift();
    renderInput(); renderDriverBanner(); return;
  }
  const prev=shift.lastOdometerPoint??shift.odometer;
  if(prev==null){ state.error='Нет одометра смены — пройдите ЕТО'; renderInput(); return; }
  if(value<prev){ state.error=`Одометр не может быть меньше предыдущего (${prev})`; renderInput(); return; }
  order.departOdometer=value;
  order.previousOdometer=prev;
  order.departAt=new Date().toISOString();
  recomputeOrderTimes(order);
  shift.lastOdometerPoint=value;
  if(!shift.orders) shift.orders=[];
  if(!shift.orders.some(o=>o.id===order.id)) shift.orders.push(order);
  upsertOrder(order);
  add('driver',`Выехал · заказ №${order.sequentialNumber} · ${value} км`);
  if(typeof ensureEtrnForOrder==='function') ensureEtrnForOrder(order, {silent:true});
  const etoNote=shift.odometer!=null&&+value===+shift.odometer?' (как при ЕТО на стоянке)':'';
  add('bot',`Выезд зафиксирован🔔\n№${order.sequentialNumber}\nОдометр выезда: ${value}${etoNote}\nВремя: ${dateTime(order.departAt)}\n\nПо прибытии на загрузку нажмите «Прибыл на загрузку».`);
  state.draft={}; state.orderStep='idle'; state.error=''; upsertShift(); persist(); renderInput(); renderDriverBanner();
  if(typeof renderDriverHome==='function') renderDriverHome();
  if(typeof persistOrderAssignmentImmediate==='function') persistOrderAssignmentImmediate().catch(()=>{});
  if(document.querySelector('#orders-panel.show')&&typeof showOrders==='function') showOrders();
}
