/* АРМАДА customer-portal — уведомления заказчика, список заказов, повтор заказа (данные). Фаза 7.4: деление customer-portal-part04.js, перенос без изменений. */
function saveCustomerOrderSeen(map){
  try{ localStorage.setItem(CUSTOMER_ORDER_SEEN_KEY, JSON.stringify(map||{})); }catch(_){}
}
function customerNotifyWanted(){
  try{ return localStorage.getItem(CUSTOMER_NOTIFY_KEY)==='1'; }catch(_){ return false; }
}
function setCustomerNotifyWanted(on){
  try{ localStorage.setItem(CUSTOMER_NOTIFY_KEY, on?'1':'0'); }catch(_){}
}
function customerNotifyActive(){
  return typeof armadaNotifyActive==='function' && armadaNotifyActive('customer');
}
async function enableCustomerNotifications(){
  if(typeof armadaRequestNotifyPermission!=='function'){
    alert('Уведомления недоступны'); return false;
  }
  const ok=await armadaRequestNotifyPermission('customer');
  if(!ok) alert('Разрешите уведомления в настройках браузера');
  const btn=$('cust-notify-toggle');
  if(btn){
    // 17.12: в едином каркасе кнопка — иконка; не затираем её textContent, обновляем подпись/aria
    const nOn=customerNotifyActive();
    const nTxt=nOn?'Уведомления: вкл':'Уведомления: выкл';
    const nLbl=btn.querySelector('.cust-notify-txt');
    if(nLbl) nLbl.textContent=nTxt; else btn.textContent=nTxt;
    btn.setAttribute('aria-label', nTxt);
    btn.title=nTxt;
    btn.classList.toggle('on', nOn);
  }
  return ok;
}
function maybeNotifyCustomerOrderUpdates(){
  if(!currentCustomer) return;
  const orders=customerOrders().slice(0,30);
  const seen=loadCustomerOrderSeen();
  const msgs=[];
  orders.forEach(o=>{
    if(!o||!o.id) return;
    const tag=customerOrderStatusTag(o);
    const prev=seen[o.id];
    if(prev && prev!==tag){
      msgs.push(customerOrderNotifyLine(o, prev));
    }
    seen[o.id]=tag;
  });
  saveCustomerOrderSeen(seen);
  if(!msgs.length) return;
  const body=msgs.slice(0,3).join(' · ');
  if(typeof armadaShowNotification==='function'){
    armadaShowNotification('АРМАДА · статус заявки', body, 'cust-status', 'customer');
  }
}
function customerOrders(){
  if(!currentCustomer||!String(currentCustomer.companyId||'').trim()) return [];
  const dead=typeof deletedOrderIdSet==='function'?deletedOrderIdSet():new Set();
  const co=typeof resolveCustomerPortalCompany==='function'?resolveCustomerPortalCompany()
    :(typeof currentPortalCompany==='function'?currentPortalCompany()
    :(typeof findCompanyById==='function'?findCompanyById(currentCustomer.companyId):null)
    ||{id:currentCustomer.companyId, name:currentCustomer.name||'', inn:currentCustomer.inn||''});
  return (state.orders||[]).filter(o=>{
    if(!o || dead.has(o.id)) return false;
    if(typeof orderBelongsToPortalCompany==='function') return orderBelongsToPortalCompany(o, co);
    return !!(o.customerId && o.customerId===currentCustomer.companyId);
  }).sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
}
function customerOrderRepeatable(o){
  return !!(o && (o.cancelledAt || (typeof looksClosedOrder==='function' && looksClosedOrder(o))));
}
function customerOrdersInWork(){
  return customerOrders().some(o=>{
    if(!o || o.cancelledAt) return false;
    if(typeof looksClosedOrder==='function' && looksClosedOrder(o)) return false;
    return true;
  });
}
function customerLastRepeatableOrder(){
  return customerOrders().find(o=>customerOrderRepeatable(o))||null;
}
function customerRepeatWeightFromSource(src){
  if(!src) return { value:'', unit:'t' };
  const tons=src.reqPayloadTons!=null&&src.reqPayloadTons!==''?+src.reqPayloadTons:NaN;
  if(tons>0) return { value:String(tons), unit:'t' };
  const kg=src.cargoWeightKg!=null&&src.cargoWeightKg!==''?+src.cargoWeightKg:NaN;
  if(kg>0){
    if(kg>=1000) return { value:String(Math.round(kg/100)/10), unit:'t' };
    return { value:String(Math.round(kg)), unit:'kg' };
  }
  return { value:'', unit:'t' };
}
function customerClearRepeatPricingFields(){
  const dateEl=$('cust-vehicle-date');
  const timeEl=$('cust-vehicle-time');
  if(dateEl) dateEl.value='';
  if(timeEl) timeEl.value='';
  customerVehicleDateCal.from=null;
  ['cust-price','cust-trip-price','cust-book-plate'].forEach(id=>{
    const el=$(id);
    if(!el) return;
    el.value='';
    if(id==='cust-price') delete el.dataset.auto;
  });
}
