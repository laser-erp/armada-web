/* АРМАДА кабинет заказчика — портал после обновления данных (фаза 7.1, перенос из core/sync/sync-core.js без изменений) */
function customerSyncPulledRefresh(){
  if(typeof restoreCustomerSession==='function') restoreCustomerSession();
  if(typeof renderCustomerPortal==='function') renderCustomerPortal();
  if(typeof maybeNotifyCustomerOrderUpdates==='function') maybeNotifyCustomerOrderUpdates();
}
if(typeof armadaCoreOn==='function') armadaCoreOn('sync:pulled:customer', customerSyncPulledRefresh);
