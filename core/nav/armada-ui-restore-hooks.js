/* АРМАДА nav — хуки места: старый контекст заказа, выход из кабинета, активация кабинета собственника. */
(function(){
  if(typeof window==='undefined') return;
  function install(fn){
    if(!fn) return {logoutWrapped:false};
    var W=window, ORDER_HASH='#order=', logoutWrapped=false;
    function wrapLegacyDetail(){
      try{
        var orig=globalThis.armadaDetailContextRestore;
        if(typeof orig!=='function'||orig.__armadaUiRestoreWrapped) return;
        var wrapped=function(){
          try{
            if(fn.role()==='admin'&&String(location.hash||'').indexOf(ORDER_HASH)!==0){
              var p=fn.readRaw(fn.keyFor('admin'));
              if(p&&String(p.screenId||'')!=='admin-detail') return false; // старый контекст не всплывает поверх восстановленного экрана
            }
          }catch(_){}
          return orig();
        };
        wrapped.__armadaUiRestoreWrapped=true;
        globalThis.armadaDetailContextRestore=wrapped;
      }catch(_){}
    }
    function wrapLogout(name){
      try{
        var orig=globalThis[name];
        if(typeof orig!=='function'||orig.__armadaUiRestoreLogout) return;
        var wrapped=function(){
          var before=fn.role(), beforeKey=before?fn.keyFor(before):'';
          var r=orig();
          var after=function(v){
            try{
              var now=fn.role();
              if(!now) fn.clearAll();
              else if(before&&now!==before){ if(beforeKey){ var s=fn.store(); if(s) s.removeItem(beforeKey); } fn.clearDetail(); }
            }catch(_){}
            return v;
          };
          if(r&&typeof r.then==='function') return r.then(after);
          return after(r);
        };
        wrapped.__armadaUiRestoreLogout=true;
        globalThis[name]=wrapped;
        logoutWrapped=true;
      }catch(_){}
    }
    function wrapOwnerActivate(){
      try{
        var orig=globalThis.ownerDriverActivateUi;
        if(typeof orig!=='function'||orig.__armadaUiRestoreView) return;
        var wrapped=function(){
          var r=orig();
          try{
            if(fn.role()==='driver'&&(typeof ownerDriverHandoffToClassicUi==='undefined'||!ownerDriverHandoffToClassicUi)){
              var p=fn.readRaw(fn.keyFor('driver'));
              var cur=(document.getElementById('owner-driver-view')||{dataset:{}}).dataset.odView||'';
              if(p&&p.ownerView&&cur!==p.ownerView&&p.role==='driver'&&p.path===fn.normPath()
                &&p.actor===fn.actor('driver')&&p.scope===fn.scope('driver')&&Date.now()-Number(p.ts||0)<=fn.ttl
                &&typeof ownerDriverShowView==='function'){
                ownerDriverShowView(p.ownerView);
              }
            }
          }catch(_){}
          return r;
        };
        wrapped.__armadaUiRestoreView=true;
        globalThis.ownerDriverActivateUi=wrapped;
      }catch(_){}
    }
    wrapLegacyDetail();
    wrapLogout('logoutAdmin'); wrapLogout('logoutCustomer'); wrapLogout('leaveDriverMode');
    wrapOwnerActivate();
    return {logoutWrapped:logoutWrapped};
  }
  window.ArmadaUiRestoreHooks={install:install};
})();
