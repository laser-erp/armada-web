/* АРМАДА nav — возврат на то же место после reload/свайпа (28.12.2026).
   /a /v /z /o: экран, вкладка, карточка, экранные фильтры. PIN/секреты/данные форм не сохраняются.
   Ключ: armada_ui_place_v1:<path>:<role> (путь /o свой); actor+scope внутри; TTL 60 мин.
   Восстановление экранов — core/nav/armada-ui-restore-screens.js. */
(function(){
  if(typeof window==='undefined'||typeof document==='undefined') return;
  var W=window;
  var BASE='armada_ui_place_v1';
  var TTL=60*60*1000;
  var ORDER_HASH='#order=';
  var LOGOUT_SEL='#admin-exit,#profile-exit,#cust-portal-back,#od-nav-logout,.owner-driver-logout,#staff-mechanic-logout,#staff-medical-logout';
  var restored=false, restoring=false, suppressSave=false, saveTimer=null, retryTimer=null, waitAt=0, baseScreen='', logoutWrapped=false;
  function screens(){ return W.ArmadaUiScreens||null; }
  function run(name,arg){ try{ var f=globalThis[name]; if(typeof f!=='function') return false; var r=f(arg); return r===false?false:(r||true); }catch(_){ return false; } }
  function store(){ try{ return sessionStorage; }catch(_){ return null; } }
  function normPath(){ var p=String(location.pathname||'/'); if(p.length>1) p=p.replace(/\/+$/,''); return p; }
  function topScreen(){ try{ var els=document.querySelectorAll('.screen.show'); for(var i=els.length-1;i>=0;i--){ var id=els[i]&&els[i].id; if(id) return id; } }catch(_){} return ''; }
  function role(){
    var id=topScreen();
    if(!id||id==='roles'||id==='splash'||id==='admin-pin'||/login$/.test(id)) return '';
    if(/^(admin|staff-)/.test(id)) return (typeof currentAdmin!=='undefined'&&currentAdmin)?'admin':'';
    if(id==='driver') return (typeof DRIVER!=='undefined'&&DRIVER)?'driver':'';
    if(id==='customer-portal') return (typeof currentCustomer!=='undefined'&&currentCustomer)?'customer':'';
    return '';
  }
  function actor(r){
    try{
      if(r==='admin'){ var a=typeof currentAdmin!=='undefined'?currentAdmin:null; return 'admin:'+String((a&&(a.id||a.login))||''); }
      if(r==='driver') return 'driver:'+String(typeof DRIVER!=='undefined'?DRIVER:'')+'|'+String(typeof DRIVER_COMPANY_ID!=='undefined'?(DRIVER_COMPANY_ID||''):'');
      if(r==='customer'){ var c=typeof currentCustomer!=='undefined'?currentCustomer:null; return 'customer:'+String((c&&(c.id||c.companyId))||''); }
    }catch(_){}
    return r;
  }
  function scope(r){
    try{
      if(r==='admin') return 'space:'+String((typeof state!=='undefined'&&state&&state.adminOwnerFilter)||'all');
      if(r==='driver') return 'company:'+String(typeof DRIVER_COMPANY_ID!=='undefined'?(DRIVER_COMPANY_ID||''):'');
      if(r==='customer'){ var c=typeof currentCustomer!=='undefined'?currentCustomer:null; return 'company:'+String((c&&c.companyId)||''); }
    }catch(_){}
    return '';
  }
  function keyFor(r){ return BASE+':'+normPath()+':'+r; }
  function readRaw(key){ try{ var s=store(); if(!s) return null; var raw=s.getItem(key); if(!raw) return null; var p=JSON.parse(raw); return p&&typeof p==='object'?p:null; }catch(_){ return null; } }
  function capture(){
    var r=role(); if(!r) return null;
    var p={path:normPath(),role:r,actor:actor(r),scope:scope(r),screenId:topScreen(),ts:Date.now()};
    if(r==='admin'){
      try{ if(typeof adminDocsTab!=='undefined') p.docsTab=adminDocsTab; }catch(_){}
      try{ if(typeof cabinetSettingsView!=='undefined') p.cabinetView=cabinetSettingsView; }catch(_){}
      try{ if(typeof catalogTab!=='undefined') p.catalogTab=catalogTab; }catch(_){}
      try{ if(typeof cabinetSettingsFromHub!=='undefined') p.catalogFromHub=!!cabinetSettingsFromHub; }catch(_){}
      if(typeof adminOrdersView==='function'){ try{ p.ordersView=adminOrdersView(); }catch(_){} }
      if(typeof state!=='undefined'&&state){
        p.adminFilter=state.adminFilter||'all';
        if(p.screenId==='admin-detail'){
          p.openOrderId=String(state.detailId||'');
          if(!p.openOrderId){ try{ p.openOrderId=String(store().getItem('armada_detail_id_v1')||''); }catch(_){} }
        }
        if(p.screenId==='admin-driver-card'){ p.openDriverId=String(state._driverCardId||''); p.cardFrom=state._driverCardFrom||''; }
        if(p.screenId==='admin-vehicle-card'){ p.openVehicleId=String(state._vehicleCardId||''); p.vehicleFromCabinet=!!state._vehicleCardFromCabinet; }
      }
      try{ if(p.screenId==='admin-claim'&&typeof claimOrderId!=='undefined') p.claimId=String(claimOrderId||''); }catch(_){}
      try{ if(p.screenId==='admin-fuel-screen'&&W.__fuelFilter) p.fuelFilter=W.__fuelFilter; }catch(_){}
    } else if(r==='driver'){
      try{ var panel=document.querySelector('#driver .driver-panel.show'); p.driverPanel=panel&&panel.id?panel.id:''; }catch(_){}
      try{ var od=document.getElementById('owner-driver-view'), hf=(typeof ownerDriverHandoffToClassicUi!=='undefined'&&ownerDriverHandoffToClassicUi); if(od&&od.dataset&&od.dataset.odView&&!hf) p.ownerView=od.dataset.odView; }catch(_){}
      try{ if(typeof driverClosedPeriod!=='undefined') p.closedPeriod=driverClosedPeriod; }catch(_){}
      try{ if(typeof state!=='undefined'&&state&&state.driverHistCal){ p.histFrom=state.driverHistCal.from||null; p.histTo=state.driverHistCal.to||null; } }catch(_){}
    } else if(r==='customer'){
      try{ if(typeof custPortalTab!=='undefined') p.custTab=custPortalTab; }catch(_){}
    }
    return p;
  }
  function strip(p){ var c={}; for(var k in p) if(k!=='ts') c[k]=p[k]; try{ return JSON.stringify(c); }catch(_){ return ''; } }
  function saveNow(){
    if(suppressSave||restoring) return;
    var p=capture(); if(!p) return;
    var key=keyFor(p.role), old=readRaw(key);
    if(old&&strip(old)===strip(p)&&Date.now()-Number(old.ts||0)<30000) return;
    p.ts=Date.now();
    try{ var s=store(); if(s) s.setItem(key,JSON.stringify(p)); }catch(_){}
  }
  function scheduleSave(){ if(saveTimer||suppressSave||restoring) return; saveTimer=setTimeout(function(){ saveTimer=null; saveNow(); },250); }
  function clearAll(){
    try{ var s=store(); if(s){ var del=[]; for(var i=0;i<s.length;i++){ var k=s.key(i); if(k&&k.indexOf(BASE+':')===0) del.push(k); } for(var j=0;j<del.length;j++) s.removeItem(del[j]); s.removeItem('armada_cust_portal_tab_v1'); } }catch(_){}
    try{ if(typeof armadaDetailContextClear==='function') armadaDetailContextClear(); else { var s2=store(); if(s2) s2.removeItem('armada_detail_id_v1'); } }catch(_){}
  }
  function clearDetail(){
    try{ if(typeof armadaDetailContextClear==='function') armadaDetailContextClear(); else { var s=store(); if(s) s.removeItem('armada_detail_id_v1'); } }catch(_){}
    try{ if(typeof state!=='undefined'&&state) state.detailId=null; }catch(_){}
  }
  function stopRetry(){ if(retryTimer){ clearInterval(retryTimer); retryTimer=null; } }
  function scheduleRetry(){
    if(retryTimer||restored||restoring) return;
    var n=0;
    retryTimer=setInterval(function(){ n++; if(n>80||restored||restoring){ stopRetry(); return; } maybeRestore(); },400);
  }
  function finishRestore(){ restoring=false; suppressSave=false; restored=true; stopRetry(); waitAt=0; }
  function failRestore(r){
    restored=true; stopRetry(); waitAt=0;
    try{ var s=store(); if(s) s.removeItem(keyFor(r)); }catch(_){}
    clearDetail(); var S=screens(); if(S) S.fallback(r); suppressSave=false;
  }
  function maybeRestore(){
    if(restored||restoring) return false;
    var r=role(); if(!r) return false;
    var p=readRaw(keyFor(r));
    if(!p){ restored=true; stopRetry(); return false; }
    if(String(p.role||'')!==r||String(p.path||'')!==normPath()){ restored=true; stopRetry(); return false; }
    if(!p.ts||Date.now()-Number(p.ts)>TTL){ failRestore(r); return false; }
    if(r==='admin'&&String(location.hash||'').indexOf(ORDER_HASH)===0){ restored=true; stopRetry(); return false; }
    if(String(p.actor||'')!==actor(r)||(p.scope&&scope(r)&&String(p.scope)!==scope(r))){ suppressSave=true; failRestore(r); return false; }
    if(baseScreen&&topScreen()!==baseScreen&&topScreen()!==String(p.screenId||'')){ restored=true; stopRetry(); suppressSave=false; return false; }
    suppressSave=true;
    var S=screens(); if(!S){ suppressSave=false; return false; }
    var v=S.validate(r,p);
    if(v==='wait'){
      if(!waitAt) waitAt=Date.now();
      if(Date.now()-waitAt>20000){ failRestore(r); return false; }
      scheduleRetry(); return false;
    }
    if(v!=='ok'){ failRestore(r); return false; }
    var sid=String(p.screenId||'');
    if(r==='driver'&&sid==='driver'){ try{ if(typeof state!=='undefined'&&state&&state.orderStep&&state.orderStep!=='idle'&&state.orderStep!=='postCloseWhere'){ finishRestore(); return true; } }catch(_){} }
    if(sid!=='admin-detail') clearDetail();
    restoring=true;
    var res;
    try{ res=S.restore(r,p); }catch(_){ res=false; }
    if(res===false){ restoring=false; failRestore(r); return false; }
    if(res&&typeof res.then==='function') res.then(finishRestore,finishRestore);
    else finishRestore();
    return true;
  }

  function onClick(e){
    var hit=false;
    try{ hit=!!(e&&e.target&&e.target.closest&&e.target.closest(LOGOUT_SEL)); }catch(_){}
    if(hit){ if(logoutWrapped) return; clearAll(); return; }
    try{ if(topScreen()==='admin-detail'&&e&&e.target&&e.target.closest&&e.target.closest('#admin-sidebar,.admin-topbar,#admin-menu-toggle')) clearDetail(); }catch(_){}
    if(!restored&&suppressSave&&!restoring){ restored=true; suppressSave=false; stopRetry(); waitAt=0; }
    scheduleSave();
  }
  function onMut(){
    var r=role(); if(r&&!baseScreen) baseScreen=topScreen();
    scheduleSave();
    if(!restored&&!restoring) maybeRestore();
  }
  function init(){
    try{
      var H=W.ArmadaUiRestoreHooks;
      if(H&&typeof H.install==='function'){
        var hr=H.install({role:role,actor:actor,scope:scope,normPath:normPath,ttl:TTL,readRaw:readRaw,keyFor:keyFor,clearAll:clearAll,clearDetail:clearDetail,store:store});
        logoutWrapped=!!(hr&&hr.logoutWrapped);
      }
    }catch(_){}
    try{ document.addEventListener('click',onClick,true); }catch(_){}
    try{ W.addEventListener('pagehide',saveNow); W.addEventListener('beforeunload',saveNow); W.addEventListener('load',onMut); }catch(_){}
    try{ W.addEventListener('popstate',scheduleSave); W.addEventListener('hashchange',scheduleSave); }catch(_){}
    try{ document.addEventListener('visibilitychange',function(){ if(document.hidden) saveNow(); }); }catch(_){}
    try{ if(typeof MutationObserver==='function'&&(document.documentElement||document.body)){ new MutationObserver(onMut).observe(document.documentElement||document.body,{subtree:true,attributes:true,attributeFilter:['class','hidden','data-od-view']}); } }catch(_){}
    try{ if(typeof armadaCoreOn==='function'){ armadaCoreOn('sync:pulled:admin',onMut); armadaCoreOn('sync:pulled:driver',onMut); armadaCoreOn('sync:pulled:customer',onMut); } }catch(_){}
    try{ setTimeout(onMut,0); }catch(_){}
  }
  W.ArmadaUiRestore={save:saveNow,maybe:maybeRestore,refresh:onMut,clear:clearAll,ttl:TTL,key:function(){ var r=role(); return r?keyFor(r):''; }};
  init();
})();
