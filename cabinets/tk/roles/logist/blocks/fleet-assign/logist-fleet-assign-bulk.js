/* АРМАДА logist / fleet-assign — массовое назначение, биржа → свой парк. Фаза 7.4: деление logist-fleet-assign.js, перенос без изменений. */
async function adminBulkAssignSelectedOrders(){
  const sel=ensureAdminOrderSelection();
  const visible=new Set(currentFilteredOrderIds());
  const ids=Object.keys(sel).filter(id=>sel[id] && visible.has(id));
  if(!ids.length){ alert('Отметьте заказы галочкой'); return; }
  const driver=(($('admin-bulk-driver')||{}).value||'').trim();
  const plate=(($('admin-bulk-plate')||{}).value||'').trim();
  if(!driver){ alert('Выберите водителя'); return; }
  if(!plate){ alert('Выберите авто'); return; }
  const orders=ids.map(id=>(state.orders||[]).find(o=>o.id===id)).filter(Boolean);
  const blocked=orders.filter(o=>!orderCanBulkAssign(o));
  const okOrders=orders.filter(o=>orderCanBulkAssign(o));
  if(!okOrders.length){
    alert(blocked.length
      ? 'Ни один выбранный заказ нельзя назначить (закрыт, в работе, чужой или уже у партнёра)'
      : 'Нет заказов для назначения');
    return;
  }
  const myCo=currentOwnCompany();
  const firmId=myCo?myCo.id:(okOrders[0]&&okOrders[0].ownCompanyId);
  if(firmId){
    const drvRec=findDriverRecord(driver, firmId);
    if(typeof confirmIfDriverDocsIncomplete==='function'&&!(await confirmIfDriverDocsIncomplete(drvRec, driver))) return;
  }
  const nums=okOrders.map(o=>o.sequentialNumber).sort((a,b)=>a-b);
  if(!(await armadaAsk(`Назначить ${driver} · ${plate} на ${okOrders.length} заказ(ов)? № ${nums.join(', ')}`))) return;
  let assigned=0;
  const skipped=[];
  for(const o of okOrders){
    const orderFirmId=typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):(myCo&&myCo.id);
    if(!orderFirmId){ skipped.push(o.sequentialNumber); continue; }
    if(typeof adminOrderUsesMyFleet==='function'&&!adminOrderUsesMyFleet(o)){ skipped.push(o.sequentialNumber); continue; }
    const res=await applyOwnFleetAssignment(o, driver, plate, orderFirmId, {skipDocsConfirm:true});
    if(res&&res.ok){
      upsertOrder(o);
      assigned++;
    } else skipped.push(o.sequentialNumber);
  }
  if(assigned){
    okOrders.forEach(o=>{
      if(typeof ensureEtrnForOrder==='function'&&typeof orderTransportDocUsesEtrn==='function'&&orderTransportDocUsesEtrn(o)){
        ensureEtrnForOrder(o, {silent:true});
      }
    });
    if(typeof persistOrderAssignmentImmediate==='function') persistOrderAssignmentImmediate();
    else if(typeof persist==='function') persist();
  }
  let msg=`Назначено: ${assigned} из ${orders.length}`;
  if(blocked.length) msg+=`\nПропущено (статус): ${blocked.map(o=>o.sequentialNumber).join(', ')}`;
  if(skipped.length) msg+=`\nНе назначено: ${skipped.join(', ')}`;
  alert(msg);
  Object.keys(sel).forEach(id=>delete sel[id]);
  renderAdmin();
}
async function assignExchangeToOwn(id){
  const o=state.orders.find(x=>x.id===id);
  if(!o || looksClosedOrder(o) || o.cancelledAt || o.startOdometer!=null){ alert('Нельзя назначить'); renderAdmin(); return; }
  if(!isMyFirmOrder(o) && !adminSuperUiActive()){ alert('Свой парк — только для заказов вашей фирмы. Чужой забирайте кнопкой «Забрать»'); return; }
  const driver=(($('ex-drv-'+id)||{}).value||'').trim();
  const plate=(($('ex-plate-'+id)||{}).value||'').trim();
  if(!driver){ alert('Выберите водителя'); return; }
  if(!plate){ alert('Выберите авто'); return; }
  if(typeof adminOrderUsesMyFleet==='function'&&!adminOrderUsesMyFleet(o)){
    alert('Назначать можно только свой парк на заказы своей фирмы');
    return;
  }
  const firmId=typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):(currentOwnCompany()||{}).id;
  const res=await applyOwnFleetAssignment(o, driver, plate, firmId);
  if(!res.ok){ if(!res.overloadShown) alert(res.message||'Не удалось назначить'); return; }
  commitOwnFleetAssignment(o, {reassign:res.reassign});
  if(typeof closeKanbanAssignModal==='function') closeKanbanAssignModal();
  renderAdmin();
}
