/* АРМАДА кабинет ТК — экраны логиста после обновления данных (фаза 7.1, перенос из core/sync/sync-core.js без изменений) */
function logistSyncPulledRefresh(ctx){
  const { detailId }=ctx||{};
  if(typeof reconcileAdminSessionAfterSync==='function') reconcileAdminSessionAfterSync();
  else if(typeof restoreAdminSession==='function') restoreAdminSession();
  // Возвращать заявку только если она реально ещё открыта: иначе после ухода в Контрагенты любой sync снова выбрасывает в заявку.
  if(detailId && document.querySelector('#admin-detail.show') && (state.orders||[]).some(o=>o.id===detailId)) openDetail(detailId);
  else if(document.querySelector('#admin-vehicle-card.show') && state._vehicleCardId) openVehicleCard(state._vehicleCardId);
  else if(document.querySelector('#admin-driver-card.show') && state._driverCardId) openDriverCard(state._driverCardId);
  else if(document.querySelector('#admin-catalogs-screen.show')){ if(!logistCatalogsBusy()) logistReopenCatalogsKeepSearch(); }
  else if(document.querySelector('#admin.show')) scheduleAdminRerender();
  if(typeof maybeNotifyAdminInboxUpdates==='function') maybeNotifyAdminInboxUpdates();
}
/** Евгений 18.11: в «Журнале договоров» не печатался поиск и не открывался договор — после каждой синхронизации
 * справочник рисовался заново. Пока человек печатает или открыт редактор/договор — не перерисовываем. */
function logistCatalogsBusy(){
  const scr=document.getElementById('admin-catalogs-screen');
  if(!scr) return false;
  const a=document.activeElement;
  if(a&&scr.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
  if(scr.classList.contains('adm-catalog-editor-open')) return true;
  return ['contract-editor','co-contract-editor'].some(id=>{ const el=document.getElementById(id); return !!(el&&el.offsetParent&&String(el.innerHTML).trim()); });
}
/** Перерисовать справочник, сохранив текст поиска (журнал договоров, контрагенты, машины). */
function logistReopenCatalogsKeepSearch(){
  const ids=['contracts-journal-search','veh-search','cab-cp-search'];
  const keep={}; ids.forEach(id=>{ const el=document.getElementById(id); if(el&&el.value) keep[id]=el.value; });
  openCatalogs();
  Object.keys(keep).forEach(id=>{ const el=document.getElementById(id); if(el){ el.value=keep[id]; el.dispatchEvent(new Event('input',{bubbles:true})); } });
}
if(typeof armadaCoreOn==='function') armadaCoreOn('sync:pulled:admin', logistSyncPulledRefresh);
