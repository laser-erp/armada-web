/* Функции из store.js (vehicleInCatalogScope, catalogFleetCompany, adminDeviceId, kindTitle …) — перенесено без изменений, фаза 7.4. Грузится ДО store.js. */
function vehicleInCatalogScope(v, scopeCompanyId, viewSpaceId){
  if(!v) return false;
  const co=v.companyId?findCompanyById(v.companyId):null;
  if(viewSpaceId){
    if(co&&co.spaceId&&co.spaceId!==viewSpaceId) return false;
    if(v.spaceId&&v.spaceId!==viewSpaceId){
      if(!co||co.spaceId!==viewSpaceId) return false;
    }
  }
  if(typeof companyInMySpace==='function'){
    if(co && !companyInMySpace(co)) return false;
    if(!co && v.spaceId && viewSpaceId && v.spaceId!==viewSpaceId) return false;
  }
  if(scopeCompanyId) return v.companyId===scopeCompanyId;
  if(viewSpaceId){
    if(v.spaceId===viewSpaceId) return true;
    return !!(co&&co.spaceId===viewSpaceId);
  }
  return co?typeof companyInMySpace==='function'?companyInMySpace(co):true:false;
}
/** Чей парк показывать во вкладках и в карточке компании. */
function catalogFleetCompany(){
  const inSpace=(c)=>typeof companyInMySpace==='function'?companyInMySpace(c):true;
  const pickFleetCo=(id)=>{
    if(!id) return null;
    const hit=findCompanyById(id);
    if(!hit||!inSpace(hit)) return null;
    if(!companyHasRole(hit,'own')&&!companyHasRole(hit,'carrier')) return null;
    if(catalogSpaceIds().has(hit.id)) return null;
    return hit;
  };
  if(catalogDriverCompanyId) return pickFleetCo(catalogDriverCompanyId);
  if(catalogActiveCompanyId) return pickFleetCo(catalogActiveCompanyId);
  const my=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  if(my && inSpace(my) && !catalogSpaceIds().has(my.id)) return my;
  const list=catalogFleetCompanies();
  return list[0]||null;
}
function adminDeviceId(){
  let id=localStorage.getItem(DEVICE_KEY);
  if(!id){ id=uuid(); localStorage.setItem(DEVICE_KEY, id); }
  return id;
}
function kindTitle(kind){ return kind==='unloading'?'Выгрузка':'Загрузка'; }
function normalizePoint(p, fallbackKind){
  if(typeof p==='string'){
    const address=String(p||'').trim();
    return address?{id:uuid(),address,kind:fallbackKind||'loading'}:null;
  }
  if(!p||typeof p!=='object') return null;
  const address=String(p.address||'').trim();
  if(!address) return null;
  const kind=p.kind==='unloading'?'unloading':'loading';
  const out={id:p.id||uuid(),address,kind};
  // 24.12: состояние точки (пройдена/отменена) — не терять при нормализации (иначе карточка «Сейчас: точка 1 из 4»)
  for(const k of ['status','doneAt','cancelledAt','cancelledBy']) if(p[k]) out[k]=p[k];
  const cn=String(p.contactName||'').trim();
  const cp=String(p.contactPhone||'').trim();
  if(cn) out.contactName=cn;
  if(cp) out.contactPhone=cp;
  // 28.12 (БАГ №264): владелец объекта инфраструктуры из ЭЗЗ — не терять при нормализации (ГО/ГП плеч)
  for(const k of ['ownerName','ownerInn','organizationName','organizationInn','orgName','orgInn']){
    const v=String(p[k]||'').trim(); if(v) out[k]=v;
  }
  return out;
}
function defaultRoutePoints(load, unload, opts){
  opts=opts||{};
  const loadPt={id:uuid(),address:String(load||'').trim()||'Адрес загрузки',kind:'loading'};
  const unloadPt={id:uuid(),address:String(unload||'').trim()||'Адрес выгрузки',kind:'unloading'};
  if(opts.loadingContactName) loadPt.contactName=String(opts.loadingContactName).trim();
  if(opts.loadingContactPhone) loadPt.contactPhone=String(opts.loadingContactPhone).trim();
  if(opts.unloadingContactName) unloadPt.contactName=String(opts.unloadingContactName).trim();
  if(opts.unloadingContactPhone) unloadPt.contactPhone=String(opts.unloadingContactPhone).trim();
  return [loadPt, unloadPt];
}
function orderRoutePointPhoneDisplay(p){
  const ph=formatPhone(p&&p.contactPhone||'');
  return ph||'не указан';
}
function ensureRoutePoints(o){
  let raw=Array.isArray(o.routePoints)?o.routePoints:[];
  let pts=[];
  if(raw.length && typeof raw[0]==='string'){
    pts=raw.map((addr,i)=>normalizePoint(addr, i===raw.length-1?'unloading':'loading')).filter(Boolean);
  } else {
    pts=raw.map(p=>normalizePoint(p)).filter(Boolean);
  }
  if(pts.length<2) pts=defaultRoutePoints(o.loadingAddress, o.unloadingAddress);
  o.routePoints=pts;
  o.loadingAddress=(pts.find(p=>p.kind==='loading')||pts[0]).address;
  o.unloadingAddress=( [...pts].reverse().find(p=>p.kind==='unloading')||pts[pts.length-1]).address;
  return pts;
}
function routeText(o){
  return ensureRoutePoints(o).map(p=>`${kindTitle(p.kind)}: ${p.address}`).join(' → ');
}
function show(id){
  if(!armadaEntryLoginSwitchAllowed(id)) return;
  if(id==='driver'||id==='admin'||id==='admin-detail'||id==='admin-create'||id==='admin-claim'||id==='admin-catalogs-screen'||id==='admin-cabinet-settings-screen'||id==='admin-activity-screen'||id==='admin-connect-leads-screen'||id==='admin-social-screen'||id==='admin-billing-screen'||id==='admin-plans-screen'||id==='admin-runs-screen'||id==='admin-debts-screen'||id==='admin-docs-screen'||id==='admin-pay-calendar-screen'||id==='admin-links-screen'||id==='admin-vehicle-card'||id==='admin-driver-card'||id==='admin-profile-screen'||id==='admin-entitlements-screen'||id==='customer-portal'){
    if(typeof clearEntrySkin==='function') clearEntrySkin();
  }
  // 16.12 (Евгений: «Профиль компании не открывается», наложение экранов): скрываем ВСЕ экраны, кроме целевого.
  // Причина бага: лишний </div> в index.html (1c34e8e7) закрывал #shell раньше времени, экраны админки уезжали
  // в body, а старый show() скрывал только .phone > .screen. 16.12 DOM починен (все 29 .screen снова дети #shell,
  // в т.ч. #admin/#admin-*/#driver), но правило «скрывать все .screen, кроме целевого» оставляем — оно надёжнее
  // и не зависит от вложенности (см. отчёт 08_регрессия_show.md).
  // #admin-pin — экран входа, а не оверлей: его показ ОБЯЗАН скрывать #admin (иначе форма входа остаётся под
  // админкой: #admin-pin и #admin — соседи в #shell, #admin позже в DOM; см. 08_регрессия_show.md R3).
  const isAdminOverlay = id !== 'admin' && id !== 'admin-pin' && String(id).indexOf('admin-') === 0;
  document.querySelectorAll('.screen').forEach(s=>{
    if(!s || s.id === id) return;
    if(isAdminOverlay && s.id === 'admin') return; // подложка админки (с боковым меню) остаётся
    s.classList.remove('show');
  });
  const targetEl = $(id);
  if(targetEl) targetEl.classList.add('show');
  if(id==='admin'){
    try{
      const fn=typeof syncAdminNav==='function'?syncAdminNav:(typeof window!=='undefined'?window.__armadaSyncAdminNav:null);
      if(fn) fn();
    }catch(_){}
  }
  const wide = id==='admin'||id==='admin-detail'||id==='admin-create'||id==='admin-claim'||id==='admin-catalogs-screen'||id==='admin-cabinet-settings-screen'||id==='admin-activity-screen'||id==='admin-connect-leads-screen'||id==='admin-social-screen'||id==='admin-billing-screen'||id==='admin-plans-screen'||id==='admin-runs-screen'||id==='admin-debts-screen'||id==='admin-docs-screen'||id==='admin-pay-calendar-screen'||id==='admin-links-screen'||id==='admin-vehicle-card'||id==='admin-driver-card'||id==='admin-profile-screen'||id==='admin-entitlements-screen'||id==='customer-portal';
  $('shell').classList.toggle('wide', wide);
  try{
    if(id==='driver') localStorage.setItem(LAST_ROLE_KEY,'driver');
    else if(id==='customer-login'||id==='customer-portal') localStorage.setItem(LAST_ROLE_KEY,'customer');
    else if(wide) localStorage.setItem(LAST_ROLE_KEY,'admin');
  }catch(_){}
  if(currentAdmin && wide){
    touchAdminPresence(id);
  }
}
function armadaSyncBroadcast(kind){
  try{
    if(!armadaSyncChannel && typeof BroadcastChannel!=='undefined'){
      armadaSyncChannel=new BroadcastChannel(ARMADA_SYNC_BC);
      armadaSyncChannel.onmessage=(ev)=>{
        const d=ev&&ev.data;
        if(!d || d.type!=='state_touch') return;
        if(d.epoch && Number(d.epoch)<=Number(state.dataEpoch||0)) return;
        pullRemoteUpdates('broadcast');
      };
    }
    if(armadaSyncChannel) armadaSyncChannel.postMessage({type:'state_touch', epoch:state.dataEpoch, kind});
  }catch(_){}
}
