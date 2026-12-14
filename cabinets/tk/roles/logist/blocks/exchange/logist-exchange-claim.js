/* АРМАДА logist / exchange — забрать заказ с биржи (фаза 3 C.1) */
let claimOrderId=null;
function clearClaimOrderIdIfDeleted(delSet){
  if(claimOrderId&&delSet&&delSet.has(claimOrderId)) claimOrderId=null;
}
function openClaimExchange(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o || !o.onExchange){ alert('Заказ уже не на бирже'); renderAdmin(); return; }
  if(isMyFirmOrder(o) && !adminSuperUiActive()){ alert('Это заказ вашей фирмы — назначьте своего водителя или снимите с биржи'); return; }
  const myCo=currentOwnCompany();
  if(!myCo){ alert('Сначала нужна ваша фирма'); return; }
  if(o.ownCompanyId && o.ownCompanyId===myCo.id){ alert('Нельзя забрать свой же заказ как перевозчик'); return; }
  claimOrderId=id;
  const drvList=fleetDriversForCompany(myCo.id);
  const platePack=adminFleetPlateOptionsForOrder(o, myCo.id);
  const req=orderReqText(o)||'не указаны';
  $('claim-error').textContent='';
  const claimTitle=$('claim-title');
  if(claimTitle) claimTitle.textContent=`Забрать №${o.sequentialNumber}`;
  $('claim-form').innerHTML=`
    <section class="form-section">
      <h2 class="form-section-title">Договор‑заявка</h2>
      <p class="form-section-hint">Логист отдаёт вам заказ. Если вы владелец и сами за рулём — не нужно искать заявки: забрали, назначили своё авто и поехали.</p>
      <div class="claim-box">
        <p><strong>Заказчик перевозки:</strong> ${esc(o.ownCompanyName||'—')}</p>
        <p><strong>Перевозчик:</strong> ${esc(myCo.name)}</p>
        <p><strong>Маршрут:</strong> ${esc(routeText(o))}</p>
        <p><strong>Подача:</strong> ${o.vehicleAt?esc(formatRuDateTimeAt(o.vehicleAt)):'—'}</p>
        <p><strong>Требования к ТС:</strong> ${esc(req)}</p>
        <p class="hint" style="margin-top:6px">После подписи — ваш водитель (часто вы сами) и авто войдут в заявку. Для грузоотправителя исполнителем остаётся логист.</p>
      </div>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">Назначение</h2>
      <div class="form-fields">
        <div class="form-pair">
          <div>
            <label for="claim-driver">Водитель (ваш парк)</label>
            <select id="claim-driver">${drvList.length?drvList.map(d=>`<option value="${esc(d.name)}">${esc(d.name)}</option>`).join(''):`<option value="">— добавьте водителя в «Сотрудниках» —</option>`}</select>
          </div>
          <div>
            <label for="claim-plate">Авто (по т / габаритам)</label>
            <select id="claim-plate">${platePack.html||`<option value="">— нет авто в парке —</option>`}</select>
          </div>
        </div>
        ${platePack.hintHtml||''}
        <div class="hint">${platePack.allCount?(platePack.okCount?`В парке ${platePack.allCount}, подходит: ${platePack.okCount}.`:platePack.emptyHint):'В вашей фирме нет авто — добавьте в «Своём автопарке» с тоннажем и габаритами.'}</div>
        <div id="claim-drv-docs-warn" hidden></div>
      </div>
    </section>
  `;
  show('admin-claim');
  const claimDrvSel=$('claim-driver');
  const claimWarn=$('claim-drv-docs-warn');
  const refreshClaimDrvWarn=()=>{
    if(typeof refreshDriverDocsWarnBox==='function') refreshDriverDocsWarnBox(claimWarn, (claimDrvSel&&claimDrvSel.value||'').trim(), myCo.id);
  };
  if(claimDrvSel) claimDrvSel.onchange=refreshClaimDrvWarn;
  refreshClaimDrvWarn();
  $('claim-back').onclick=()=>{ claimOrderId=null; show('admin'); renderAdmin(); };
  $('claim-cancel').onclick=()=>{ claimOrderId=null; show('admin'); renderAdmin(); };
  $('claim-confirm').onclick=confirmClaimExchange;
}
function confirmClaimExchange(){
  const o=state.orders.find(x=>x.id===claimOrderId);
  if(!o || !o.onExchange){ alert('Заказ уже не на бирже'); claimOrderId=null; show('admin'); renderAdmin(); return; }
  billingGuardWithServer(currentSpaceId(), 'claim_exchange').then(async g=>{
    if(!g.ok){ $('claim-error').textContent=g.message; return; }
    await confirmClaimExchangeAfterGuard(o);
  });
}
async function confirmClaimExchangeAfterGuard(o){
  const myCo=currentOwnCompany();
  if(!myCo || !currentAdmin){ $('claim-error').textContent='Нужна ваша фирма'; return; }
  const driver=(($('claim-driver')||{}).value||'').trim();
  const plate=(($('claim-plate')||{}).value||'').trim();
  if(!driver){ $('claim-error').textContent='Выберите водителя'; return; }
  if(!plate){ $('claim-error').textContent='Выберите подходящее авто'; return; }
  if(!fleetDriversForCompany(myCo.id).some(d=>samePersonName(d.name,driver))){
    $('claim-error').textContent='Водитель не из вашего парка'; return;
  }
  const veh=fleetVehiclesForCompany(myCo.id).find(v=>v.plate===plate);
  if(!veh){ $('claim-error').textContent='Авто не из вашего парка'; return; }
  const miss=typeof vehicleMissingAssignBlockParams==='function'?vehicleMissingAssignBlockParams(veh):[];
  if(miss.length){
    $('claim-error').textContent=typeof vehicleAssignBlockHint==='function'?vehicleAssignBlockHint(veh):vehicleRequiredParamsMessage(miss);
    return;
  }
  const overloadBlock=typeof overloadAssignGuard==='function'?overloadAssignGuard(o, veh):null;
  if(overloadBlock){ $('claim-error').textContent=overloadBlock.message; return; }
  if(!vehicleFitsOrder(veh, o)){ $('claim-error').textContent='Авто не подходит по требованиям заявки'; return; }
  const drvRec=findDriverRecord(driver, myCo.id);
  if(typeof confirmIfDriverDocsIncomplete==='function'&&!(await confirmIfDriverDocsIncomplete(drvRec, driver))) return;
  const fr=typeof window!=='undefined'?window.armadaFleetRates:null;
  if(fr&&fr.checkExchangeConflict){
    const conflict=fr.checkExchangeConflict(veh, o);
    if(conflict.conflict){
      if(!conflict.urgent||!fr.promptExchangeConflict){
        $('claim-error').textContent=conflict.message||'На это авто уже есть заказ на пересекающееся время. Выберите другое время или другую машину.';
        return;
      }
      const choice=fr.promptExchangeConflict(conflict, myCo);
      if(choice.action==='abort') return;
      if(choice.action==='cancel_signed'&&conflict.signed&&conflict.signed.length){
        conflict.signed.forEach(signedOrder=>{
          if(typeof cancelOrderFromExchangeSigned==='function'){
            cancelOrderFromExchangeSigned(signedOrder,{penalty:choice.penalty||null});
          }else if(typeof applyOrderCancellation==='function'){
            applyOrderCancellation(signedOrder,{
              reason:'Отменён при принятии срочной заявки с биржи',
              cancelledBy:typeof currentAdminCancelActor==='function'?currentAdminCancelActor():null,
              cancellationPenalty:choice.penalty||null,
            });
          }
          upsertOrder(signedOrder);
        });
      }
    }
  }
  const customerCo=findCompanyById(o.ownCompanyId);
  o.transportApp={
    id:uuid(),
    signedAt:new Date().toISOString(),
    customerCompanyId:o.ownCompanyId||null,
    customerCompanyName:o.ownCompanyName||(customerCo&&customerCo.name)||'',
    carrierCompanyId:myCo.id,
    carrierCompanyName:myCo.name,
    customerAdminId:o.ownerAdminId||null,
    carrierAdminId:currentAdmin.id,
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
    route:routeText(o),
    orderSequentialNumber:o.sequentialNumber
  };
  o.onExchange=false;
  o.executorType='partner';
  o.carrierCompanyId=myCo.id;
  o.carrierCompanyName=myCo.name;
  o.driverName=driver;
  o.vehiclePlate=plate;
  o.driverPercent=driverPercent(driver, myCo.id);
  o.driverPhone=driverPhone(driver, myCo.id);
  o.partnerSpaceId=currentAdmin.spaceId||null;
  o.wasOnExchange=true;
  o.executorAdminId=currentAdmin.id;
  if(o.transportApp) o.transportApp.driverPhone=o.driverPhone||'';
  stampOrderDriverPhone(o);
  if(typeof stampConfirmedBooking==='function') stampConfirmedBooking(o, plate);
  if(typeof syncOrderDocsOnAssign==='function'){
    syncOrderDocsOnAssign(o);
    ensureOrderDocs(o);
    if(o.transportApp&&o.transportApp.signedAt){
      o.docs.transportApp.status='signed';
      o.docs.transportApp.updatedAt=o.transportApp.signedAt;
    }
  }
  if(typeof ensureTripContractFromTransportApp==='function') ensureTripContractFromTransportApp(o);
  bumpDataEpoch('claim-exchange');
  upsertOrder(o);
  claimOrderId=null;
  show('admin');
  state.adminFilter='assigned';
  document.querySelectorAll('#admin-filters [data-filter]').forEach(b=>b.classList.toggle('on', b.dataset.filter==='assigned'));
  renderAdmin();
  alert('Договор‑заявка подписана. Водитель и авто внесены в заявку.');
}
