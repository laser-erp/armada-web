/* АРМАДА logist / inbox-kanban — карточка заказа openDetail (фаза 3, шаг A.4) */
function openDetail(id){
  const run=async()=>{
  state.detailId=id;
  if(typeof armadaSuperHydrateOrderIfNeeded==='function') await armadaSuperHydrateOrderIfNeeded(id);
  let o=state.orders.find(x=>x.id===id);
  if(o&&typeof applyOrderSchedule==='function') applyOrderSchedule(o);
  if(!o){
    console.warn('openDetail: заявка не в state после hydrate', id);
    if(typeof armadaDetailContextClear==='function') armadaDetailContextClear();
    show('admin');
    if(typeof renderAdmin==='function') renderAdmin();
    return;
  }
  if(typeof isLogistInboxOrder==='function' && isLogistInboxOrder(o)) markAdminInboxOrdersSeen([o]);
  if(!canAdminSeeOrder(o)){
    if(typeof armadaDetailContextClear==='function') armadaDetailContextClear();
    alert('Чужой заказ — нет доступа'); show('admin'); renderAdmin(); return;
  }
  if(typeof armadaDetailContextSave==='function') armadaDetailContextSave(id); // reload/обновление PWA → та же заявка
  recomputeOrderTimes(ensureOrderTimeStamps(o));
  adminHydrateOrderReqsForDisplay(o);
  if(typeof orderAdvancePrefetch==='function') await orderAdvancePrefetch(o.spaceId);
  if(typeof orderDaySummaryFetch==='function'&&typeof orderServiceDayKey==='function') await orderDaySummaryFetch(orderServiceDayKey(o));
  const m=metrics(o);
  const {readPointsFromDom,renderRouteEditor}=logistOrderDetailRouteEditor(o);
  const ctx=logistOrderDetailFormCtx(o,id,m);
  $('detail-form').innerHTML=logistOrderDetailFormHtml(o,id,ctx);
  logistOrderDetailWire2(o,id,renderRouteEditor,logistOrderDetailWire1(o,id,renderRouteEditor));
  $('detail-save').style.display='';
  $('detail-save').onclick=logistOrderDetailSaveHandler(id,readPointsFromDom);
  if(typeof logistOrderDetailApplyClosedLock==='function') logistOrderDetailApplyClosedLock(o,id); // №193
  if(typeof logistOrderDetailCardsInit==='function') logistOrderDetailCardsInit(o,id); // карточный вид 18.12.2026
  if(typeof logistOrderOverviewCompactInit==='function') logistOrderOverviewCompactInit(); // компактные секции обзора на телефоне 28.12.2026
  if(typeof logistOrderMoneyCompactInit==='function') logistOrderMoneyCompactInit(o,id); // компактные «Деньги/Счёт и акт/Оплаты» на телефоне 28.12.2026
  if(typeof orderPhoneLinksInit==='function') orderPhoneLinksInit(); // телефоны → tel:-ссылки (28.12.2026)
  if(typeof orderPhoneLinksRefresh==='function') orderPhoneLinksRefresh();
  };
  return run();
}
