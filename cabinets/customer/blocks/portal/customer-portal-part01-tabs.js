/* АРМАДА customer-portal — вкладки портала и счётчик/блок документов. Фаза 7.4: деление customer-portal-part01.js, перенос без изменений. */
function loadCustomerPortalTab(){
  try{
    const t=sessionStorage.getItem(CUST_PORTAL_TAB_KEY);
    if(t&&CUST_PORTAL_TABS.includes(t)) return t;
  }catch(_){}
  return 'new';
}
function saveCustomerPortalTab(tab){
  try{ sessionStorage.setItem(CUST_PORTAL_TAB_KEY, tab); }catch(_){}
}
function setCustomerPortalTab(tab, opts){
  if(!CUST_PORTAL_TABS.includes(tab)) tab='new';
  custPortalTab=tab;
  saveCustomerPortalTab(tab);
  // 16.12: ушли с «Новой заявки» — закрываем обучающий тур, чтобы «окно сверху» не висело над вкладкой (скрин Евгения)
  if(tab!=='new'&&typeof custCpDismissOnboarding==='function') custCpDismissOnboarding();
  syncCustomerPortalTabUi();
  if(!opts||!opts.skipScroll){
    const scroll=$('cust-portal-scroll');
    if(scroll) scroll.scrollTop=0;
  }
  // 16.12: открыли «Новую заявку» — подставить адреса/контакты из прошлой заявки этого заказчика
  if(tab==='new'&&typeof customerPrefillRouteFromLastOrder==='function') customerPrefillRouteFromLastOrder({reset:true});
}
const CUST_PORTAL_TAB_TITLES={new:'Новая заявка',calendar:'Календарь броней',docs:'Бух доки',orders:'Мои заявки',counterparties:'Контрагенты',profile:'Профиль'};
function syncCustomerPortalTabUi(){
  document.querySelectorAll('#cust-portal-tabs [data-cust-tab]').forEach(btn=>{
    const on=btn.getAttribute('data-cust-tab')===custPortalTab;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-selected', on?'true':'false');
  });
  CUST_PORTAL_TABS.forEach(id=>{
    const panel=$('cust-tab-'+id);
    if(panel) panel.hidden=(id!==custPortalTab);
  });
  // 17.12: единый каркас /z — крошка в топбаре и контекстная CTA
  const crumb=$('cust-topbar-crumb');
  if(crumb) crumb.textContent=CUST_PORTAL_TAB_TITLES[custPortalTab]||'';
  const topSubmit=$('cust-topbar-submit');
  const topNew=$('cust-topbar-new');
  if(topSubmit) topSubmit.hidden=custPortalTab!=='new';
  if(topNew) topNew.hidden=custPortalTab==='new';
  if(typeof syncCustomerOrderModeUi==='function') syncCustomerOrderModeUi();
  if(custPortalTab==='profile'&&typeof mountCustomerProfileTab==='function') mountCustomerProfileTab();
  // 16.12: отдельная вкладка «Контрагенты» — полноценный справочник ГО/ГП
  if(custPortalTab==='counterparties'&&typeof renderCustomerCounterpartiesTab==='function') renderCustomerCounterpartiesTab();
  if(custPortalTab!=='new'&&typeof custCpDismissOnboarding==='function') custCpDismissOnboarding();
  if(typeof syncCustomerCabinetExtras==='function') syncCustomerCabinetExtras();
}
function customerDocsTabBadgeCount(){
  let n=0;
  const co=currentCustomer&&findCompanyById(currentCustomer.companyId);
  if(co&&typeof customerFrameworkContractStatus==='function'){
    const st=customerFrameworkContractStatus(co);
    if(st==='pending') n++;
  }
  const t1Pending=typeof customerOrders==='function'&&typeof customerEtrnT1Pending==='function'
    &&customerOrders().some(o=>customerEtrnT1Pending(o));
  if(!t1Pending&&typeof epdSignNeedsAttention==='function'&&currentCustomer&&epdSignNeedsAttention('customer', currentCustomer.companyId)) n++;
  if(typeof customerOrders==='function'&&typeof customerEtrnT1Pending==='function'){
    n+=customerOrders().filter(o=>customerEtrnT1Pending(o)).length;
  }
  if(typeof customerOrders==='function'&&typeof customerEtrnT1WaitingPhase==='function'&&typeof customerCanSignEtrnT1==='function'){
    n+=customerOrders().filter(o=>customerEtrnT1WaitingPhase(o)&&customerCanSignEtrnT1(o)).length;
  }
  return n;
}
function renderCustomerDocsAlerts(co, carrier){
  const host=$('cust-docs-alerts');
  if(!host||!currentCustomer) return;
  if(!co) co=findCompanyById(currentCustomer.companyId);
  if(!carrier&&co) carrier=safeCarrierOwnCompanyForSpace(co.spaceId);
  const parts=[];
  if(co&&typeof customerFrameworkContractBannerHtml==='function'){
    const contractHtml=customerFrameworkContractBannerHtml(co, carrier, { compact:true });
    if(contractHtml) parts.push(contractHtml);
  }
  if(typeof epdSignCustomerStripHtml==='function'){
    const signHtml=epdSignCustomerStripHtml();
    if(signHtml) parts.push(signHtml);
  }
  if(typeof customerEtrnT1BannerHtml==='function'){
    const etrnHtml=customerEtrnT1BannerHtml({ compact:true });
    if(etrnHtml) parts.push(etrnHtml);
  }
  if(parts.length){
    host.dataset.hasAlerts='1';
    host.innerHTML=parts.join('');
    host.hidden=false;
    host.setAttribute('aria-hidden','false');
    const panel=$('cust-docs-alert-panel');
    const countEl=$('cust-docs-alert-count');
    const rows=host.querySelectorAll('.cust-alert-row').length;
    if(panel){
      panel.hidden=false;
      panel.setAttribute('aria-hidden','false');
    }
    if(countEl){
      if(rows>0){ countEl.hidden=false; countEl.textContent=String(rows); }
      else countEl.hidden=true;
    }
    if(co&&$('cust-contract-banner')&&typeof wireCustomerFrameworkContractBanner==='function'){
      wireCustomerFrameworkContractBanner(co, carrier);
    }
    if(typeof wireEpdSignCard==='function') wireEpdSignCard(host);
    if(typeof wireCustomerEtrnT1==='function') wireCustomerEtrnT1(host);
  }else{
    host.hidden=true;
    host.innerHTML='';
    delete host.dataset.hasAlerts;
    host.setAttribute('aria-hidden','true');
    const panel=$('cust-docs-alert-panel');
    const countEl=$('cust-docs-alert-count');
    if(panel){
      panel.hidden=true;
      panel.setAttribute('aria-hidden','true');
    }
    if(countEl) countEl.hidden=true;
  }
}
function syncCustomerDocsTabBadge(){
  const badge=$('cust-docs-badge');
  if(!badge) return;
  let n=customerDocsTabBadgeCount();
  if(typeof customerOrders==='function'&&typeof findInvoiceByOrderId==='function'&&typeof invoiceReadyForCustomer==='function'){
    const invPending=customerOrders().filter(o=>{
      const inv=findInvoiceByOrderId(o.id);
      return inv&&!invoiceReadyForCustomer(o,inv);
    }).length;
    if(invPending>0&&n>0) n=Math.max(0, n-invPending);
  }
  if(n>0){ badge.hidden=false; badge.textContent=n>9?'9+':String(n); }
  else badge.hidden=true;
}
