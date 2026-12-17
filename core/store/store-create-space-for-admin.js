/* Хранилище (store.js): createSpaceForAdmin, ensureAdminDriverMirror, isAutoSeedVehiclePlate … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function createSpaceForAdmin(admin, firm){
  // 17.12 P0: не создавать второй space админу, у которого уже есть spaceId (защита от dup-миграции).
  // Если space уже есть в state — вернём его; если нет (частичный срез) — не создаём и не меняем spaceId.
  if(admin && String(admin.spaceId||'').trim()){
    return (typeof findSpaceById==='function' && findSpaceById(admin.spaceId)) || null;
  }
  const space=normalizeSpace({
    id:uuid(),
    name:(firm&&firm.name)||defaultFirmNameForAdmin(admin.name),
    inn:(firm&&firm.inn)||'',
    ogrn:(firm&&firm.ogrn)||'',
    kpp:(firm&&firm.kpp)||'',
    address:(firm&&firm.address)||'',
    director:(firm&&firm.director)||'',
    adminId:admin.id,
    adminName:admin.name,
    createdAt:new Date().toISOString()
  });
  state.spaces=(state.spaces||[]).concat([space]);
  if(typeof bootstrapPilotSpace==='function') bootstrapPilotSpace(space.id);
  else if(typeof getBillingForSpace==='function') getBillingForSpace(space.id);
  admin.spaceId=space.id;
  ensureOwnCompanyForSpace(space);
  return space;
}
function ensureAdminDriverMirror(adm, opts){
  if(!adm||!adm.spaceId) return false;
  const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(adm.spaceId):null;
  if(!co||adminMirrorDriverBlocked(adm, co)) return false;
  if(typeof unmarkDriverDeleted==='function') unmarkDriverDeleted(adm.name, co.id);
  adm.skipDriverMirror=false;
  return ensureDriverInCompany(Object.assign({
    name:adm.name, companyId:co.id, companyName:co.name, spaceId:adm.spaceId,
    ownerAdminId:adm.id, ownerAdminName:adm.name,
    phone:adm.phone||'', pin:String(adm.pin||'').trim()
  }, opts||{}));
}
/** У каждого админа — пространство + своя «наша фирма»; водители/авто к ней. */
/** Автозаглушки парка (legacy seed) — не настоящие машины. */
function isAutoSeedVehiclePlate(plate){
  const p=typeof normPlateKey==='function'?normPlateKey(plate):String(plate||'').toLowerCase().replace(/\s+/g,'');
  if(!p) return false;
  if(p==='к001кк47') return true;
  return /^х\d{3}хх47$/.test(p);
}
function vehiclePlateInUse(plate){
  const key=typeof normPlateKey==='function'?normPlateKey(plate):String(plate||'').toLowerCase().replace(/\s+/g,'');
  if(!key) return false;
  const matchPl=(p)=>typeof normPlateKey==='function'?normPlateKey(p)===key:String(p||'').toLowerCase().replace(/\s+/g,'')===key;
  if((state.orders||[]).some(o=>matchPl(o.vehiclePlate)||matchPl(o.bookedPlate))) return true;
  if((state.shifts||[]).some(s=>matchPl(s.vehiclePlate))) return true;
  if((state.drivers||[]).some(d=>{
    if(!d.vehicleId) return false;
    const v=(state.vehicles||[]).find(x=>x.id===d.vehicleId);
    return v&&matchPl(v.plate);
  })) return true;
  return false;
}
/** Админ явно удалил зеркало водителя — не создавать снова. */
function migrateAdminSkipDriverMirror(){
  let changed=false;
  (state.admins||[]).forEach(adm=>{
    const co=typeof ownCompanyForAdminId==='function'?ownCompanyForAdminId(adm.id):null;
    if(!co) return;
    if(isDriverDeleted(adm.name, co.id) && !adm.skipDriverMirror){
      adm.skipDriverMirror=true;
      changed=true;
    }
  });
  return changed;
}
/** Удалить автосозданные заглушки без заказов и смен. */
function migrateRemoveAutoSeedVehicles(){
  let changed=false;
  const before=(state.vehicles||[]).length;
  state.vehicles=(state.vehicles||[]).filter(v=>{
    if(!v||!isAutoSeedVehiclePlate(v.plate)) return true;
    if(vehiclePlateInUse(v.plate)) return true;
    changed=true;
    return false;
  });
  if(changed && typeof bumpDataEpoch==='function') bumpDataEpoch('purge-auto-seed-vehicles');
  return changed || before!==(state.vehicles||[]).length;
}
/** Водитель с ФИО админа другого кабинета не должен висеть в чужом space (legacy). */
/** Один водитель-зеркало на ownerAdminId (повторный вход не плодит копии логиста). */
function migrateDedupeAdminMirrorDrivers(){
  let changed=false;
  const seen=new Map();
  const next=[];
  (state.drivers||[]).forEach(d=>{
    if(!d) return;
    const owner=String(d.ownerAdminId||'').trim();
    const key=owner?`o:${owner}`:`n:${String(d.name||'').trim().toLowerCase()}|${d.companyId||''}|${d.spaceId||''}`;
    if(seen.has(key)){ changed=true; return; }
    seen.set(key,true);
    next.push(d);
  });
  if(changed) state.drivers=next;
  return changed;
}
function migratePurgeCrossTenantGhostDrivers(){
  let changed=false;
  const admins=(state.admins||[]).filter(a=>a&&a.spaceId);
  (state.drivers||[]).slice().forEach(d=>{
    if(!d||!d.name) return;
    const home=admins.find(a=>samePersonName(a.name, d.name));
    if(!home||!home.spaceId) return;
    if(d.spaceId===home.spaceId) return;
    const hasHomeCopy=(state.drivers||[]).some(x=>x!==d && samePersonName(x.name,d.name) && x.spaceId===home.spaceId);
    if(!hasHomeCopy && d.ownerAdminId===home.id){
      d.spaceId=home.spaceId;
      const co=ownCompanyForSpaceId(home.spaceId);
      if(co){ d.companyId=co.id; d.companyName=co.name; }
      changed=true;
      return;
    }
    state.drivers=state.drivers.filter(x=>x!==d);
    changed=true;
  });
  return changed;
}
/** Снять «Наша фирма» у записей в чужом кабинете (legacy: МБН/Нечаев в справочнике Армады). */
function migrateFleetToCanonicalOwnCompany(){
  let changed=false;
  (state.spaces||[]).forEach(sp=>{
    if(!sp.ownCompanyId) return;
    const canon=findCompanyById(sp.ownCompanyId);
    if(!canon) return;
    const rehome=(row, idField)=>{
      if(!row||row[idField]===canon.id) return;
      const co=findCompanyById(row[idField]);
      if(!co||co.spaceId!==sp.id) return;
      if(row.spaceId&&row.spaceId!==sp.id) return;
      row[idField]=canon.id;
      row.companyName=canon.name;
      changed=true;
    };
    (state.drivers||[]).forEach(d=>{
      if(d.spaceId===sp.id||findCompanyById(d.companyId)?.spaceId===sp.id) rehome(d,'companyId');
    });
    (state.vehicles||[]).forEach(v=>{
      if(v.spaceId===sp.id||findCompanyById(v.companyId)?.spaceId===sp.id) rehome(v,'companyId');
    });
  });
  return changed;
}
function migrateStripSpuriousOwnRoles(){
  let changed=false;
  if(migrateFleetToCanonicalOwnCompany()) changed=true;
  (state.spaces||[]).forEach(sp=>{
    if(!sp.ownCompanyId) return;
    (state.companies||[]).forEach(c=>{
      if(!companyHasRole(c,'own') || c.id===sp.ownCompanyId) return;
      if(c.spaceId===sp.id){
        c.roles=(c.roles||[]).filter(r=>r!=='own');
        if(!c.roles.length) c.roles=['customer'];
        changed=true;
      }
    });
  });
  (state.companies||[]).forEach(c=>{
    if(!companyHasRole(c,'own')) return;
    if((state.spaces||[]).some(sp=>sp.ownCompanyId===c.id)) return;
    c.roles=(c.roles||[]).filter(r=>r!=='own');
    if(!c.roles.length) c.roles=['customer'];
    changed=true;
  });
  if(changed && typeof syncCustomersFromCompanies==='function') syncCustomersFromCompanies();
  return changed;
}
