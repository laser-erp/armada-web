/* Карточка заявки логиста (openDetail из logist-order-detail.js): кнопки и поля, часть 1. Разделение 7.4, пачка 21 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistOrderDetailWire1(o,id,renderRouteEditor){
  show('admin-detail');
  wireFleetAssignFillButtons($('detail-form')||document);
  const detailScroll=$('detail-form'); if(detailScroll) detailScroll.scrollTop=0;
  const detailActions=$('detail-actions'); if(detailActions) detailActions.style.display='flex';
  // На ширине ≥480 кнопка «⋯» скрыта CSS, а у закрытого <details> браузер не показывает содержимое — раскрываем меню
  const detailMore=document.querySelector('#admin-detail .admin-detail-more-menu');
  if(detailMore&&window.matchMedia) detailMore.open=window.matchMedia('(min-width:480px)').matches;
  const detailOk=$('detail-ok'); if(detailOk) detailOk.style.display='none';
  const detailCancel=$('detail-cancel-order');
  const detailCopy=$('detail-copy-order');
  if(detailCopy){
    detailCopy.onclick=()=>openAdminCreateScreen({ fromOrderId:id });
  }
  const detailUnpublish=$('detail-unpublish-exchange');
  if(detailUnpublish){
    detailUnpublish.style.display=(o.onExchange && (isMyFirmOrder(o) || adminSuperUiActive()))?'':'none';
    detailUnpublish.onclick=()=>unpublishFromExchange(id);
  }
  const detailReturn=$('detail-return-exchange');
  if(detailReturn){
    const showRet=canReturnOrderToExchange(o);
    detailReturn.style.display=showRet?'':'none';
    detailReturn.onclick=()=>returnOrderToExchange(id);
  }
  if(detailCancel){
    detailCancel.style.display=(!o.closedAt && !o.cancelledAt)?'':'none';
    detailCancel.onclick=async ()=>{
      if(!(await armadaAsk('Отменить этот заказ?'))) return;
      const reason=typeof promptOrderCancelReason==='function'?await promptOrderCancelReason('Отменён из карточки'):'Отменён из карточки';
      if(reason==null) return;
      if(await cancelOrder(id, reason)){
        if(typeof armadaDetailContextClear==='function') armadaDetailContextClear();
        if(detailActions) detailActions.style.display='none';
        show('admin'); renderAdmin();
      }
    };
  }
  renderRouteEditor();
  wirePerKmInputs(o);
  wireRateAutoFill(o);
  wireOrderDocs(id);
  if(typeof wireAdminOrderInvoice==='function') wireAdminOrderInvoice(id);
  if(typeof wireAdminInvoicePayments==='function') wireAdminInvoicePayments(id);
  refreshAdminOrderInvoicePayments(id);
  wireOrderEtrn(id);
  if(typeof wireOrderContractsDetail==='function') wireOrderContractsDetail(o);
  const detailFirmId=()=>{
    const ord=state.orders.find(x=>x.id===id);
    if(!ord) return o.ownCompanyId;
    const ownSel=findCompanyById((($('d-own-company')||{}).value)||'');
    if(ownSel) return ownSel.id;
    return ord.executorType==='partner'?(ord.carrierCompanyId||ord.ownCompanyId):ord.ownCompanyId;
  };
  const refreshDetailDrvWarn=()=>{
    if(typeof refreshDriverDocsWarnBox!=='function') return;
    const pick=adminDetailDriverPickFromField(detailFirmId());
    refreshDriverDocsWarnBox($('d-driver-docs-warn'), pick.name, detailFirmId());
  };
  $('d-driver-name')&&($('d-driver-name').oninput=refreshDetailDrvWarn);
  $('d-own-company')&&($('d-own-company').onchange=refreshDetailDrvWarn);
  refreshDetailDrvWarn();
  const detailAssignBtn=$('detail-assign-apply');
  if(detailAssignBtn){
    detailAssignBtn.onclick=async ()=>{
      const order=state.orders.find(x=>x.id===id);
      if(!order) return;
      const plate=(($('d-vehicle-plate')||{}).value||'').trim();
      if(!plate){ alert('Выберите авто'); return; }
      const firmIdPick=adminDetailFleetId(order);
      const pickDrv=adminDetailDriverPickFromField(firmIdPick);
      const driverName=pickDrv.name;
      if(!driverName){ alert('Выберите водителя'); return; }
      const carrSel=findCompanyById((($('d-carrier-company')||{}).value)||'');
      const ext=adminExternalCarrierCard(order, carrSel);
      let res;
      if(ext){
        res=applyCarrierDirectoryAssignment(order, ext, driverName, plate);
        if(!res.ok){ if(!res.overloadShown) alert(res.message||'Не удалось назначить партнёра'); return; }
        order.driverPhone=formatPhone((($('d-driver-phone')||{}).value||'').trim())||order.driverPhone;
        upsertOrder(order);
        if(typeof persistOrderAssignmentImmediate==='function') persistOrderAssignmentImmediate(order.id);
        else persist();
      }else{
        const firmId=firmIdPick;
        res=await applyOwnFleetAssignment(order, pickDrv.name, plate, firmId, {driverRec:pickDrv.rec});
        if(!res.ok){ if(!res.overloadShown) alert(res.message||'Не удалось назначить'); return; }
        order.driverPhone=formatPhone((($('d-driver-phone')||{}).value||'').trim())||order.driverPhone;
        commitOwnFleetAssignment(order, {reassign:res.reassign});
      }
      openDetail(id);
      flashCatOk('Назначение сохранено на сервере');
    };
  }
  // Фото паспорта и прописка — загрузка прямо из «Документов водителя» заявки.
  const bindOrderDriverDocSlots=()=>{
    const order=state.orders.find(x=>x.id===id);
    if(!order) return;
    const firmId=order.executorType==='partner'?(order.carrierCompanyId||order.ownCompanyId):order.ownCompanyId;
    const rec=typeof driverRecordForOrder==='function'?driverRecordForOrder(order, firmId):null;
    if(!rec) return;
    const done=(msg)=>{
      if(typeof bumpDataEpoch==='function') bumpDataEpoch('order-drv-doc');
      persist();
      if(msg&&typeof flashCatOk==='function') flashCatOk(msg);
      openDetail(id);
    };
    document.querySelectorAll('#detail-form [data-order-drv-photo]').forEach(inp=>{
      if(typeof bindDocPhotoInput!=='function') return;
      bindDocPhotoInput(inp, data=>{ rec[inp.getAttribute('data-order-drv-photo')]=data; done('Снимок добавлен'); });
    });
    document.querySelectorAll('#detail-form [data-order-drv-clear]').forEach(btn=>{
      btn.onclick=()=>{ rec[btn.getAttribute('data-order-drv-clear')]=null; done('Снимок удалён'); };
    });
  };
  bindOrderDriverDocSlots();
  return {detailActions,detailFirmId,refreshDetailDrvWarn};
}
