/* Вторая половина core/store/store-armada-api-create-driver-invite.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ store-armada-api-create-driver-invite.js. */
function pickDriverHomeRecord(list){
  if(!list||!list.length) return null;
  const home=list.find(d=>{
    const adm=(state.admins||[]).find(a=>a.id===d.ownerAdminId);
    return adm && samePersonName(adm.name, d.name);
  });
  return home||list[0];
}
/** Подтянуть companyName/spaceId у водителей и авто из справочника компаний. */
function migrateSyncDriverCompanyNames(){
  let changed=false;
  (state.drivers||[]).forEach(d=>{
    if(!d) return;
    const co=d.companyId&&findCompanyById(d.companyId);
    if(co){
      if(d.companyName!==co.name){ d.companyName=co.name; changed=true; }
      if(co.spaceId && d.spaceId!==co.spaceId){ d.spaceId=co.spaceId; changed=true; }
      return;
    }
    if(d.companyId && !co){ d.companyId=null; d.companyName=null; changed=true; }
  });
  (state.vehicles||[]).forEach(v=>{
    if(!v||!v.companyId) return;
    const co=findCompanyById(v.companyId);
    if(co && v.companyName!==co.name){ v.companyName=co.name; changed=true; }
  });
  return changed;
}
/** Парк (водители/авто) — отдельно на каждую «нашу фирму». */
function ensureFleetPerSpaces(){
  let changed=false;
  if(migrateSyncDriverCompanyNames()) changed=true;
  // Старые «общие» водители без фирмы — привязать к фирме владельца/админа с тем же ФИО
  (state.drivers||[]).forEach(d=>{
    if(d.companyId && findCompanyById(d.companyId)) return;
    const adm=(state.admins||[]).find(a=>a.id===d.ownerAdminId)
      || (state.admins||[]).find(a=>samePersonName(a.name, d.name));
    if(!adm) return;
    const co=ownCompanyForAdminId(adm.id);
    if(!co) return;
    d.ownerAdminId=adm.id;
    d.ownerAdminName=adm.name;
    d.spaceId=adm.spaceId||co.spaceId||null;
    d.companyId=co.id;
    d.companyName=co.name;
    changed=true;
  });
  (state.spaces||[]).forEach(sp=>{
    const co=ensureOwnCompanyForSpace(sp);
    if(!co) return;
    const fleetCoId=sp.ownCompanyId&&findCompanyById(sp.ownCompanyId)?sp.ownCompanyId:co.id;
    const fleetCo=findCompanyById(fleetCoId)||co;
    if(co.spaceId!==sp.id){ co.spaceId=sp.id; changed=true; }
    (state.drivers||[]).forEach(d=>{
      if(d.spaceId===sp.id && !d.companyId){
        d.companyId=fleetCo.id; d.companyName=fleetCo.name; changed=true;
      }
    });
    (state.vehicles||[]).forEach(v=>{
      if(v.spaceId!==sp.id) return;
      if(v.companyId!==fleetCo.id || v.companyName!==fleetCo.name){
        v.companyId=fleetCo.id; v.companyName=fleetCo.name; changed=true;
      }
    });
    const adm=(state.admins||[]).find(a=>a.id===sp.adminId)
      || (state.admins||[]).find(a=>a.spaceId===sp.id);
    if(adm && co && !adminMirrorDriverBlocked(adm, co) && ensureDriverInCompany({
      name:adm.name, companyId:co.id, companyName:co.name, spaceId:sp.id,
      ownerAdminId:adm.id, ownerAdminName:adm.name,
      allowSoftDuplicate:true,
    })) changed=true;
    // Пустой парк — нормально; авто добавляют вручную в «Справочники → Авто».
  });
  // Телефоны: из контактов «нашей фирмы» / других копий того же ФИО
  (state.drivers||[]).forEach(d=>{
    if((d.phone||'').trim()) return;
    let ph='';
    const co=findCompanyById(d.companyId);
    if(co){
      for(const p of (co.contacts||[])){
        if(samePersonName(p.name, d.name)){ ph=contactPhone(p); if(ph) break; }
      }
    }
    if(!ph){
      const twin=(state.drivers||[]).find(x=>samePersonName(x.name,d.name) && (x.phone||'').trim());
      if(twin) ph=String(twin.phone).trim();
    }
    if(!ph){
      for(const c of (state.companies||[])){
        if(!companyHasRole(c,'own')) continue;
        for(const p of (c.contacts||[])){
          if(samePersonName(p.name, d.name)){ ph=contactPhone(p); if(ph) break; }
        }
        if(ph) break;
      }
    }
    if(ph){ d.phone=formatPhone(ph); changed=true; }
  });
  if(normalizeAllPhones()) changed=true;
  return changed;
}
function ownCompanyForSpaceId(spaceId){
  const sp=findSpaceById(spaceId);
  return sp?ensureOwnCompanyForSpace(sp):null;
}
