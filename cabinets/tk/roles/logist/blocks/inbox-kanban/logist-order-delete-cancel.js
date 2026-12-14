/* Кабинет ТК: удаление и отмена заявок (detachOrderReferences, removeOrdersByIds, deleteOrders, cancelOrder). Фаза 7.3, перенесено без изменений из app.js. */
/** Колонка канбана логиста (одна на заказ). */
/* tenant-guards: canAdminSeeOrder, inbox → core/tenant-guards.js */
/** Снять все связи заказа перед удалением из state.orders. */
function detachOrderReferences(deletedOrders){
  const list=(deletedOrders||[]).filter(o=>o&&o.id);
  if(!list.length) return false;
  const delSet=new Set(list.map(o=>o.id));
  let changed=false;

  if(typeof removeBillingEntriesForOrders==='function'){
    if(removeBillingEntriesForOrders(Array.from(delSet))) changed=true;
  }

  const nums=new Set(list.map(o=>o.sequentialNumber).filter(n=>n!=null));
  const msgRefsDeleted=text=>{
    const t=String(text||'');
    for(const n of nums){
      if(t.includes(`Заказ №${n}`) || t.includes(`№${n} ·`) || t.includes(`№${n}\n`)
        || t.includes(`порядковый номер - ${n}`) || t.includes(`заказ №${n}`)) return true;
    }
    return false;
  };
  const scrubMessages=msgs=>{
    if(!Array.isArray(msgs)) return msgs;
    const next=msgs.filter(m=>!msgRefsDeleted(m.text));
    return next.length===msgs.length?msgs:next;
  };

  list.forEach(d=>{
    const prevWaiting=findOrderAwaitingEmptyAfterLink(d);
    if(prevWaiting && !delSet.has(prevWaiting.id)){
      prevWaiting.linkEmptyAfterToNext=false;
      changed=true;
    }
    (state.orders||[]).forEach(o=>{
      if(!o||delSet.has(o.id)) return;
      if(o.emptyAfterLinkedFromNext && d.emptyKmBefore!=null && o.emptyKmAfter!=null
        && +o.emptyKmAfter===+d.emptyKmBefore
        && (!d.vehiclePlate || o.vehiclePlate===d.vehiclePlate)
        && (!orderAssignedDriverId(d) || orderAssignedDriverId(o)===orderAssignedDriverId(d))){
        o.emptyKmAfter=null;
        o.emptyAfterLinkedFromNext=false;
        o.linkEmptyAfterToNext=false;
        changed=true;
      }
    });
  });

  const cleanShift=s=>{
    if(!s) return;
    if(s.pendingEmptyAfterOrderId && delSet.has(s.pendingEmptyAfterOrderId)){
      s.pendingEmptyAfterOrderId=null;
      changed=true;
    }
    if(Array.isArray(s.orders) && s.orders.some(o=>o&&delSet.has(o.id))){
      s.orders=s.orders.filter(o=>!o||!delSet.has(o.id));
      changed=true;
    }
    if(Array.isArray(s.messages)){
      const next=scrubMessages(s.messages);
      if(next!==s.messages){ s.messages=next; changed=true; }
    }
  };
  (state.shifts||[]).forEach(cleanShift);
  if(state.shift) cleanShift(state.shift);

  if(state.messages){
    const next=scrubMessages(state.messages);
    if(next!==state.messages){ state.messages=next; changed=true; }
  }

  if(state.draft && state.draft.closingOrderId && delSet.has(state.draft.closingOrderId)){
    delete state.draft.closingOrderId;
    changed=true;
  }
  if(state.orderStep && state.orderStep!=='idle'){
    const pinned=state.draft&&state.draft.closingOrderId;
    const live=inProgressOrder();
    const stepOrder=pinned?orderById(pinned):live;
    if(!stepOrder || delSet.has(stepOrder.id)){
      if(['closingOdometer','fuelPrice','fuelAmount','askRefuel','closeShiftStaysLoaded','closeShiftParking'].includes(state.orderStep)){
        state.orderStep='idle';
        changed=true;
      }
    }
  }

  if(typeof clearAdminUiForDeletedOrders==='function'){
    clearAdminUiForDeletedOrders(Array.from(delSet));
  }

  if(Array.isArray(state.invoices)){
    const invBefore=state.invoices.length;
    state.invoices=state.invoices.filter(inv=>!inv||!inv.orderId||!delSet.has(inv.orderId));
    if(state.invoices.length!==invBefore) changed=true;
  }

  return changed;
}
/* detachOrderReferences → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-delete-cancel.js (фаза 7.3) */
function removeOrdersByIds(ids){
  const delSet=new Set((ids||[]).filter(Boolean));
  if(!delSet.size) return 0;
  const deletedOrders=(state.orders||[]).filter(o=>o&&delSet.has(o.id));
  detachOrderReferences(deletedOrders);
  delSet.forEach(id=>rememberDeletedOrderId(id));
  state.orders=(state.orders||[]).filter(x=>!delSet.has(x.id));
  (state.shifts||[]).forEach(s=>{
    if(Array.isArray(s.orders)) s.orders=s.orders.filter(x=>!delSet.has(x.id));
  });
  if(state.shift && Array.isArray(state.shift.orders)){
    state.shift.orders=state.shift.orders.filter(x=>!delSet.has(x.id));
  }
  return deletedOrders.length;
}
/* removeOrdersByIds → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-delete-cancel.js (фаза 7.3) */
/** Удалить заказы (включая закрытые). № в документах не сжимаем; следующий новый = state.seq+1. */
function deleteOrders(ids){
  const list=Array.isArray(ids)?ids.filter(Boolean):[];
  if(!list.length) return {ok:false, deleted:0, message:'Ничего не выбрано'};
  const toDelete=[];
  const denied=[];
  list.forEach(id=>{
    const o=(state.orders||[]).find(x=>x.id===id);
    if(!o) return;
    if(currentAdmin && !canAdminSeeOrder(o)){
      denied.push(o.sequentialNumber);
      return;
    }
    toDelete.push(o);
  });
  if(denied.length) alert('Нет доступа к заказам № '+denied.join(', №'));
  if(!toDelete.length) return {ok:false, deleted:0, message:'Нет заказов для удаления'};
  const deleted=removeOrdersByIds(toDelete.map(o=>o.id));
  bumpDataEpoch('deleteOrders');
  persist();
  return {ok:true, deleted, nextNumber:(Number(state.seq)||0)+1};
}
/* deleteOrders → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-delete-cancel.js (фаза 7.3) */
/** №186: удалить заказы на сервере (DELETE /admin/orders/:id). Возвращает id, которые сервер удалил (или их там уже нет). */
async function deleteAdminOrdersOnServer(ids){
  const done=[]; const failed=[];
  for(const id of (ids||[])){
    try{
      const res=await fetchArmadaApi(`/admin/orders/${encodeURIComponent(id)}`, {
        // тело {} обязательно: заголовок JSON без тела Fastify отклоняет 400 (уборка 09.11 23:28: 260 × 400)
        method:'DELETE', headers:armadaApiJsonHeadersForWrite(), body:'{}',
      }, typeof PATCH_TIMEOUT_MS!=='undefined'?PATCH_TIMEOUT_MS:15000, true);
      const data=await res.json().catch(()=>({}));
      if(res.ok&&data&&data.ok){
        done.push(id);
        if(data.dataEpoch!=null&&Number(data.dataEpoch)>(Number(state.dataEpoch)||0)) state.dataEpoch=Number(data.dataEpoch);
      }else failed.push({ id, status:res.status, error:data&&data.error });
    }catch(err){ failed.push({ id, status:0, error:'network' }); }
  }
  if(failed.length) console.warn('deleteAdminOrdersOnServer', failed);
  return { done, failed };
}
async function cancelOrder(id, reason){
  const o=state.orders.find(x=>x.id===id); if(!o) return false;
  if(typeof abortQueuedStatePush==='function') abortQueuedStatePush();
  if(currentAdmin && !canAdminSeeOrder(o)){ alert('Чужой заказ — нет доступа'); return false; }
  if(o.closedAt && !orderCancelled(o)){ alert('Заказ уже закрыт — используйте «Удалить выбранные»'); return false; }
  if(o.startOdometer!=null && !orderCancelled(o)){
    if(!(await armadaAsk('Заказ уже в работе. Точно отменить?'))) return false;
  }
  const actor=typeof currentAdminCancelActor==='function'?currentAdminCancelActor():null;
  applyOrderCancellation(o,{reason, cancelledBy:actor});
  if(typeof relinkShiftOrderRefs==='function') relinkShiftOrderRefs();
  // Не removeOrdersByIds / detachOrderReferences: billing, счета, чат и № других заказов не трогаем.
  bumpDataEpoch('cancelOrder');
  if(typeof currentAdmin!=='undefined'&&currentAdmin&&typeof persistAdminOrderImmediate==='function'){
    const r=await persistAdminOrderImmediate(o, { isNew:false });
    if(typeof persistLocalOnly==='function') persistLocalOnly();
    if(!r||!r.ok){
      console.warn('cancel order push', r&&r.message?r.message:r);
      return false;
    }
    return true;
  }
  persist();
  return true;
}
