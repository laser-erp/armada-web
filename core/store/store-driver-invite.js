/* Функции store.js (driverDuplicateInCompany … resolveDriverInviteTarget) — перенесено без изменений (разделение >200 строк). */
function driverDuplicateInCompany(opts){
  const o=opts&&typeof opts==='object'?opts:{};
  const r=assessDriverDuplicateInCompany({
    name:o.name,
    phone:o.phone,
    licenseNo:o.license||o.licenseNo||o.driverLicense,
    birthDate:o.birthDate,
  }, { companyId:o.companyId, excludeId:o.excludeId });
  if(r.level==='block') return true;
  if(r.level==='warn'&&!o.allowSoftDuplicate) return true;
  return false;
}
function driverExistsInCompany(name, companyId, phone, license){
  return driverDuplicateInCompany({ companyId, phone, license, name });
}
function ensureDriverInCompany(opts){
  const name=String(opts.name||'').trim();
  const companyId=opts.companyId;
  if(!name||!companyId) return false;
  const dup=assessDriverDuplicateInCompany({
    name, phone:opts.phone, licenseNo:opts.license||opts.licenseNo,
    birthDate:opts.birthDate,
  }, { companyId, allowSoftDuplicate:!!opts.allowSoftDuplicate });
  if(dup.level==='block') return false;
  if(dup.level==='warn'&&!opts.allowSoftDuplicate) return false;
  if(isDriverDeleted(name, companyId)) return false;
  const ownerId=opts.ownerAdminId?String(opts.ownerAdminId).trim():'';
  const existingByOwner=ownerId?(state.drivers||[]).find(d=>d&&String(d.ownerAdminId||'').trim()===ownerId):null;
  const existingByName=(state.drivers||[]).find(d=>d&&d.companyId===companyId&&samePersonName(d.name,name));
  const hit=existingByOwner||existingByName;
  if(hit){
    if(opts.phone) hit.phone=formatPhone(opts.phone);
    if(opts.pin&&String(opts.pin).trim().length>=4) hit.pin=String(opts.pin).trim();
    if(opts.spaceId) hit.spaceId=opts.spaceId;
    if(opts.companyName) hit.companyName=opts.companyName;
    return true;
  }
  const billSpaceId=opts.spaceId||null;
  if(billSpaceId&&typeof billingGuard==='function'){
    const g=billingGuard(billSpaceId,'add_driver');
    if(!g.ok) return false;
  }
  state.drivers.push({
    id:uuid(),
    name,
    salaryPercent:opts.salaryPercent??30,
    exchangeEnabled:!!opts.exchangeEnabled,
    phone:formatPhone(opts.phone||''),
    pin:String(opts.pin||'').trim(),
    ownerAdminId:opts.ownerAdminId||null,
    ownerAdminName:opts.ownerAdminName||null,
    spaceId:opts.spaceId||null,
    companyId,
    companyName:opts.companyName||null,
    birthDate:opts.birthDate?String(opts.birthDate).trim():'',
    licenseNo:opts.license||opts.licenseNo?String(opts.license||opts.licenseNo).trim():'',
  });
  return true;
}
/** PIN водителя: свой → PIN админа с тем же ФИО → последние 4 цифры телефона. */
function resolveDriverPin(d){
  if(!d) return '';
  const own=String(d.pin||'').trim();
  if(own.length>=4) return own;
  const adm=(state.admins||[]).find(a=>samePersonName(a.name, d.name));
  if(adm && String(adm.pin||'').trim().length>=4) return String(adm.pin).trim();
  const ph=formatPhone(d.phone||'');
  if(ph.length>=4) return ph.slice(-4);
  return '';
}
function migrateDriverPins(){
  let changed=false;
  const cloudApi=typeof API_BASE==='string'&&!!API_BASE;
  (state.drivers||[]).forEach(d=>{
    if(!d) return;
    if(String(d.pin||'').trim().length>=4) return;
    if(!cloudApi){
      const adm=(state.admins||[]).find(a=>samePersonName(a.name, d.name));
      if(adm && String(adm.pin||'').trim().length>=4){
        d.pin=String(adm.pin).trim(); changed=true; return;
      }
    }
    const ph=cloudApi?'':formatPhone(d.phone||''); // №196/№198: в облаке PIN из телефона не придумываем — сервер его отвергал (ignoredAuthFields), кабинет слал state каждые ~6 с
    if(ph.length>=4){ d.pin=ph.slice(-4); changed=true; }
  });
  return changed;
}
function findDriversByPhone(phone){
  const p=formatPhone(phone);
  if(!p) return [];
  return (state.drivers||[]).filter(d=>formatPhone(d.phone||'')===p);
}
function driverInviteKey(d){
  if(!d) return '';
  return `${String(d.name||'').trim()}|${d.companyId||''}`;
}
function findValidDriverInvite(token){
  if(!token) return null;
  const inv=(state.driverInvites||[]).find(x=>x&&x.token===token && !x.usedAt && !x.revokedAt);
  if(!inv) return null;
  if(inv.expiresAt && new Date(inv.expiresAt).getTime()<Date.now()) return null;
  return inv;
}
function driverInvitePageUrl(token){
  return `${location.origin}/invite.html?token=${encodeURIComponent(token)}`;
}
function resolveDriverInviteTarget(driverKey){
  const drivers=state.drivers||[];
  let key=driverKey;
  if(key==null||key===''){
    if(state._driverCardId) key=state._driverCardId;
    else if(typeof state._driverCardIndex==='number') key=state._driverCardIndex;
  }
  if(typeof key==='number'&&drivers[key]) return { idx:key, driver:drivers[key] };
  const s=String(key||'');
  let idx=drivers.findIndex(d=>d&&d.id&&String(d.id)===s);
  if(idx>=0) return { idx, driver:drivers[idx] };
  const n=parseInt(s,10);
  if(Number.isFinite(n)&&drivers[n]) return { idx:n, driver:drivers[n] };
  return { idx:-1, driver:null };
}
