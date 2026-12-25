/* АРМАДА driver-cabinet — блок 07 (часть 1): renderInput. Фаза 7.4: деление driver-cabinet-part07.js, перенос без изменений. */
function renderInput(){
  if(state.step==='awaitMedical'&&typeof driverMedFirstTick==='function') driverMedFirstTick();
  if(DRIVER&&typeof syncDriverOrderCopiesFromShifts==='function') syncDriverOrderCopiesFromShifts();
  const errMsg=state.error?(typeof armadaUserFacingError==='function'?armadaUserFacingError(state.error):state.error):'';
  const err=errMsg?`<div class="error">${esc(errMsg)}</div>`:'';
  let html=err; const os=state.orderStep;
  if(driverEtoFlowStep()){
    renderEtoPanel();
    updateDriverEtoBadge();
    if(!document.querySelector('#eto-panel.show')){
      html+=`<div class="hint">Сейчас нужно пройти ЕТО — отдельная вкладка ниже.</div>`;
      html+=`<button type="button" class="primary" id="goto-eto-tab">Открыть ЕТО</button>`;
    }
    $('input-bar').innerHTML=html;
    $('goto-eto-tab')&&($('goto-eto-tab').onclick=showEto);
    renderDriverBanner();
    updateDriverChrome();
    syncDriverMainVisibility();
    return;
  }
  // Медосмотр первым: смена открыта, ждём отметку медика — машину выбрать нельзя
  if(state.step==='awaitMedical'&&typeof driverAwaitMedicalHtml==='function'){
    html+=driverAwaitMedicalHtml();
    $('input-bar').innerHTML=html;
    if(typeof wireDriverAwaitMedical==='function') wireDriverAwaitMedical();
    renderDriverBanner();
    updateDriverChrome();
    syncDriverMainVisibility();
    return;
  }
  if(os==='closeShiftParking'){
    const sug=state.draft&&state.draft.closeShiftSuggestOdo!=null?state.draft.closeShiftSuggestOdo
      :(typeof driverShiftLastOdometerPoint==='function'?driverShiftLastOdometerPoint(state.shift):null);
    const min=sug;
    const ph=sug!=null?String(sug):'';
    html+=`<div class="hint warn-close">Одометр на стоянке — смена закроется после сохранения на сервере</div>`;
    if(typeof driverOdometerMinHintHtml==='function') html+=driverOdometerMinHintHtml(min);
    html+=driverNumInputRow(`inputmode="numeric" pattern="[0-9]*" maxlength="7" placeholder="${esc(ph||'Только цифры')}" ${ph?`value="${esc(ph)}"`:''}`);
  } else if(os==='departAssignedOdometer'||os==='arriveAssignedOdometer'||os==='closingOdometer'){
    html+=driverOdometerStepHtml(os);
  } else if(os==='fuelPrice'){
    html+=`<div class="hint driver-step-hint">Марка топлива</div>`;
    html+=driverFuelBrandButtonsHtml((state.draft&&state.draft.orderFuelType)||DRIVER_FUEL_TYPE_DEFAULT);
    html+=`<div class="hint driver-step-hint">Укажите стоимость литра (₽/л).</div>`;
    html+=driverNumInputRow(`inputmode="decimal" placeholder="Например, 56.5"`);
  } else if(os==='fuelAmount'){
    html+=`<div class="hint driver-step-hint">Укажите количество литров.</div>`;
    html+=driverNumInputRow(`inputmode="decimal" placeholder="Например, 40"`);
    html+=`<div class="hint driver-step-hint">До полного бака?</div>`;
    html+=driverFuelFullButtonsHtml(!!(state.draft&&state.draft.orderFuelFull));
  } else if(os==='arrivalOdometer'||os==='startAssignedOdometer'){
    const ph='Например, 277690';
    html+=driverNumInputRow(`inputmode="decimal" placeholder="${ph}"`);
  } else if(os==='postCloseWhere'){
    html+=`<div class="hint warn-close">Если едете на стоянку — после этого закройте смену</div>`;
    html+=`<div class="hint">Куда дальше после выгрузки?</div><div class="yesno">
      <button id="post-next-order" class="primary">На следующий заказ</button>
      <button id="post-to-parking" class="secondary">На стоянку</button>
    </div>
    <button class="secondary" id="post-already-parked">Уже на стоянке (0 км после)</button>`;
  } else if(os==='dayNumber') html+=`<div class="hint">Номер заказа за день</div><div class="nums">${[1,2,3,4,5].map(n=>`<button data-day="${n}">${n}</button>`).join('')}</div>`;
  else if(os==='loading'||os==='unloading') html+=driverAddressInputRow(os==='loading');
  else if(os==='transportDocMode'){
    const sid=typeof currentSpaceId==='function'?currentSpaceId():null;
    const tnOn=sid&&typeof billingCanUseTnPrint==='function'?billingCanUseTnPrint(sid).ok:true;
    const etOn=sid&&typeof billingCanUseEtrn==='function'?billingCanUseEtrn(sid).ok:true;
    html+=`<div class="hint driver-step-hint">Как оформляем документы на перевозку?</div>`;
    html+=`<div class="yesno driver-tdoc-yesno">`;
    if(tnOn) html+=`<button type="button" class="primary" data-tdoc="paper_tn">ТН на бумаге</button>`;
    if(etOn) html+=`<button type="button" class="secondary" data-tdoc="etrn">ЭТрН</button>`;
    html+=`</div>`;
    html+=`<div class="hint" style="margin-top:8px;font-size:.85rem">Бумага — бланк для печати, если у клиента нет своей накладной. ЭТрН: T1 — грузоотправитель; T2 и T4 — перевозчик (логист); вы подписываете «Груз принял» и «Груз сдал»; T3 — грузополучатель.</div>`;
  }
  else if(os==='closingSignT4'){
    const co=orderBeingClosed();
    const n=co&&co.sequentialNumber?co.sequentialNumber:'—';
    html+=`<div class="hint">ЭТрН · «Груз сдал» — ваша подпись на выгрузке. После неё заказ №${esc(String(n))} закроется; T4 подпишет перевозчик, T3 — грузополучатель.</div>`;
    html+=`<button type="button" class="primary" id="closing-sign-t4">Груз сдал — подписать и закрыть заказ</button>`;
  } else if(os==='askRefuel'||os==='closeShiftStaysLoaded'){
    const q=os==='askRefuel'?DRIVER_REFUEL_QUESTION:'Машина осталась загружена до завтра?';
    html+=`<div class="hint driver-step-hint"><strong>${esc(q)}</strong></div>`;
    html+=`<div class="yesno driver-refuel-yesno"><button type="button" class="primary" id="refuel-yes">Да</button><button type="button" class="secondary" id="refuel-no">Нет</button></div>`;
  }
  else if(state.step==='idle'){
    html+=`<button class="primary" id="open-shift">Открыть смену</button>`;
  }
  else if(state.step==='done'){
    const open=inProgressOrder();
    const enRoute=enRouteOrder();
    if(enRoute){
      html+=`<div class="hint">Заказ №${enRoute.sequentialNumber} — выехали. Смену закроете после выгрузки и стоянки.</div>`;
      html+=`<button class="primary arrive-assigned" data-id="${enRoute.id}">Прибыл на загрузку №${enRoute.sequentialNumber}</button>`;
    } else if(open){
      const awaiting=typeof orderAwaitingFinalize==='function'&&orderAwaitingFinalize(open);
      if(awaiting){
        html+=`<div class="hint">Заказ №${open.sequentialNumber}: на выгрузке ${open.endOdometer} км — нажмите ниже и пройдите шаги закрытия.</div>`;
        html+=`<button class="primary resume-close" data-id="${open.id}">Завершить заказ №${open.sequentialNumber}</button>`;
      } else {
        if(open.staysLoadedOvernight) html+=`<div class="hint">Заказ №${open.sequentialNumber} перенесён (машина загружена) — отметьте выгрузку.</div>`;
        const leftLoad=typeof orderLeftLoading==='function'&&orderLeftLoading(open);
        if(!leftLoad){
          html+=`<div class="hint">На погрузке · заказ №${open.sequentialNumber}. После T1 (ГО) и T2 (приём) — «Выехал с погрузки».</div>`;
          html+=`<button class="primary leave-loading" data-id="${open.id}">Выехал с погрузки №${open.sequentialNumber}</button>`;
        } else {
          html+=`<div class="hint">В работе · с грузом на выгрузку. На выгрузке — одометр, затем закрытие. Смену — в конце дня.</div>`;
          html+=`<button class="primary arrive-unload" data-id="${open.id}">Прибыл на выгрузку №${open.sequentialNumber}</button>`;
        }
      }
    } else {
      if(shiftAwaitingClose()){
        html+=`<div class="hint warn-close">Смена ещё открыта. Перед уходом нажмите «Закрыть смену» и введите одометр на стоянке.</div>`;
      }
      const bannerPending=$('driver-banner')&&$('driver-banner').classList.contains('show')&&assignedPending().length;
      if(!bannerPending){
        // №153: пока не пройдены шаги до выезда — чек-лист и неактивная «Выехал»
        assignedPending().forEach(o=>{
          const ackWait=typeof orderDriverAckState==='function'&&orderDriverAckState(o)==='pending';
          const notReady=(typeof driverDepartChecklistReady==='function'&&!driverDepartChecklistReady(o))||ackWait;
          if(ackWait) html+=`<div class="hint">Сначала подтвердите заказ №${o.sequentialNumber} в разделе «Заявки».</div>`;
          else if(notReady) html+=driverDepartChecklistHtml(o);
          html+=`<button class="primary depart-assigned" data-id="${o.id}"${notReady?' disabled':''}>Выехал · заказ №${o.sequentialNumber}</button>`;
        });
      }
      html+=`<button class="secondary" id="create-order">Создать заказ сам</button>`;
      html+=`<button class="primary" id="close-shift">Закрыть смену</button>`;
    }
    if(!findOpenShift()) html+=`<button class="secondary" id="new-shift">Новая смена</button>`;
  }
  $('input-bar').innerHTML=html; wireInput();
  if(os==='departAssignedOdometer'||os==='arriveAssignedOdometer') focusDriverOdoInput();
  renderEtoPanel();
  updateDriverEtoBadge();
  renderDriverBanner();
  updateDriverChrome();
  syncDriverMainVisibility();
}
