/* Кабинет ТК (admin): adminInboxOrders, adminInboxOrderTag, loadAdminInboxSeen … — перенесено из admin.js без изменений, фаза 7.4. */
function adminInboxOrders(){
  if(typeof canAdminSeeOrder!=='function'||typeof matchesOwnerFilter!=='function'||typeof isLogistInboxOrder!=='function') return [];
  return (state.orders||[]).filter(o=>o&&canAdminSeeOrder(o)&&matchesOwnerFilter(o)
    && isLogistInboxOrder(o));
}
function adminInboxOrderTag(o){
  if(!o) return '';
  return `${o.id}|${o.createdAt||''}|${o.bookStatus||''}|${o.bookConfirmedAt||''}|${o.priceForClient||''}|${o.customerSubmitted?'1':'0'}`;
}
function loadAdminInboxSeen(){
  const adminId=currentAdmin&&currentAdmin.id;
  if(!adminId) return {};
  try{
    const all=JSON.parse(localStorage.getItem(ADMIN_INBOX_SEEN_KEY)||'{}');
    return all[adminId]||{};
  }catch(_){ return {}; }
}
function saveAdminInboxSeen(map){
  const adminId=currentAdmin&&currentAdmin.id;
  if(!adminId) return;
  try{
    const all=JSON.parse(localStorage.getItem(ADMIN_INBOX_SEEN_KEY)||'{}');
    all[adminId]=map||{};
    localStorage.setItem(ADMIN_INBOX_SEEN_KEY, JSON.stringify(all));
  }catch(_){}
}
function adminInboxUnreadOrders(){
  const seen=loadAdminInboxSeen();
  return adminInboxOrders().filter(o=>seen[o.id]!==adminInboxOrderTag(o));
}
function adminInboxUnreadCount(){
  return adminInboxUnreadOrders().length;
}
function markAdminInboxOrdersSeen(orders){
  const seen=loadAdminInboxSeen();
  (orders||[]).forEach(o=>{ if(o&&o.id) seen[o.id]=adminInboxOrderTag(o); });
  saveAdminInboxSeen(seen);
  updateAdminInboxBadge();
  updateAdminInboxBanner();
}
function markAllAdminInboxSeen(){
  markAdminInboxOrdersSeen(adminInboxOrders());
}
function seedAdminInboxNotifySnapshot(){
  const snap={};
  adminInboxOrders().forEach(o=>{ if(o&&o.id) snap[o.id]=adminInboxOrderTag(o); });
  adminInboxNotifySnapshot=snap;
}
function adminNotifyWanted(){
  try{ return localStorage.getItem(ADMIN_NOTIFY_KEY)==='1'; }catch(_){ return false; }
}
function setAdminNotifyWanted(on){
  try{ localStorage.setItem(ADMIN_NOTIFY_KEY, on?'1':'0'); }catch(_){}
}
function adminNotifyActive(){
  return typeof armadaNotifyActive==='function' && armadaNotifyActive('admin');
}
async function enableAdminNotifications(){
  if(typeof armadaRequestNotifyPermission!=='function'){
    alert('Уведомления недоступны'); return false;
  }
  const ok=await armadaRequestNotifyPermission('admin');
  if(ok) setAdminNotifyWanted(true);
  else alert('Разрешите уведомления в настройках браузера');
  syncAdminNotifyToggle();
  return ok;
}
function syncAdminNotifyToggle(){
  const btn=$('admin-notify-toggle');
  if(!btn) return;
  const on=adminNotifyActive();
  btn.classList.toggle('on', on);
  btn.title=on?'Уведомления о входящих: вкл':'Включить уведомления о входящих заявках';
}
function updateAdminEtrnSignBadge(){
  const pool=(typeof canAdminSeeOrder==='function'&&typeof matchesOwnerFilter==='function')
    ? allOrders().filter(o=>canAdminSeeOrder(o) && matchesOwnerFilter(o) && !o.cancelledAt && !(o.closedAt && o.cancelReason))
    : [];
  const nSign=typeof adminEtrnSignPendingCount==='function'?adminEtrnSignPendingCount(pool):0;
  const nT1=typeof adminEtrnWaitCustomerCount==='function'?adminEtrnWaitCustomerCount(pool):0;
  const nDrv=typeof adminEtrnWaitDriverCount==='function'?adminEtrnWaitDriverCount(pool):0;
  const setBadge=(id, n, aria)=>{
    const badge=$(id);
    if(!badge) return;
    if(n>0){
      badge.textContent=n>99?'99+':String(n);
      badge.hidden=false;
      badge.setAttribute('aria-label', aria);
    }else{
      badge.hidden=true;
      badge.removeAttribute('aria-label');
    }
  };
  setBadge('admin-etrn-sign-badge', nSign, `${nSign} заказов ждут подпись T2`);
  setBadge('admin-etrn-t1-badge', nT1, `${nT1} заказов ждут подпись T1`);
  setBadge('admin-etrn-driver-badge', nDrv, `${nDrv} заказов ждут подпись водителя`);
  document.querySelector('#admin-filters button[data-filter="etrn-sign"]')?.classList.toggle('has-unread', nSign>0);
  document.querySelector('#admin-filters button[data-filter="etrn-wait-customer"]')?.classList.toggle('has-unread', nT1>0);
  document.querySelector('#admin-filters button[data-filter="etrn-wait-driver"]')?.classList.toggle('has-unread', nDrv>0);
}
function updateAdminOverdueBadge(){
  const badge=$('admin-overdue-badge');
  const btn=document.querySelector('#admin-filters button[data-filter="overdue"]');
  const n=typeof adminOverdueOrdersCount==='function'?adminOverdueOrdersCount():0;
  if(badge){
    if(n>0){
      badge.textContent=n>99?'99+':String(n);
      badge.hidden=false;
      badge.setAttribute('aria-label', `${n} просроченных`);
    }else{
      badge.hidden=true;
      badge.removeAttribute('aria-label');
    }
  }
  if(btn) btn.classList.toggle('has-unread', n>0);
}
function updateAdminInboxBadge(){
  const badge=$('admin-inbox-badge');
  const btn=document.querySelector('#admin-filters button[data-filter="inbox"]');
  const n=currentAdmin?adminInboxUnreadCount():0;
  if(badge){
    if(n>0){
      badge.textContent=n>99?'99+':String(n);
      badge.hidden=false;
      badge.setAttribute('aria-label', `${n} непросмотренных`);
    }else{
      badge.hidden=true;
      badge.removeAttribute('aria-label');
    }
  }
  if(btn) btn.classList.toggle('has-unread', n>0);
  const bellCnt=$('admin-notify-count');
  if(bellCnt){
    if(n>0){
      bellCnt.textContent=n>99?'99+':String(n);
      bellCnt.hidden=false;
    }else bellCnt.hidden=true;
  }
}
function updateAdminInboxBanner(){
  const el=$('admin-inbox-banner');
  if(!el) return;
  const n=adminInboxUnreadCount();
  const onInbox=(state.adminFilter||'all')==='inbox';
  const link=$('admin-kanban-inbox-link');
  const openInbox=()=>{
    state.adminFilter='inbox';
    state.adminKanbanMobileCol='inbox';
    document.querySelectorAll('#admin-filters button').forEach(x=>{
      x.classList.toggle('on', x.dataset.filter==='inbox');
    });
    markAllAdminInboxSeen();
    show('admin');
    renderAdmin();
  };
  if(link && !link._wired){
    link._wired=true;
    link.onclick=openInbox;
  }
  if(link) link.hidden=true;
  const nav=state.adminFilter||'all';
  const onPark=nav!=='eto'&&nav!=='exchange';
  if(!n || onInbox || !onPark || !document.querySelector('#admin.show')){
    el.style.display='none';
    el.textContent='';
    return;
  }
  if(armadaDocHtmlAttr('data-armada-theme')){
    if(link){
      link.hidden=false;
      link.textContent=`${n} ${n===1?'новая входящая':'новых входящих'} →`;
    }
    el.style.display='none';
    el.textContent='';
    return;
  }
  el.style.display='block';
  el.innerHTML=`<strong>${n}</strong> ${n===1?'новая входящая заявка':'новых входящих заявок'} — нажмите, чтобы открыть «Входящие»`;
  if(!el._wired){
    el._wired=true;
    el.onclick=openInbox;
  }
}
function adminInboxNotifyLine(o, prevTag){
  const num=adminOrderNumberTitle(o);
  const cust=String(o.customer||'заказчик').trim();
  const route=typeof routeText==='function'?routeText(o):'';
  if(!prevTag) return `${num}: ${cust}${route?` · ${route.slice(0,48)}`:''}`;
  if(typeof isBookingRequested==='function' && isBookingRequested(o)) return `${num}: запрос брони · ${cust}`;
  return `${num}: ${typeof statusText==='function'?statusText(o):'обновление'}`;
}
