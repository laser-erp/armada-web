/* Кабинет ТК (admin): fleetVehiclesParamsMissingPhrase, armadaDocHtmlAttr, armadaDocHtmlHasClass … — перенесено из admin.js без изменений, фаза 7.4. */
function fleetVehiclesParamsMissingPhrase(n){
  const num=Math.max(0,Math.floor(+n||0));
  if(!num) return '';
  const mod10=num%10;
  const mod100=num%100;
  let word='машин';
  if(mod10===1&&mod100!==11) word='машина';
  else if(mod10>=2&&mod10<=4&&(mod100<12||mod100>14)) word='машины';
  return `${num} ${word} без параметров`;
}
function armadaDocHtmlAttr(name){
  const el=document.documentElement;
  if(!el||typeof el.getAttribute!=='function') return '';
  const v=el.getAttribute(name);
  return v==null?'':String(v);
}
function armadaDocHtmlHasClass(cls){
  const el=document.documentElement;
  if(!el||!el.classList||typeof el.classList.contains!=='function') return false;
  return el.classList.contains(cls);
}
function paintOwnerFiltersBox(box, onPick){
  if(typeof paintSuperCabinetPicker==='function'){
    paintSuperCabinetPicker(box,{onPick,variant:'inline',allowAll:true,allowNone:true});
    return;
  }
}
function adminOwnerFilterLabel(){
  const cur=state.adminOwnerFilter||'all';
  if(cur==='all') return 'Все кабинеты';
  if(cur==='_none') return 'Без кабинета';
  const sp=(state.spaces||[]).find(s=>s.id===cur);
  return sp&&sp.name?sp.name:'Кабинет';
}
function paintAdminSidebarCabinet(){
  const box=$('admin-sidebar-cabinet');
  if(!box) return;
  if(typeof paintSuperCabinetPicker==='function'){
    paintSuperCabinetPicker(box,{variant:'sidebar',allowAll:true,allowNone:true});
    return;
  }
  box.hidden=false;
  const spaces=(state.spaces||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'ru'));
  const cur=state.adminOwnerFilter||'all';
  const opts=[
    `<option value="all"${cur==='all'?' selected':''}>Все кабинеты</option>`,
    ...spaces.map(s=>`<option value="${esc(s.id)}"${cur===s.id?' selected':''}>${esc(s.name)}</option>`),
    `<option value="_none"${cur==='_none'?' selected':''}>Без кабинета</option>`
  ];
  box.innerHTML=`<label class="admin-sidebar-cabinet-label">Кабинет перевозчика<select id="admin-sidebar-cabinet-select" aria-label="Кабинет перевозчика">${opts.join('')}</select></label>`;
  const sel=$('admin-sidebar-cabinet-select');
  if(!sel) return;
  sel.value=cur;
  if(!sel.dataset.wired){
    sel.dataset.wired='1';
    sel.onchange=()=>{
      const prev=state.adminOwnerFilter||'all';
      const next=sel.value||'all';
      if(prev!==next&&typeof armadaClearLocalOrdersCache==='function') armadaClearLocalOrdersCache('cabinet-filter');
      state.adminOwnerFilter=next;
      onSuperCabinetFilterPicked();
      paintCatalogOwnerFilters();
      updateAdminChrome();
      renderAdmin();
    };
  }
}
function paintAdminOwnerFilters(){
  const main=$('admin-owner-filters');
  if(main){ main.innerHTML=''; main.hidden=true; }
  const side=$('admin-sidebar-cabinet');
  if(side){ side.innerHTML=''; side.hidden=true; }
  const top=$('admin-topbar-cabinet');
  if(top){
    if(typeof isSuperAdmin==='function'&&isSuperAdmin()){
      top.hidden=false;
      const onPick=()=>{
        if(typeof onSuperCabinetFilterPicked==='function') onSuperCabinetFilterPicked();
        if(typeof updateAdminChrome==='function') updateAdminChrome();
        if(typeof renderAdmin==='function') renderAdmin();
      };
      if(typeof paintSuperCabinetPicker==='function'){
        paintSuperCabinetPicker(top,{onPick,variant:'header',allowAll:true,allowNone:true});
      }else paintOwnerFiltersBox(top, onPick);
    }else{
      top.hidden=true;
      top.innerHTML='';
    }
  }
}
function paintCatalogOwnerFilters(){
  const onPick=()=>{
    catalogActiveCompanyId=null;
    catalogDriverCompanyId=null;
    if(document.querySelector('#admin-cabinet-settings-screen.show')&&typeof openCabinetSettings==='function') openCabinetSettings(typeof cabinetSettingsView==='string'?cabinetSettingsView:'hub');
    if(document.querySelector('#admin-catalogs-screen.show')) openCatalogs();
  };
  paintOwnerFiltersBox($('cat-owner-filters'), onPick);
  paintOwnerFiltersBox($('cabinet-owner-filters'), onPick);
}
function pushAdminLogin(action){
  if(!currentAdmin) return;
  state.adminLogins.unshift({
    id:uuid(), at:new Date().toISOString(), action,
    adminId:currentAdmin.id, adminName:currentAdmin.name, isSuper:!!currentAdmin.isSuper,
    deviceId:adminDeviceId()
  });
  state.adminLogins=state.adminLogins.slice(0,120);
}
function touchAdminPresence(screen){
  if(!currentAdmin) return;
  const deviceId=adminDeviceId();
  const row={
    deviceId, adminId:currentAdmin.id, adminName:currentAdmin.name,
    isSuper:!!currentAdmin.isSuper, lastSeen:new Date().toISOString(),
    screen:screen||'admin'
  };
  const i=(state.adminPresence||[]).findIndex(p=>p.deviceId===deviceId);
  if(i>=0) state.adminPresence[i]=row; else state.adminPresence.unshift(row);
  // чистим совсем старые
  const cut=Date.now()-24*3600*1000;
  state.adminPresence=state.adminPresence.filter(p=>Date.parse(p.lastSeen||0)>cut);
}
function startPresenceHeartbeat(){
  stopPresenceHeartbeat();
  presenceTimer=setInterval(()=>{
    if(!currentAdmin) return;
    touchAdminPresence('admin');
    persistLocalOnly();
  }, PRESENCE_TICK_MS);
}
function stopPresenceHeartbeat(){
  if(presenceTimer){ clearInterval(presenceTimer); presenceTimer=null; }
}
function clearMyPresence(){
  const deviceId=adminDeviceId();
  state.adminPresence=(state.adminPresence||[]).filter(p=>p.deviceId!==deviceId);
}
function onlineAdmins(){
  const now=Date.now();
  return (state.adminPresence||[])
    .filter(p=>now-Date.parse(p.lastSeen||0)<PRESENCE_ONLINE_MS)
    .sort((a,b)=>Date.parse(b.lastSeen||0)-Date.parse(a.lastSeen||0));
}
function closeAdminSidebar(){
  const sb=$('admin-sidebar');
  const bd=$('admin-sidebar-backdrop');
  if(sb) sb.classList.remove('open');
  if(bd){ bd.classList.remove('show'); bd.hidden=true; }
}
