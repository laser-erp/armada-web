/* Функции из core/session/session-reconcile.js (mergeAdminAuthFromRemote) — перенесено без изменений, фаза 7.4. Грузится ДО core/session/session-reconcile.js. */

function mergeAdminAuthFromRemote(p, opts){
  const remoteWinsAuth=!!(opts&&opts.remoteWinsAuth);
  const hasApiBase=typeof API_BASE==='string'&&!!API_BASE;
  const remoteAdmins=(Array.isArray(p.admins)?p.admins:[]).map(normalizeAdmin).filter(Boolean)
    .filter(a=>!RETIRED_ADMIN_IDS.has(a.id) && !RETIRED_ADMIN_NAMES.has((a.name||'').trim().toLowerCase()));
  if(remoteAdmins.length){
    const localById=new Map((state.admins||[]).filter(a=>a&&a.id).map(a=>[a.id,a]));
    const merged=remoteAdmins.map(r=>{
      const loc=localById.get(r.id);
      if(!loc) return r;
      const locPin=String(loc.pin||'').trim();
      const remPin=String(r.pin||'').trim();
      // На другом устройстве в localStorage мог остаться старый PIN — при загрузке с сервера берём серверный.
      if(remoteWinsAuth) return r;
      if(locPin && locPin!==remPin && !isRecoveryOrWeakAdminPin(locPin)){
        const out={...r, pin:locPin};
        if(loc.mustChangePin) out.mustChangePin=true;
        else delete out.mustChangePin;
        return out;
      }
      return r;
    });
    localById.forEach((loc,id)=>{
      if(!merged.some(a=>a.id===id)) merged.push(loc);
    });
    state.admins=hasApiBase
      ? merged.map(a=>{
          if(!a||typeof a!=='object') return a;
          const o=Object.assign({}, a);
          delete o.pin;
          return o;
        })
      : merged;
  }
  const byId=new Map();
  (state.adminLogins||[]).forEach(e=>{ if(e&&e.id) byId.set(e.id,e); });
  (Array.isArray(p.adminLogins)?p.adminLogins:[]).forEach(e=>{
    if(!e||!e.id) return;
    const prev=byId.get(e.id);
    if(!prev || Date.parse(e.at||0)>=Date.parse(prev.at||0)) byId.set(e.id,e);
  });
  state.adminLogins=[...byId.values()].sort((a,b)=>Date.parse(b.at||0)-Date.parse(a.at||0)).slice(0,120);
  const byDev=new Map();
  (state.adminPresence||[]).forEach(e=>{ if(e&&e.deviceId) byDev.set(e.deviceId,e); });
  (Array.isArray(p.adminPresence)?p.adminPresence:[]).forEach(e=>{
    if(!e||!e.deviceId) return;
    const prev=byDev.get(e.deviceId);
    if(!prev || Date.parse(e.lastSeen||0)>=Date.parse(prev.lastSeen||0)) byDev.set(e.deviceId,e);
  });
  // не затираем своё свежее присутствие
  const my=byDev.get(adminDeviceId());
  if(currentAdmin && my && Date.parse(my.lastSeen||0)<Date.now()-5000){
    byDev.set(adminDeviceId(), {
      deviceId:adminDeviceId(), adminId:currentAdmin.id, adminName:currentAdmin.name,
      isSuper:!!currentAdmin.isSuper, lastSeen:new Date().toISOString(), screen:my.screen||'admin'
    });
  }
  state.adminPresence=[...byDev.values()];
}
