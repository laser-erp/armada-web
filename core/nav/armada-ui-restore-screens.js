/* АРМАДА nav — восстановление экранов/вкладок/карточек по сохранённому месту (/a /v /z /o). */
(function(){
  if(typeof window==='undefined') return;
  function G(name){ try{ var f=globalThis[name]; return typeof f==='function'?f:null; }catch(_){ return null; } }
  function run(name,arg){ var f=G(name); if(!f) return false; try{ var r=f(arg); return r===false?false:(r||true); }catch(_){ return false; } }
  function ordersReady(){ try{ return (state.orders||[]).length>0||(typeof syncStatus!=='undefined'&&(syncStatus==='ok'||syncStatus==='error')); }catch(_){ return false; } }
  function driversReady(){ try{ return (state.drivers||[]).length>0||(typeof syncStatus!=='undefined'&&(syncStatus==='ok'||syncStatus==='error')); }catch(_){ return false; } }
  function vehiclesReady(){ try{ return (state.vehicles||[]).length>0||(typeof syncStatus!=='undefined'&&(syncStatus==='ok'||syncStatus==='error')); }catch(_){ return false; } }
  function findOrder(id){ try{ return (state.orders||[]).find(function(o){ return o&&String(o.id)===String(id); })||null; }catch(_){ return null; } }
  function findDriver(id){ try{ return (state.drivers||[]).find(function(d){ return d&&String(d.id)===String(id); })||null; }catch(_){ return null; } }
  function findVehicle(id){ try{ return (state.vehicles||[]).find(function(v){ return v&&(String(v.id)===String(id)||String(v.plate||'')===String(id)); })||null; }catch(_){ return null; } }
  function cabinetView(v){ return ({hub:1,staff:1,fleet:1,counterparties:1,theme:1,'doc-expiry':1,billing:1,payroll:1})[v]?v:'hub'; }
  var ADMIN_OPENERS={
    'admin-tasks-screen':'openAdminTasks',
    'admin-pay-calendar-screen':'openAdminPaymentCalendar',
    'admin-debts-screen':'openAdminCustomerDebts',
    'admin-day-check-screen':'openAdminDayCheck',
    'admin-profile-screen':'openAdminProfile',
    'admin-entitlements-screen':'openAdminEntitlements',
    'admin-plans-screen':'openAdminPlans',
    'admin-runs-screen':'openAdminRuns',
    'admin-billing-screen':'openAdminBilling',
    'admin-links-screen':'openAdminLinks',
    'admin-social-screen':'openAdminSocial',
    'admin-activity-screen':'openAdminActivity',
    'admin-connect-leads-screen':'openAdminConnectLeads',
    'admin-create':'openAdminCreateScreen'
  };

  function validate(r,p){
    var sid=String(p.screenId||'');
    if(r==='admin'){
      if(sid==='admin-detail'){
        if(!p.openOrderId||!G('openDetail')) return 'fail';
        var o=findOrder(p.openOrderId);
        if(!o) return ordersReady()?'fail':'wait';
        if(o.deletedAt) return 'fail';
        try{ if(typeof canAdminSeeOrder==='function'&&!canAdminSeeOrder(o)) return 'fail'; }catch(_){ return 'fail'; }
        return 'ok';
      }
      if(sid==='admin-driver-card'){
        if(!p.openDriverId||!G('openDriverCard')) return 'fail';
        var d=findDriver(p.openDriverId);
        if(!d) return driversReady()?'fail':'wait';
        try{ if(typeof canEditDriverRecord==='function'&&!canEditDriverRecord(d)) return 'fail'; }catch(_){ return 'fail'; }
        if(p.cardFrom==='cabinet'&&!G('openCabinetSettings')) return 'fail';
        return 'ok';
      }
      if(sid==='admin-vehicle-card'){
        if(!p.openVehicleId||!G('openVehicleCard')) return 'fail';
        return findVehicle(p.openVehicleId)?'ok':(vehiclesReady()?'fail':'wait');
      }
      if(sid==='admin-claim'){
        if(!p.claimId||!G('openClaimExchange')) return 'fail';
        var co=findOrder(p.claimId);
        if(!co) return ordersReady()?'fail':'wait';
        if(!co.onExchange) return 'fail';
        try{
          if(typeof isMyFirmOrder==='function'&&isMyFirmOrder(co)&&!(typeof adminSuperUiActive==='function'&&adminSuperUiActive())) return 'fail';
          if(typeof currentOwnCompany==='function'&&!currentOwnCompany()) return 'fail';
        }catch(_){ return 'fail'; }
        return 'ok';
      }
      if(sid==='admin'||sid==='admin-docs-screen'||sid==='admin-cabinet-settings-screen'||sid==='admin-catalogs-screen') return 'ok';
      if(ADMIN_OPENERS[sid]||sid==='staff-mechanic'||sid==='staff-medical') return 'ok';
      try{ if(document.getElementById(sid)) return 'ok'; }catch(_){}
      return 'fail';
    }
    if(r==='driver'){
      if(String(p.screenId||'')!=='driver') return 'fail';
      if(p.ownerView&&!p.driverPanel){ if(typeof ownerDriverShowView!=='function') return 'fail'; if(!document.getElementById('owner-driver-view')) return 'wait'; }
      return 'ok';
    }
    if(r==='customer') return String(p.screenId||'')==='customer-portal'?'ok':'fail';
    return 'fail';
  }

  function restoreOrder(p){
    var id=String(p.openOrderId||'');
    if(!id) return false;
    try{ if(typeof armadaDetailContextSave==='function') armadaDetailContextSave(id); }catch(_){}
    try{ if(typeof armadaDetailContextRestore==='function'&&armadaDetailContextRestore()===true) return true; }catch(_){}
    return run('openDetail',id);
  }
  function adminBase(p){
    var filter=String(p.adminFilter||'all');
    try{ if(typeof state!=='undefined'&&state) state.adminFilter=filter; }catch(_){}
    if((filter==='eto'||filter==='exchange')&&run('setAdminNav',filter)!==false) return true;
    run('show','admin');
    if(p.ordersView) run('setAdminOrdersView',p.ordersView);
    try{ document.querySelectorAll('#admin-filters button').forEach(function(b){ b.classList.toggle('on',String(b.getAttribute('data-filter')||'all')===filter); }); }catch(_){}
    run('renderAdmin');
    return true;
  }
  function restoreAdmin(p){
    var sid=String(p.screenId||'');
    if(sid==='admin'||sid==='admin-detail'){
      if(sid==='admin-detail'&&G('openDetail')){
        try{ if(document.querySelector('#admin-detail.show')&&typeof state!=='undefined'&&state&&String(state.detailId||'')===String(p.openOrderId||'')) return true; }catch(_){}
      }
      adminBase(p);
      if(sid==='admin') return true;
      return restoreOrder(p);
    }
    if(sid==='admin-docs-screen'){ if(!run('openAdminDocuments')) return false; if(p.docsTab) run('setAdminDocumentsTab',p.docsTab); return true; }
    if(sid==='admin-cabinet-settings-screen') return run('openCabinetSettings',cabinetView(p.cabinetView));
    if(sid==='admin-catalogs-screen'){
      if(p.catalogFromHub&&G('openCatalogsFromCabinet')) return run('openCatalogsFromCabinet',p.catalogTab||'companies');
      try{ if(typeof catalogTab!=='undefined') catalogTab=p.catalogTab||'companies'; }catch(_){}
      return run('openCatalogs');
    }
    if(sid==='admin-driver-card'){
      if(p.cardFrom==='cabinet'){ if(!run('openCabinetSettings','staff')) return false; }
      else run('show','admin');
      return run('openDriverCard',p.openDriverId);
    }
    if(sid==='admin-vehicle-card'){
      if(p.vehicleFromCabinet&&G('openCatalogsFromCabinet')) run('openCatalogsFromCabinet','vehicles');
      else { try{ if(typeof catalogTab!=='undefined') catalogTab='vehicles'; }catch(_){} run('openCatalogs'); }
      return run('openVehicleCard',p.openVehicleId);
    }
    if(sid==='admin-claim') return run('openClaimExchange',p.claimId);
    if(sid==='admin-fuel-screen'){ try{ if(p.fuelFilter) window.__fuelFilter=p.fuelFilter; }catch(_){} return run('openAdminFuelScreen'); }
    if(sid==='staff-mechanic'||sid==='staff-medical'){ run('show',sid); run(sid==='staff-mechanic'?'renderStaffMechanic':'renderStaffMedical'); return true; }
    if(ADMIN_OPENERS[sid]&&G(ADMIN_OPENERS[sid])) return run(ADMIN_OPENERS[sid]);
    try{ if(document.getElementById(sid)&&G('show')){ run('show',sid); return true; } }catch(_){}
    return false;
  }
  function restoreDriver(p){
    try{ if(p.closedPeriod&&typeof driverClosedPeriod!=='undefined') driverClosedPeriod=p.closedPeriod; }catch(_){}
    try{ if(p.histFrom&&typeof state!=='undefined'&&state){ var cal=(typeof ensureDriverHistCal==='function'?ensureDriverHistCal():null); if(cal){ cal.from=p.histFrom; cal.to=p.histTo||null; } } }catch(_){}
    var panel=String(p.driverPanel||'');
    var name=panel==='orders-panel'?'showOrders':panel==='shifts-panel'?'showShifts':panel==='eto-panel'?'showEto':panel==='cabinet-panel'?'showCabinet':'';
    if(name) return run(name);
    var ov=String(p.ownerView||'');
    if(ov&&({home:1,trips:1,create:1,exchange:1,vehicle:1,counterparties:1,tariff:1,profile:1,theme:1,settings:1,requisites:1,'doc-expiry':1,'counterparty-edit':1})[ov]
      &&typeof ownerDriverShowView==='function'&&document.getElementById('owner-driver-view')){
      try{ ownerDriverShowView(ov); return true; }catch(_){}
    }
    return true;
  }
  function restoreCustomer(p){
    try{ if(p.custTab&&typeof setCustomerPortalTab==='function'){ if(typeof custPortalTab==='undefined'||custPortalTab!==p.custTab) setCustomerPortalTab(p.custTab); } }catch(_){}
    return true;
  }
  function restore(r,p){
    if(r==='admin') return restoreAdmin(p);
    if(r==='driver') return restoreDriver(p);
    if(r==='customer') return restoreCustomer(p);
    return false;
  }
  function fallback(r){
    try{
      if(r==='admin'){
        var sr=''; try{ sr=typeof currentAdminStaffRole==='function'?currentAdminStaffRole():((currentAdmin&&currentAdmin.staffRole)||''); }catch(_){}
        if(sr==='mechanic'){ run('show','staff-mechanic'); run('renderStaffMechanic'); return; }
        if(sr==='medical'){ run('show','staff-medical'); run('renderStaffMedical'); return; }
        run('show','admin'); run('renderAdmin');
      } else if(r==='driver'){ run('showDriverHome'); }
      else if(r==='customer'){ run('setCustomerPortalTab','new'); }
    }catch(_){}
  }
  window.ArmadaUiScreens={validate:validate,restore:restore,fallback:fallback};
  try{ if(window.ArmadaUiRestore&&typeof window.ArmadaUiRestore.refresh==='function') window.ArmadaUiRestore.refresh(); }catch(_){}
})();
