/* «Забыли PIN?» для заказчика (Евгений 15.11): вкладка «Профиль» — почта для восстановления PIN. */
function mountCustomerProfileTab(){
  const panel=$('cust-tab-profile');
  if(!panel||panel.dataset.mounted==='1') return;
  panel.dataset.mounted='1';
  panel.innerHTML='<h2 class="form-section-title" style="margin:8px 0">Профиль</h2>';
  if(typeof mountRecoveryEmailBlock==='function') mountRecoveryEmailBlock(panel);
}
