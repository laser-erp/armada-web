/* АРМАДА logist / inbox-kanban — клики списка и канбана (фаза 3, шаг A.3) */
function wireAdminOrderListActions(orders){
  wireFleetAssignFillButtons($('admin-list')||document);
  document.querySelectorAll('#admin-list .open-rates').forEach(b=>b.onclick=(e)=>{ e.stopPropagation(); openDetail(b.dataset.id); });
  document.querySelectorAll('#admin-list .copy-order').forEach(b=>b.onclick=(e)=>{
    e.stopPropagation();
    openAdminCreateScreen({ fromOrderId:b.dataset.id });
  });
  document.querySelectorAll('#admin-list .go-exchange').forEach(b=>b.onclick=(e)=>{
    e.stopPropagation();
    setAdminNav('exchange');
  });
  document.querySelectorAll('#admin-list .pub-exchange').forEach(b=>b.onclick=(e)=>{
    e.stopPropagation();
    publishToExchange(b.dataset.id);
  });
  document.querySelectorAll('#admin-list .in-book-ok').forEach(b=>b.onclick=(e)=>{
    e.stopPropagation();
    confirmOrderBooking(b.dataset.id);
  });
  document.querySelectorAll('#admin-list .in-book-no').forEach(b=>b.onclick=(e)=>{
    e.stopPropagation();
    rejectOrderBooking(b.dataset.id);
  });
  document.querySelectorAll('#admin-list .ret-exchange').forEach(b=>b.onclick=(e)=>{
    e.stopPropagation();
    returnOrderToExchange(b.dataset.id);
  });
  document.querySelectorAll('#admin-list .cancel-order').forEach(b=>b.onclick=async (e)=>{
    e.stopPropagation();
    if(!(await armadaAsk('Отменить этот заказ? Он пропадёт из «Назначен» / «В работе».'))) return;
    const reason=typeof promptOrderCancelReason==='function'?await promptOrderCancelReason('Отменён из списка'):'Отменён из списка';
    if(reason==null) return;
    if(await cancelOrder(b.dataset.id, reason)) renderAdmin();
  });
  document.querySelectorAll('#admin-list .kanban-card[data-order-card]').forEach(card=>{
    card.onclick=e=>{
      if(e.target.closest('button,summary,details,.kanban-card-menu-panel,.kanban-dim-warn')) return;
      openDetail(card.dataset.orderCard);
    };
  });
  document.querySelectorAll('#admin-list .park-list-row[data-order-card]').forEach(row=>{
    row.onclick=e=>{
      if(e.target.closest('button,input,.admin-order-pick')) return;
      openDetail(row.dataset.orderCard);
    };
    row.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openDetail(row.dataset.orderCard); }
    };
  });
  document.querySelectorAll('#admin-list .kanban-mob-tab').forEach(tab=>{
    tab.onclick=e=>{
      e.stopPropagation();
      state.adminKanbanMobileCol=tab.dataset.kanbanTab;
      renderAdmin();
    };
  });
  document.querySelectorAll('#admin-list .kanban-card-menu summary').forEach(s=>{
    s.onclick=e=>e.stopPropagation();
  });
  document.querySelectorAll('#admin-list .kanban-card-menu-panel').forEach(p=>{
    p.onclick=e=>e.stopPropagation();
  });
  const closedMore=$('admin-list')&&$('admin-list').querySelector('.kanban-closed-more');
  if(closedMore){
    closedMore.onclick=e=>{
      e.stopPropagation();
      state.adminKanbanClosedExpanded=true;
      renderAdmin();
    };
  }
  wireAdminOrderDeleteUi(orders||[]);
  if(typeof wireAdminOrderEtrnCardButtons==='function') wireAdminOrderEtrnCardButtons($('admin-list'));
}
