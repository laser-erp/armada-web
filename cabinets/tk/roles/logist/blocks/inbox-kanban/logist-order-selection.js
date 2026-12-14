/* Выбор и удаление заявок в списке логиста — перенесено из admin.js без изменений, фаза 7.4. */
function ensureAdminOrderSelection(){
  if(!state.adminSelectedOrderIds || typeof state.adminSelectedOrderIds!=='object'){
    state.adminSelectedOrderIds={};
  }
  return state.adminSelectedOrderIds;
}
function currentFilteredOrderIds(){
  return filteredOrders().map(o=>o.id).filter(Boolean);
}
function pruneAdminOrderSelection(visibleIds){
  const sel=ensureAdminOrderSelection();
  const vis=new Set(visibleIds||[]);
  Object.keys(sel).forEach(id=>{
    if(!vis.has(id)) delete sel[id];
  });
}
function adminOrderPickCount(){
  const sel=ensureAdminOrderSelection();
  const visible=new Set(currentFilteredOrderIds());
  return Object.keys(sel).filter(id=>sel[id] && visible.has(id)).length;
}
function adminOrderPickHtml(o){
  const sel=ensureAdminOrderSelection();
  const on=!!sel[o.id];
  return `<label class="order-pick" title="Выбрать для массовых операций" onclick="event.stopPropagation()">
    <input type="checkbox" class="admin-order-pick" data-id="${esc(o.id)}"${on?' checked':''} />
  </label>`;
}
/* logist-fleet-assign: adminFleetVehicleAssignHintsHtml … adminBulkAssignSelectedOrders → cabinets/.../logist-fleet-assign.js */
function adminOrdersBulkBarHtml(){
  const n=adminOrderPickCount();
  const myCo=currentOwnCompany();
  const firmId=myCo?myCo.id:'';
  const drvList=firmId?fleetDriversForCompany(firmId):[];
  const vehList=firmId?fleetVehiclesForCompany(firmId):[];
  const showAssign=!!firmId && drvList.length && vehList.length;
  const drvOpts=drvList.map(d=>`<option value="${esc(d.name)}">${esc(d.name)}</option>`).join('');
  const plateOpts=vehList.map(v=>`<option value="${esc(v.plate)}">${esc(v.plate)}</option>`).join('');
  return `<div class="admin-bulk-bar" id="admin-orders-bulk" aria-hidden="true">
    <label class="bulk-pick-all"><input type="checkbox" id="admin-orders-select-page" /> На экране</label>
    ${showAssign?`<div class="bulk-assign-group">
      <select id="admin-bulk-driver" title="Водитель">${drvOpts||'<option value="">— водитель —</option>'}</select>
      <select id="admin-bulk-plate" title="ТС">${plateOpts||'<option value="">— авто —</option>'}</select>
      <button type="button" class="primary" id="admin-orders-assign-selected"${n?'':' disabled'}>Назначить (${n})</button>
    </div>`:''}
    <button type="button" class="secondary" id="admin-orders-delete-selected"${n?'':' disabled'}>Удалить (${n})</button>
    <span class="hint">${showAssign?'Массовое назначение — только свои заказы до выезда. ':''}Удаление — заказ, смена, биржа, документы</span>
  </div>`;
}
function updateAdminOrderPickUi(){
  const n=adminOrderPickCount();
  const delBtn=$('admin-orders-delete-selected');
  if(delBtn){
    delBtn.disabled=!n;
    delBtn.textContent=`Удалить (${n})`;
  }
  const assignBtn=$('admin-orders-assign-selected');
  if(assignBtn){
    assignBtn.disabled=!n;
    assignBtn.textContent=`Назначить (${n})`;
  }
  document.querySelectorAll('#admin-list .admin-bulk-bar').forEach(bar=>{
    bar.classList.toggle('admin-bulk-bar--open', n>0);
    bar.setAttribute('aria-hidden', n>0?'false':'true');
  });
  const shell=$('admin');
  if(shell) shell.classList.toggle('adm-bulk-bar-open', n>0);
}
function wireAdminOrderDeleteUi(visibleOrders){
  const sel=ensureAdminOrderSelection();
  const ids=(visibleOrders||[]).map(o=>o.id).filter(Boolean);
  document.querySelectorAll('#admin-list .admin-order-pick').forEach(inp=>{
    inp.onchange=()=>{
      if(inp.checked) sel[inp.dataset.id]=true;
      else delete sel[inp.dataset.id];
      updateAdminOrderPickUi();
      const allPage=$('admin-orders-select-page');
      if(allPage) allPage.checked=ids.length>0 && ids.every(id=>sel[id]);
    };
  });
  const allPage=$('admin-orders-select-page');
  if(allPage){
    allPage.checked=ids.length>0 && ids.every(id=>sel[id]);
    allPage.onchange=()=>{
      ids.forEach(id=>{
        if(allPage.checked) sel[id]=true;
        else delete sel[id];
      });
      document.querySelectorAll('#admin-list .admin-order-pick').forEach(inp=>{
        inp.checked=!!sel[inp.dataset.id];
      });
      updateAdminOrderPickUi();
    };
  }
  const delBtn=$('admin-orders-delete-selected');
  if(delBtn) delBtn.onclick=()=>adminDeleteSelectedOrders();
  const assignBtn=$('admin-orders-assign-selected');
  if(assignBtn) assignBtn.onclick=()=>adminBulkAssignSelectedOrders();
}
async function adminDeleteSelectedOrders(){
  const sel=ensureAdminOrderSelection();
  const visible=new Set(currentFilteredOrderIds());
  const ids=Object.keys(sel).filter(id=>sel[id] && visible.has(id));
  if(!ids.length){ alert('Отметьте заказы галочкой'); return; }
  const orders=ids.map(id=>(state.orders||[]).find(o=>o.id===id)).filter(Boolean);
  const nums=orders.map(o=>o.sequentialNumber).sort((a,b)=>a-b);
  const inProg=orders.filter(o=>o.startOdometer!=null && !looksClosedOrder(o) && !o.cancelledAt);
  let msg=`Удалить ${orders.length} заказ(ов)? № ${nums.join(', ')}`;
  if(inProg.length) msg+=`\n\n${inProg.length} в работе — у водителя может сбиться шаг в чате.`;
  msg+='\n\nУдалятся все связи (смена, биржа, документы, комиссия). Номера снова доступны для новых заказов.';
  if(!(await armadaAsk(msg))) return;
  if(inProg.length && !(await armadaAsk('Заказы в работе — точно удалить?'))) return;
  // №186: сначала сервер — иначе после входа заново заказы возвращаются; у себя убираем только подтверждённые.
  let delIds=ids; let srvFailed=[];
  if(typeof currentAdmin!=='undefined'&&currentAdmin&&typeof fetchArmadaApi==='function'&&typeof deleteAdminOrdersOnServer==='function'){
    const srv=await deleteAdminOrdersOnServer(ids);
    delIds=srv.done; srvFailed=srv.failed;
  }
  const failNums=srvFailed.map(f=>{ const o=orders.find(x=>x.id===f.id); return o?o.sequentialNumber:f.id; });
  const failMsg=failNums.length?`\n\nНе удалось удалить на сервере № ${failNums.join(', ')}${srvFailed.some(f=>f.status===403)?' (чужой кабинет — только отменить)':''}. Они остались.`:'';
  if(!delIds.length){ alert('Не удалось удалить.'+failMsg); renderAdmin(); return; }
  const res=deleteOrders(delIds);
  if(!res.ok){ alert((res.message||'Не удалось удалить')+failMsg); return; }
  Object.keys(sel).forEach(id=>delete sel[id]);
  alert(`Удалено: ${res.deleted}. Следующий новый заказ — № ${res.nextNumber}.`+failMsg);
  renderAdmin();
}
