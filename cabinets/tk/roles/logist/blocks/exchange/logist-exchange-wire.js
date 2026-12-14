/* АРМАДА logist / exchange — клики доски биржи (фаза 3 C.2) */
function wireAdminExchangeBoard(orders){
  document.querySelectorAll('#admin-list .ex-assign').forEach(b=>b.onclick=()=>assignExchangeToOwn(b.dataset.id));
  document.querySelectorAll('#admin-list .ex-unpub').forEach(b=>b.onclick=()=>unpublishFromExchange(b.dataset.id));
  document.querySelectorAll('#admin-list .ex-claim').forEach(b=>b.onclick=()=>openClaimExchange(b.dataset.id));
  document.querySelectorAll('#admin-list .open-rates').forEach(b=>b.onclick=(e)=>{ e.stopPropagation(); openDetail(b.dataset.id); });
  wireFleetAssignFillButtons($('admin-list')||document);
  wireAdminOrderDeleteUi(orders);
}
