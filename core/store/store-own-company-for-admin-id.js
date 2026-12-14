/* Хранилище (store.js): ownCompanyForAdminId, currentOwnCompany, currentAdminOwnCompanyId … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function ownCompanyForAdminId(adminId){
  const adm=(state.admins||[]).find(a=>a.id===adminId);
  if(!adm||!adm.spaceId) return null;
  return ownCompanyForSpaceId(adm.spaceId);
}
function currentOwnCompany(){
  if(!currentAdmin) return null;
  if(typeof isSuperAdmin==='function'&&isSuperAdmin()&&typeof catalogViewSpaceId==='function'){
    const view=catalogViewSpaceId();
    if(view){
      const bySpace=ownCompanyForSpaceId(view);
      if(bySpace) return bySpace;
    }
  }
  return ownCompanyForAdminId(currentAdmin.id) || ownCompanyForSpaceId(currentSpaceId());
}
function currentAdminOwnCompanyId(){
  const co=currentOwnCompany();
  return co?co.id:'';
}
function ownCompaniesList(){
  return (state.companies||[]).filter(c=>companyHasRole(c,'own'));
}
/** Тариф фирмы. Заказы и расчёты берут настройки «нашей фирмы» заказа. */
function financeForCompanyId(companyId){
  const co=companyId?findCompanyById(companyId):null;
  if(co && co.finance) return normalizeFinance(co.finance);
  return normalizeFinance(state.finance);
}
function financeForOrder(o){
  const id=o&&(o.ownCompanyId||null);
  if(id) return financeForCompanyId(id);
  const my=currentOwnCompany();
  if(my) return financeForCompanyId(my.id);
  return normalizeFinance(state.finance);
}
function driverTombstoneKey(name, companyId){
  return `${String(name||'').trim().toLowerCase()}|${companyId||''}`;
}
function markDriverDeleted(d){
  if(!d) return;
  if(!Array.isArray(state.deletedDriverKeys)) state.deletedDriverKeys=[];
  const key=driverTombstoneKey(d.name, d.companyId);
  if(!state.deletedDriverKeys.includes(key)) state.deletedDriverKeys.push(key);
}
function unmarkDriverDeleted(name, companyId){
  if(!Array.isArray(state.deletedDriverKeys)) return false;
  const key=driverTombstoneKey(name, companyId);
  const i=state.deletedDriverKeys.indexOf(key);
  if(i<0) return false;
  state.deletedDriverKeys.splice(i,1);
  return true;
}
function restoreDriverInCompany(opts){
  const name=String(opts.name||'').trim();
  const companyId=opts.companyId;
  if(!name||!companyId) return false;
  unmarkDriverDeleted(name, companyId);
  return ensureDriverInCompany(opts);
}
function isDriverDeleted(name, companyId){
  return (state.deletedDriverKeys||[]).includes(driverTombstoneKey(name, companyId));
}
/** Вернуть Нечаева А.С. в ИП Нечаев (tombstone после удаления в справочнике). */
function migrateRestoreNechaevDriver(){
  const CANON='Нечаев А.С.';
  const adm=(state.admins||[]).find(a=>samePersonName(a.name, CANON));
  const name=adm?String(adm.name||'').trim():CANON;
  if(!name) return false;
  const owns=(typeof ownCompaniesList==='function'?ownCompaniesList():[])
    .filter(c=>(c.name||'').toLowerCase().includes('нечаев'));
  let co=owns[0]||null;
  if(!co&&adm&&adm.spaceId){
    const sp=findSpaceById(adm.spaceId);
    if(sp) co=ensureOwnCompanyForSpace(sp);
  }
  if(!co) return false;
  let changed=false;
  (state.deletedDriverKeys||[]).slice().forEach(key=>{
    const sep=key.lastIndexOf('|');
    if(sep<0) return;
    const nm=key.slice(0, sep);
    const cid=key.slice(sep+1);
    if(cid===co.id && nm.includes('нечаев') && unmarkDriverDeleted(nm, co.id)) changed=true;
  });
  if(driverExistsInCompany(name, co.id)) return changed;
  const def=DEFAULT_DRIVERS.find(d=>samePersonName(d.name, CANON))||{};
  if(restoreDriverInCompany({
    name, companyId:co.id, companyName:co.name,
    spaceId:co.spaceId||adm?.spaceId||null,
    ownerAdminId:adm?.id||null, ownerAdminName:adm?.name||null,
    salaryPercent:def.salaryPercent??30,
    exchangeEnabled:!!def.exchangeEnabled,
    phone:def.phone||adm?.phone||''
  })) changed=true;
  return changed;
}
function purgeDeletedDrivers(){
  if(!Array.isArray(state.drivers)) return false;
  const before=state.drivers.length;
  state.drivers=state.drivers.filter(d=>!isDriverDeleted(d.name, d.companyId));
  return state.drivers.length!==before;
}
/** Водители как во вкладке «Справочники → Водители». */
function catalogDriverCompany(){
  const inSpace=(c)=>typeof companyInMySpace==='function'?companyInMySpace(c):true;
  const owns=(typeof ownCompaniesList==='function'?ownCompaniesList():[]).filter(inSpace);
  if(catalogDriverCompanyId){
    const hit=findCompanyById(catalogDriverCompanyId);
    if(hit && companyHasRole(hit,'own') && inSpace(hit)) return hit;
  }
  const my=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  if(my) return my;
  return owns[0]||null;
}
function catalogFinanceCompany(){
  const inSpace=(c)=>typeof companyInMySpace==='function'?companyInMySpace(c):true;
  if(catalogFinanceCompanyId){
    const hit=findCompanyById(catalogFinanceCompanyId);
    if(hit && companyHasRole(hit,'own') && inSpace(hit)) return hit;
  }
  if(catalogActiveCompanyId){
    const active=findCompanyById(catalogActiveCompanyId);
    if(active && companyHasRole(active,'own') && inSpace(active)) return active;
  }
  const my=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  if(my && inSpace(my)) return my;
  const list=typeof catalogOwnCompaniesInView==='function'?catalogOwnCompaniesInView()
    :ownCompaniesList().filter(inSpace);
  return list[0]||null;
}
/** Раздать общий тариф по «нашим фирмам», если у фирмы ещё нет своего. */
function migrateCompanyFinance(){
  let changed=false;
  const seed=normalizeFinance(state.finance);
  (state.companies||[]).forEach(c=>{
    if(!companyHasRole(c,'own')) return;
    if(!c.finance){ c.finance=Object.assign({}, seed); changed=true; }
    else c.finance=normalizeFinance(c.finance);
  });
  return changed;
}
/** Собственник-водитель: space + фирма + водитель + 1 ТС (без админа /a/). */
function createOwnerDriverCabinet(opts){
  const o=opts&&typeof opts==='object'?opts:{};
  const name=String(o.name||'').trim();
  const phone=formatPhone(o.phone||'');
  const pin=String(o.pin||'').trim();
  const plate=String(o.plate||'').trim();
  if(!name||!phone||pin.length<4||!plate){
    return { ok:false, error:'missing_fields' };
  }
  const space=normalizeSpace({
    id:uuid(),
    name:String(o.firmName||'').trim()||defaultFirmNameForAdmin(name),
    inn:String(o.inn||'').trim(),
    cabinetKind:'owner_driver',
    productTariffId:'owner_basic',
    createdAt:new Date().toISOString()
  });
  const trialEnds=new Date(Date.now()+30*86400000).toISOString();
  space.ownerPilotEndsAt=trialEnds;
  space.ownerPaidUntil=trialEnds;
  state.spaces=(state.spaces||[]).concat([space]);
  ensureOwnCompanyForSpace(space);
  const co=typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(space.id):null;
  if(!co) return { ok:false, error:'no_own_company' };
  const driver={
    id:uuid(),
    name,
    phone,
    pin,
    accountKind:'owner_driver',
    spaceId:space.id,
    companyId:co.id,
    companyName:co.name
  };
  state.drivers=(state.drivers||[]).concat([driver]);
  const vehicle={
    id:uuid(),
    plate,
    makeModel:String(o.makeModel||'').trim(),
    spaceId:space.id,
    companyId:co.id,
    consumptionPer100Km:20
  };
  state.vehicles=(state.vehicles||[]).concat([vehicle]);
  driver.vehicleId=vehicle.id;
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('create-owner-driver');
  return { ok:true, space, driver, vehicle, company:co };
}
