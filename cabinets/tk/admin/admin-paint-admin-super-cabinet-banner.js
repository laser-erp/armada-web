/* Кабинет ТК (admin): paintAdminSuperCabinetBanner, exitSuperCabinetViewMode, onSuperCabinetFilterPicked … — перенесено из admin.js без изменений, фаза 7.4. */
function paintAdminSuperCabinetBanner(){
  if(typeof paintRolePreviewBanner==='function'){ paintRolePreviewBanner(); }
  else{
    const bar=$('admin-super-cabinet-bar');
    if(bar){ bar.hidden=true; bar.innerHTML=''; }
  }
  if(typeof syncAdminSuperElevateChrome==='function') syncAdminSuperElevateChrome();
}
function exitSuperCabinetViewMode(){
  state.adminOwnerFilter='all';
  if(document.querySelector('#admin-billing-screen.show')
    ||document.querySelector('#admin-activity-screen.show')
    ||document.querySelector('#admin-connect-leads-screen.show')
    ||document.querySelector('#admin-social-screen.show')
    ||document.querySelector('#admin-plans-screen.show')
    ||document.querySelector('#admin-runs-screen.show')
    ||document.querySelector('#admin-entitlements-screen.show')){
    show('admin');
    if(typeof renderAdmin==='function') renderAdmin();
  }
  updateAdminChrome();
  if(typeof renderAdmin==='function') renderAdmin();
}
function onSuperCabinetFilterPicked(){
  if(typeof superAdminCabinetViewActive==='function'&&superAdminCabinetViewActive()){
    if(document.querySelector('#admin-billing-screen.show')
      ||document.querySelector('#admin-activity-screen.show')
      ||document.querySelector('#admin-connect-leads-screen.show')
      ||document.querySelector('#admin-social-screen.show')
      ||document.querySelector('#admin-plans-screen.show')
      ||document.querySelector('#admin-runs-screen.show')
      ||document.querySelector('#admin-entitlements-screen.show')){
      show('admin');
    }
  }
  updateAdminChrome();
}
function updateAdminConnectLeadsBadge(){
  const badge=$('admin-connect-leads-badge');
  if(!badge) return;
  const n=typeof pendingConnectLeadsCount==='function'?pendingConnectLeadsCount():0;
  if(n>0){ badge.hidden=false; badge.textContent=String(n); }
  else { badge.hidden=true; badge.textContent=''; }
}
function wireCustomerPortalLeadButtons(root, rerender){
  if(!root) return;
  root.querySelectorAll('.lead-open-order-btn').forEach(b=>b.onclick=()=>{
    const id=b.dataset.orderId;
    if(!id) return;
    if(typeof openDetail==='function') openDetail(id);
  });
  root.querySelectorAll('.lead-done-btn').forEach(b=>b.onclick=()=>{
    if(!adminSuperUiActive()) return;
    const id=b.dataset.leadId;
    if(!id||typeof markCustomerPortalLeadDone!=='function') return;
    markCustomerPortalLeadDone(id);
    if(typeof rerender==='function') rerender();
    updateAdminConnectLeadsBadge();
  });
}
function openAdminConnectLeads(){
  if(!adminSuperUiActive()){ alert('Доступно только супер админу'); return; }
  renderAdminConnectLeads();
  show('admin-connect-leads-screen');
}
