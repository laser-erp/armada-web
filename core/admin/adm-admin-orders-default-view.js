/* Функции из admin.js (adminOrdersDefaultView, adminOrdersView, adminKanbanOrdersPool, setAdminOrdersView …) — перенесено без изменений, фаза 7.4. Грузится ДО admin.js. */
function adminOrdersDefaultView(){
  if(typeof armadaDocHtmlAttr==='function'&&armadaDocHtmlAttr('data-armada-theme')) return 'list';
  return 'kanban';
}
function adminOrdersView(){
  if(state.adminOrdersView==='kanban'||state.adminOrdersView==='list'||state.adminOrdersView==='timeline') return state.adminOrdersView;
  try{
    const v=localStorage.getItem(ADMIN_ORDERS_VIEW_KEY);
    if(v==='kanban'||v==='list'||v==='timeline'){ state.adminOrdersView=v; return v; }
  }catch(_){}
  state.adminOrdersView=adminOrdersDefaultView();
  return state.adminOrdersView;
}
function adminKanbanOrdersPool(){
  if(typeof canAdminSeeOrder!=='function'||typeof matchesOwnerFilter!=='function') return [];
  return adminVisibleOrdersBase();
}
function setAdminOrdersView(view){
  view=view==='timeline'?'timeline':(view==='kanban'?'kanban':'list');
  const prev=state.adminOrdersView;
  state.adminOrdersView=view;
  try{ localStorage.setItem(ADMIN_ORDERS_VIEW_KEY, view); }catch(_){}
  if(view!=='timeline'&&prev==='timeline'&&typeof disposeAdminDayTimeline==='function') disposeAdminDayTimeline();
  if(typeof renderAdminDebounceTimer!=='undefined') clearTimeout(renderAdminDebounceTimer);
  syncAdminOrdersViewToggle();
  renderAdmin();
}
function adminOrdersViewFromEventTarget(ev){
  const toggle=document.getElementById('admin-orders-view-toggle');
  if(!toggle||!ev||!ev.target) return null;
  const btn=ev.target.closest?ev.target.closest('[data-orders-view]'):null;
  if(!btn||!toggle.contains(btn)) return null;
  const v=String(btn.getAttribute('data-orders-view')||'').trim();
  return v==='timeline'||v==='kanban'||v==='list'?v:null;
}
function wireAdminOrdersViewToggleDelegation(){
  if(state._adminOrdersViewDelegated) return;
  state._adminOrdersViewDelegated=true;
  const onPick=(ev)=>{
    const v=adminOrdersViewFromEventTarget(ev);
    if(!v) return;
    ev.stopPropagation();
    setAdminOrdersView(v);
  };
  document.addEventListener('click', onPick, false);
}
function syncAdminOrdersViewToggle(){
  wireAdminOrdersViewToggleDelegation();
  const bar=document.querySelector('.admin-orders-view-bar');
  const nav=(state.adminFilter||'all');
  const show=nav!=='eto';
  if(bar) bar.style.display=show?'':'none';
  const view=adminOrdersView();
  document.querySelectorAll('#admin-orders-view-toggle [data-orders-view]').forEach(btn=>{
    btn.classList.toggle('on', btn.dataset.ordersView===view);
    btn.setAttribute('aria-selected', btn.dataset.ordersView===view?'true':'false');
  });
  const filters=$('admin-filters');
  const boardView=view==='kanban'||view==='timeline';
  if(filters) filters.style.display=(nav!=='eto'&&nav!=='exchange'&&!boardView)?'flex':'none';
}
function renderAdminDebounced(){
  clearTimeout(renderAdminDebounceTimer);
  renderAdminDebounceTimer=setTimeout(()=>renderAdmin(), 100);
}
function finishAdminNavPerf(){
  try{
    const p=window.__armadaNavPerf;
    if(!p||!p.t0) return;
    const ms=Math.round(performance.now()-p.t0);
    const row={nav:p.nav,ms,at:Date.now()};
    const log=JSON.parse(sessionStorage.getItem('armada_admin_nav_perf_v1')||'[]');
    log.push(row);
    while(log.length>24) log.shift();
    sessionStorage.setItem('armada_admin_nav_perf_v1', JSON.stringify(log));
    window.__armadaLastNavPerf=row;
    window.__armadaNavPerf=null;
  }catch(_){}
  if(typeof window.__armadaAfterRenderAdmin==='function') window.__armadaAfterRenderAdmin();
}
