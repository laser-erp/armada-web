/* Функции из admin-cabinet-settings.js (cabinetCounterpartiesInScope, cabinetCounterpartyMatchesFilter, cabinetCounterpartyRoleChips, cabinetStaffEffectiveSpaceId …) — перенесено без изменений, фаза 7.4. Грузится ДО admin-cabinet-settings.js. */

function cabinetCounterpartiesInScope(){
  const inSpace=(c)=>typeof companyInMySpace==='function'?companyInMySpace(c):true;
  return (state.companies||[]).filter(c=>inSpace(c)&&typeof companyHasRole==='function'&&!companyHasRole(c,'own'));
}

function cabinetCounterpartyMatchesFilter(c){
  const f=cabinetCounterpartyFilter||'all';
  const cust=typeof companyHasRole==='function'&&companyHasRole(c,'customer');
  const carr=typeof companyHasRole==='function'&&companyHasRole(c,'carrier');
  if(f==='all') return true;
  if(f==='customer') return cust;
  if(f==='carrier') return carr;
  if(f==='other') return !cust&&!carr;
  return true;
}

function cabinetCounterpartyRoleChips(c){
  const cust=typeof companyHasRole==='function'&&companyHasRole(c,'customer');
  const carr=typeof companyHasRole==='function'&&companyHasRole(c,'carrier');
  const chips=[];
  if(cust) chips.push('<span class="chip">заказчик</span>');
  if(carr) chips.push('<span class="chip">перевозчик</span>');
  if(!cust&&!carr) chips.push('<span class="chip">иное</span>');
  return chips.join(' ');
}

function cabinetStaffEffectiveSpaceId(){
  if(typeof cabinetSettingsEffectiveSpaceId==='function') return cabinetSettingsEffectiveSpaceId();
  return typeof currentSpaceId==='function'?currentSpaceId():null;
}

function cabinetStaffAdminsForSpace(sid){
  if(!sid) return [];
  const list=[];
  const ids=new Set();
  const add=(a)=>{
    if(!a||a.isSuper||ids.has(a.id)) return;
    ids.add(a.id);
    list.push(a);
  };
  (state.admins||[]).forEach(a=>{
    if(a&&a.spaceId===sid) add(a);
  });
  const sp=typeof findSpaceById==='function'?findSpaceById(sid):null;
  if(sp&&sp.adminId){
    const owner=(state.admins||[]).find(a=>a&&a.id===sp.adminId);
    if(owner) add(owner);
  }
  if(typeof currentAdmin!=='undefined'&&currentAdmin&&!currentAdmin.isSuper){
    const curSid=currentAdmin.spaceId?String(currentAdmin.spaceId):'';
    const ownerMatch=sp&&sp.adminId&&sp.adminId===currentAdmin.id;
    if((curSid===sid||ownerMatch)&&!ids.has(currentAdmin.id)) add(currentAdmin);
  }
  const ownCo=(state.companies||[]).find(c=>{
    if(!c||c.spaceId!==sid) return false;
    return typeof companyHasRole==='function'&&companyHasRole(c,'own');
  });
  if(ownCo){
    (state.admins||[]).forEach(a=>{
      if(!a||a.isSuper) return;
      if(a.companyId===ownCo.id&&(!a.spaceId||a.spaceId===sid)) add(a);
    });
  }
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()&&sid){
    const sup=(state.admins||[]).find(a=>a&&a.isSuper);
    if(sup&&!ids.has(sup.id)) add(sup);
  }
  return list;
}

function cabinetStaffEnsureStyles(){
  if(document.getElementById('cab-staff-styles')) return;
  const el=document.createElement('style');
  el.id='cab-staff-styles';
  el.textContent=`
    #admin-cabinet-settings-screen .cab-staff-form-wrap{margin:10px 0;padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--surface)}
    #admin-cabinet-settings-screen .cab-staff-form-wrap .cabinet-theme-form{margin:0}
    #admin-cabinet-settings-screen .cab-staff-login-modes{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 8px}
    #admin-cabinet-settings-screen .cab-staff-login-modes label{display:flex;align-items:center;gap:6px;font-size:.82rem;cursor:pointer}
    #admin-cabinet-settings-screen .cab-staff-invite-hint{font-size:.78rem;color:var(--muted);line-height:1.35;margin:6px 0 0}
    #admin-cabinet-settings-screen .cab-staff-form-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
    #admin-cabinet-settings-screen #cab-staff-err.error{margin:8px 0 0;font-size:.85rem}
  `;
  document.head.appendChild(el);
}

