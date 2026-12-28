/* АРМАДА driver-cabinet — блок 06 */
function driverNumInputAriaLabel(){
  const os=state.orderStep;
  if(os==='closePrevShiftParking'||os==='closeShiftParking') return 'Одометр на стоянке';
  if(os==='closeShiftFuelPrice') return 'Стоимость литра, ₽';
  if(os==='closeShiftFuelLiters') return 'Сколько литров заправили?';
  if(os==='departAssignedOdometer') return 'Одометр при выезде';
  if(os==='arriveAssignedOdometer') return 'Одометр при прибытии';
  if(os==='closingOdometer') return 'Одометр на выгрузке';
  if(os==='fuelPrice') return 'Цена топлива за литр';
  if(os==='fuelAmount') return 'Объём заправки, литры';
  if(state.step==='odometer') return 'Показания одометра до выезда';
  if(state.step==='fuel' && state.etoFuelSub==='price') return 'Цена топлива за литр';
  if(state.step==='fuel' && state.etoFuelSub==='liters') return 'Объём заправки, литры';
  if(state.step==='fuel') return 'Заправка на ЕТО';
  return 'Введите число';
}
function driverNumInputAttrs(extra){
  return `id="num" aria-label="${esc(driverNumInputAriaLabel())}" ${extra||''}`;
}
function driverNumInputRow(extra, okLabel){
  const lbl=esc(driverNumInputAriaLabel());
  return `<div class="row driver-num-row"><label class="driver-odo-label" for="num">${lbl}</label><input ${driverNumInputAttrs(extra)} /><button type="button" id="num-ok">${esc(okLabel||'Готово')}</button></div>`;
}
function driverAddressInputRow(isLoading){
  const lbl=isLoading?'Адрес загрузки':'Адрес выгрузки';
  return `<div class="row driver-text-row"><label class="driver-odo-label" for="text">${esc(lbl)}</label><textarea id="text" rows="2" placeholder="Город, улица, дом, строение" aria-label="${esc(lbl)}"></textarea><button type="button" id="text-ok">Готово</button></div>`;
}
function driverHomeOrdersLabel(done, activeCount){
  const parts=[];
  if(activeCount>0) parts.push(`${activeCount} актив${activeCount===1?'ен':'но'}`);
  if(done>0) parts.push(`${done} закрыт${done===1?'':'о'}`);
  return parts.length?parts.join(' · '):'0';
}
function renderEtoPanel(){
  const body=$('eto-body');
  if(!body) return;
  const errMsg=state.error?(typeof armadaUserFacingError==='function'?armadaUserFacingError(state.error):state.error):'';
  const err=errMsg?`<div class="error">${esc(errMsg)}</div>`:'';
  let html=err;
  const s=driverEtoShift();
  if(!s||s.endedAt){
    html+=`<p class="hint">Ежедневный технический осмотр перед выездом. Откройте смену — осмотр начнётся здесь.</p>`;
    const closed=typeof driverLastClosedShiftForCabinet==='function'?driverLastClosedShiftForCabinet():null;
    if(closed&&typeof driverClosedShiftWaybillHtml==='function') html+=driverClosedShiftWaybillHtml(closed);
    html+=`<button type="button" class="primary" id="open-shift-eto">Открыть смену</button>`;
    body.innerHTML=html;
    $('open-shift-eto')&&($('open-shift-eto').onclick=openShift);
    if(closed&&typeof driverWireClosedShiftWaybill==='function') driverWireClosedShiftWaybill(body);
    return;
  }
  if(driverEtoPanelShowsDone()){
    html+=`<p class="hint">ЕТО на сегодня пройден · ${esc(s.vehiclePlate||'авто')} · одометр ${esc(String(s.odometer??'—'))}</p>`;
    if(typeof shiftLineAdmitted==='function'&&shiftLineAdmitted(s)){
      html+=`<p class="hint ok-hint">Допущен на линию${s.waybill&&s.waybill.number?` · ПЛ № ${esc(s.waybill.number)}`:''}</p>`;
      if(s.waybill&&s.waybill.number){
        html+=`<button type="button" class="secondary" id="eto-waybill-print">Путевой лист (печать)</button>`;
      }
    } else if(typeof shiftLineAdmissionBlockMessage==='function'){
      const miss=shiftLineAdmissionBlockMessage(s);
      if(miss) html+=`<p class="hint warn-close">${esc(miss)} Отметки ставит диспетчер или механик.</p>`;
    }
    html+=renderEtoDepartQuickHtml(s);
    html+=`<details class="eto-restart-details"><summary class="hint">Повторить осмотр?</summary>
      <p class="hint" style="margin:6px 0">Обычно ЕТО один раз в день. Повтор — только если ошиблись или сменили машину.</p>
      <button type="button" class="secondary" id="eto-restart-panel">Повторить ЕТО</button></details>`;
    body.innerHTML=html;
    $('eto-restart-panel')&&($('eto-restart-panel').onclick=restartEtoInspection);
    const wbp=$('eto-waybill-print');
    if(wbp) wbp.onclick=()=>{ if(typeof openWaybillPrint==='function') openWaybillPrint(s); };
    wireEtoDepartQuick();
    return;
  }
  html+=renderEtoStepHtml();
  body.innerHTML=html;
  wireEtoPanelInput();
  if(state.step==='awaitMedical'&&typeof wireDriverAwaitMedical==='function') wireDriverAwaitMedical();
}
function renderEtoStepHtml(){
  let html='';
  const os=state.orderStep;
  if(os==='closePrevShiftParking'){
    const min=state.draft&&state.draft.prevMinOdo;
    const ph=min!=null?String(min):'Например, 165658';
    html+=`<div class="hint warn-close">Вчерашняя смена открыта — укажите одометр стоянки (он же станет ЕТО сегодня).</div>`;
    html+=driverNumInputRow(`inputmode="numeric" placeholder="${esc(ph)}" ${min!=null?`value="${esc(String(min))}"`:''}`);
    if(min!=null) html+=`<button class="secondary" id="eto-odo-keep">Как вчерашний последний: ${esc(String(min))}</button>`;
    return html;
  }
  if(state.step==='awaitMedical') return typeof driverAwaitMedicalHtml==='function'?driverAwaitMedicalHtml():'';
  if(state.step==='chooseVehicle'){
    const pl=plates();
    if(!pl.length) return `<div class="hint warn-close">У вашей организации нет машин — смену открыть нельзя. Обратитесь к логисту.</div>`;
    return pl.map(p=>`<button class="secondary plate" data-plate="${esc(p)}">${esc(p)}</button>`).join('');
  }
  if(state.step==='odometer'||state.step==='fuel'){
    if(state.step==='odometer'){
      const sug=state.shift&&state.shift.etoOdometerSuggest!=null?state.shift.etoOdometerSuggest
        :(typeof driverShiftLastOdometerPoint==='function'?driverShiftLastOdometerPoint(state.shift):null);
      const ph=sug!=null?String(sug):'';
      html+=`<div class="hint">Показания одометра до выезда</div>`;
      if(typeof driverOdometerMinHintHtml==='function') html+=driverOdometerMinHintHtml(sug);
      html+=driverNumInputRow(`inputmode="numeric" pattern="[0-9]*" maxlength="7" placeholder="${esc(ph||'Только цифры')}" ${ph?`value="${esc(ph)}"`:''}`);
      if(sug!=null) html+=`<button class="secondary" id="eto-odo-keep">Как вчера: ${esc(String(sug))}</button>`;
    } else if(state.etoFuelSub==='price'){
      html+=`<div class="hint">Марка топлива</div>`;
      html+=driverFuelBrandButtonsHtml((state.draft&&state.draft.etoFuelType)||DRIVER_FUEL_TYPE_DEFAULT);
      html+=`<div class="hint">Укажите стоимость литра (₽/л).</div>`;
      html+=driverNumInputRow(`inputmode="decimal" placeholder="Например, 56.5"`);
    } else if(state.etoFuelSub==='liters'){
      html+=`<div class="hint">Укажите количество литров.</div>`;
      html+=driverNumInputRow(`inputmode="decimal" placeholder="Например, 40"`);
      html+=`<div class="hint">До полного бака?</div>`;
      html+=driverFuelFullButtonsHtml(!!(state.draft&&state.draft.etoFuelFull));
    } else {
      html+=`<div class="hint driver-step-hint">Заправлялись перед сменой?</div>`;
      html+=`<div class="yesno driver-eto-fuel-yesno"><button type="button" class="primary" id="eto-fuel-yes">Заправлялся</button><button type="button" class="secondary" id="eto-fuel-no">Не заправлялся</button></div>`;
    }
    html+=`<button class="secondary" id="eto-restart">Сбросить шаги осмотра</button>`;
    return html;
  }
  if(state.step==='gur') html=`<div class="hint">Уровень жидкости ГУР</div>`+fluidButtons()+`<button class="secondary" id="eto-restart">Сбросить шаги осмотра</button>`;
  else if(state.step==='coolant') html=`<div class="hint">Уровень ОЖ</div>`+fluidButtons()+`<button class="secondary" id="eto-restart">Сбросить шаги осмотра</button>`;
  else if(state.step==='lights') html=`<div class="hint">Проверка освещения</div>`+lightsUI()+`<button class="secondary" id="eto-restart">Сбросить шаги осмотра</button>`;
  else if(state.step==='oil') html=`<div class="hint">Уровень масла в ДВС</div>`+fluidButtons()+`<button class="secondary" id="eto-restart">Сбросить шаги осмотра</button>`;
  return html;
}
function wireEtoPanelInput(){
  $('open-shift-eto')&&($('open-shift-eto').onclick=openShift);
  document.querySelectorAll('#eto-body .plate').forEach(b=>b.onclick=()=>selectVehicle(b.dataset.plate));
  $('num-ok')&&($('num-ok').onclick=submitNumber);
  $('eto-odo-keep')&&($('eto-odo-keep').onclick=()=>{
    const sug=state.orderStep==='closePrevShiftParking'
      ? (state.draft&&state.draft.prevMinOdo)
      : (state.shift&&state.shift.etoOdometerSuggest);
    if(sug==null) return;
    const inp=$('num'); if(inp) inp.value=String(sug);
    submitNumber();
  });
  document.querySelectorAll('#eto-body .fluid').forEach(b=>b.onclick=()=>selectFluid(b.dataset.level));
  $('eto-restart')&&($('eto-restart').onclick=restartEtoInspection);
  $('eto-restart-panel')&&($('eto-restart-panel').onclick=restartEtoInspection);
  $('eto-fuel-yes')&&($('eto-fuel-yes').onclick=()=>answerEtoRefuel(true));
  $('eto-fuel-no')&&($('eto-fuel-no').onclick=()=>answerEtoRefuel(false));
  wireDriverFuelTypeControls('#eto-body','eto');
  document.querySelectorAll('#eto-body .yesno button[data-key]').forEach(b=>b.onclick=()=>{state.light[b.dataset.key]=b.dataset.val;state.error='';renderEtoPanel();});
  $('lights-ok')&&($('lights-ok').onclick=submitLights);
  wireDriverChatInputs();
}
function maybeAutoOpenEtoTab(){
  if(!DRIVER||!driverEtoFlowStep()) return;
  if(document.querySelector('#eto-panel.show')){ renderEtoPanel(); return; }
  if(!document.querySelector('#driver.show')) return;
  if(document.querySelector('#orders-panel.show,#cabinet-panel.show,#shifts-panel.show')) return;
  showEto();
}
