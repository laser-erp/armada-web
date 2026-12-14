/* Функции из app.js (armadaNotifyActive, armadaRequestNotifyPermission, armadaShowNotification, driverNotifyWanted …) — перенесено без изменений, фаза 7.4. Грузится ДО app.js. */
function armadaNotifyActive(role){
  if(!armadaNotifySupported()) return false;
  if(Notification.permission!=='granted') return false;
  return notifyRoleWanted(role||'driver');
}
async function armadaRequestNotifyPermission(role){
  if(!armadaNotifySupported()) return false;
  let perm=Notification.permission;
  if(perm!=='granted'){
    try{ perm=await Notification.requestPermission(); }catch(_){ perm='denied'; }
  }
  const ok=perm==='granted';
  setNotifyRoleWanted(role||'driver', ok);
  return ok;
}
function armadaShowNotification(title, body, tag, role){
  const r=role||'driver';
  if(r==='driver' && !DRIVER) return;
  if(r==='customer' && typeof currentCustomer!=='undefined' && !currentCustomer) return;
  if(r==='admin' && typeof currentAdmin!=='undefined' && !currentAdmin) return;
  if(!armadaNotifyActive(r)) return;
  const now=Date.now();
  const key=tag||'armada';
  const prev=armadaNotifyLastAt[key]||0;
  if(now-prev<12*60*1000) return;
  armadaNotifyLastAt[key]=now;
  const opts={body:body||'', tag:key, renotify:true, icon:'./icons/icon-192.png', badge:'./icons/icon-192.png'};
  if(navigator.serviceWorker){
    navigator.serviceWorker.ready.then(reg=>reg.showNotification(title, opts)).catch(()=>{
      try{ new Notification(title, opts); }catch(_){}
    });
  } else {
    try{ new Notification(title, opts); }catch(_){}
  }
}
function driverNotifyWanted(){
  try{ return localStorage.getItem(DRIVER_NOTIFY_KEY)==='1'; }catch(_){ return false; }
}
function setDriverNotifyWanted(on){
  try{ localStorage.setItem(DRIVER_NOTIFY_KEY, on?'1':'0'); }catch(_){}
}
function driverNotifySupported(){
  // На HTTP / в обычном Safari iOS Notification часто отсутствует
  return typeof Notification!=='undefined' && !!window.isSecureContext;
}
function driverNotifyActive(){
  return driverNotifySupported() && Notification.permission==='granted' && driverNotifyWanted();
}
/* enableDriverNotifications → cabinets/driver-employee/blocks/driver-shift-nudge-eto.js (фаза 7.3) */
function driverNotify(title, body, tag){
  armadaShowNotification(title, body, tag, 'driver');
}
/* migrateEtoFromMessages, dayTotal, dayTotalAdminHint … → core/app/app-migrate-eto-from-messages.js (фаза 7.4) */
/** Подтянуть end/close из чата смены («Заказ №N закрыт», «Одометр окончания»). */
/* hydrateOrdersFromMessages, isCreateFlowStep, isAssignedFlowStep … → core/app/app-hydrate-orders-from-messages.js (фаза 7.4) */
/* healAllOrders, kmParkingToEnd, tripKmForFuel … → core/app/app-heal-all-orders.js (фаза 7.4) */
/**
 * Тариф клиенту:
 * — мин. N ч работы + 1 ч подачи (пакет = обычно 5 ч);
 * — нулевой до заказа: если > лимита км (20) ИЛИ его ₽ > стоимости 1 ч подачи → +ещё 1 ч подачи;
 * — в пакет входит M км (груз + нулевой после); свыше — ₽/км;
 * — часы/км сверх пакета плюсуем по факту; ночное хранение сверху.
 */
/* calculateClientTariff, applyClientTariff, applyPerKmCash … → core/app/app-calculate-client-tariff.js (фаза 7.4) */