function cabinetStaffNormalizeRole(raw){
  const r=String(raw||'logist').trim().toLowerCase();
  if(r==='mechanic'||r==='medical'||r==='accountant') return r;
  return 'logist';
}

function cabinetStaffPhoneTaken(phone, spaceId, exceptId){
  const p=typeof formatPhone==='function'?formatPhone(phone):String(phone||'').trim();
  if(!p) return false;
  return (state.admins||[]).some(a=>{
    if(!a||a.isSuper) return false;
    if(exceptId&&a.id===exceptId) return false;
    const ap=typeof formatPhone==='function'?formatPhone(a.phone):String(a.phone||'').trim();
    if(ap!==p) return false;
    if(spaceId&&a.spaceId===spaceId) return true;
    if(a.loginBy==='phone') return true;
    return false;
  });
}

function cabinetStaffShowError(msg){
  const el=$('cab-staff-err');
  if(el){
    el.textContent=msg||'';
    el.hidden=!msg;
  }
}

function cabinetStaffRoleLabel(a){
  const sr=String(a&&a.staffRole||'logist').trim().toLowerCase();
  if(sr==='mechanic') return 'механик';
  if(sr==='medical') return 'медик';
  if(sr==='accountant') return 'бухгалтер';
  return 'логист';
}

function cabinetStaffBuildDisplayName(name, direction, staffRole){
  const n=String(name||'').trim();
  const dir=String(direction||'').trim();
  if(staffRole==='logist'&&dir) return `${n} · ${dir}`;
  return n;
}
function cabinetFleetDriversForStats(companyId, spaceId){
  if(!companyId||typeof fleetDriversForCompany!=='function') return [];
  const sp=spaceId&&typeof findSpaceById==='function'?findSpaceById(spaceId):null;
  const ownerAdminId=sp&&sp.adminId?String(sp.adminId):'';
  return fleetDriversForCompany(companyId).filter(d=>{
    if(!d) return false;
    if(ownerAdminId&&d.ownerAdminId&&String(d.ownerAdminId)===ownerAdminId) return false;
    return true;
  });
}
function cabinetSettingsStats(){
  const sid=typeof cabinetSettingsEffectiveSpaceId==='function'?cabinetSettingsEffectiveSpaceId():(typeof currentSpaceId==='function'?currentSpaceId():null);
  const inSpace=(c)=>typeof companyInMySpace==='function'?companyInMySpace(c):true;
  const ownCo=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  const staff=cabinetStaffAdminsForSpace(sid);
  const drv=ownCo?cabinetFleetDriversForStats(ownCo.id, sid).length:0;
  const veh=ownCo&&typeof fleetVehiclesForCompany==='function'?fleetVehiclesForCompany(ownCo.id).length:0;
  const cps=(state.companies||[]).filter(c=>inSpace(c)&&typeof companyHasRole==='function'&&!companyHasRole(c,'own'));
  const customers=cps.filter(c=>companyHasRole(c,'customer')).length;
  const carriers=cps.filter(c=>companyHasRole(c,'carrier')).length;
  return {staff:staff.length, drv, veh, counterparties:cps.length, customers, carriers, ownCo};
}

function canAccessCabinetSettingsHub(){
  if(!currentAdmin) return false;
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()) return true;
  const sid=typeof currentSpaceId==='function'?currentSpaceId():null;
  const sp=sid&&typeof findSpaceById==='function'?findSpaceById(sid):null;
  if(!sp) return true;
  if(!sp.adminId) return true;
  return sp.adminId===currentAdmin.id;
}

function markCabinetSettingsNavOn(){
  const gear=$('admin-cabinet-settings-btn');
  if(gear) gear.classList.add('on');
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b=>{
    b.classList.toggle('on', b.dataset.nav==='cab:'+(typeof cabinetSettingsView!=='undefined'?cabinetSettingsView:''));
  });
}