function updateSyncHint(){
  const el=$('sync-hint'); if(!el) return;
  // На экране входа не шумим: текст только если реально нет связи
  if(syncStatus==='error'){
    el.textContent='Нет связи с сервером';
    el.style.display='';
  } else {
    el.textContent='';
    el.style.display='none';
  }
  updateDriverNetHint();
}
function adminRecordForDriverNav(){
  if(!currentAdmin) return null;
  return (state.admins||[]).find(a=>a.id===currentAdmin.id)||null;
}
function adminDriverMirrorStatus(){
  if(typeof ownerDriverMirrorStatusForAdmin!=='function') return {rec:null, reason:'no_admin'};
  return ownerDriverMirrorStatusForAdmin(adminRecordForDriverNav());
}
/** Этап 2.7: переход логиста/супера в кабинет собственника из /a/ отключён — только /o/. */
function syncAdminAsDriverNav(){
  const btn=$('admin-as-driver');
  if(!btn) return;
  btn.hidden=true;
  btn.style.display='none';
  btn.setAttribute('aria-hidden','true');
}
/** Legacy: раньше открывал /v/ по зеркалу админа; с 2.7 — no-op. */
async function openAdminOwnerDriverCabinet(){
  return;
}
function wireShellHandlers(){
  $('admin-as-driver')&&($('admin-as-driver').onclick=()=>{ openAdminOwnerDriverCabinet(); });
  if(typeof loginDriver==='function') wireDriverLoginHandlers();
  $('btn-home')&&typeof showDriverHome==='function'&&($('btn-home').onclick=showDriverHome);
  $('btn-eto')&&typeof showEto==='function'&&($('btn-eto').onclick=showEto);
  $('pin-back')&&typeof backFromEntryLogin==='function'&&($('pin-back').onclick=()=>backFromEntryLogin());
  if(typeof loginAdmin==='function'){
    $('pin-ok')&&($('pin-ok').onclick=loginAdmin);
    $('pin-input')&&($('pin-input').onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); loginAdmin(); } });
  }
  $('admin-exit')&&typeof logoutAdmin==='function'&&($('admin-exit').onclick=async()=>{
    if(typeof armadaClearLocalOrdersCache==='function') armadaClearLocalOrdersCache('admin-logout');
    await logoutAdmin();
  });
  $('admin-help')&&($('admin-help').onclick=()=>{
    if(window.ArmadaOnboarding&&typeof ArmadaOnboarding.openRoleHelpMenu==='function') ArmadaOnboarding.openRoleHelpMenu('admin');
    else window.open('help.html?role=admin','_blank','noopener');
  });
  $('admin-catalogs')&&typeof setAdminNav==='function'&&($('admin-catalogs').onclick=()=>setAdminNav('catalogs'));
  $('admin-activity')&&typeof setAdminNav==='function'&&($('admin-activity').onclick=()=>setAdminNav('activity'));
  $('admin-billing')&&typeof setAdminNav==='function'&&($('admin-billing').onclick=()=>setAdminNav('billing'));
  if(typeof closeAdminSidebar==='function' && typeof openAdminSidebar==='function'){
    $('admin-menu-toggle')&&($('admin-menu-toggle').onclick=()=>{
      const sb=$('admin-sidebar');
      if(sb && sb.classList.contains('open')) closeAdminSidebar();
      else openAdminSidebar();
    });
    $('admin-sidebar-backdrop')&&($('admin-sidebar-backdrop').onclick=closeAdminSidebar);
  }
  $('admin-cabinet-settings-btn')&&($('admin-cabinet-settings-btn').onclick=()=>{
    if(typeof openCabinetSettings==='function') openCabinetSettings('hub');
  });
  $('admin-notify-toggle')&&($('admin-notify-toggle').onclick=async()=>{
    if(typeof adminNotifyActive==='function' && adminNotifyActive()){
      if(typeof setAdminNotifyWanted==='function') setAdminNotifyWanted(false);
      if(typeof syncAdminNotifyToggle==='function') syncAdminNotifyToggle();
      return;
    }
    if(typeof enableAdminNotifications==='function') await enableAdminNotifications();
  });
  if(typeof setAdminNav==='function'){
    document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b=>{
      b.onclick=()=>setAdminNav(b.dataset.nav);
    });
    document.querySelectorAll('#admin-park-ex [data-park-ex]').forEach(b=>{
      b.onclick=()=>setAdminNav(b.dataset.parkEx==='exchange'?'exchange':'orders');
    });
  }
  if(typeof updateAdminChrome==='function') updateAdminChrome();
  if(typeof showCabinet==='function') $('btn-cabinet')&&($('btn-cabinet').onclick=showCabinet);
  if(typeof showOrders==='function') $('btn-orders')&&($('btn-orders').onclick=showOrders);
  if(typeof showShifts==='function') $('btn-shifts')&&($('btn-shifts').onclick=showShifts);
  if(typeof hideDriverPanels==='function'){
    document.querySelectorAll('.back-driver').forEach(b=>{
      b.onclick=(e)=>{ e.preventDefault(); e.stopPropagation(); hideDriverPanels(); };
    });
  }
  if(typeof renderAdmin==='function'){
    document.querySelectorAll('#admin-filters button').forEach(b=>b.onclick=()=>{
      state.adminFilter=b.dataset.filter;
      document.querySelectorAll('#admin-filters button').forEach(x=>x.classList.toggle('on', x===b));
      if(b.dataset.filter==='inbox' && typeof markAllAdminInboxSeen==='function') markAllAdminInboxSeen();
      if(b.dataset.filter==='overdue' && typeof setAdminOrdersView==='function') setAdminOrdersView('list');
      renderAdmin();
    });
  }
  if(typeof bindAdminCreate==='function') bindAdminCreate();
}
