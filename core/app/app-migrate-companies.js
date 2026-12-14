/* Общий код приложения (app.js): migrateCompanies, customerNames, contactPhone … — перенесено из app.js без изменений, фаза 7.4. */
function migrateCompanies(){
  // customers → companies
  const haveCompanies=(state.companies||[]).length>0;
  (state.customers||[]).forEach(c=>{
    const cid=String(c.id||'').trim();
    /* Евгений 18.11 «заказчики снова вернулись»: state.customers без id — лишь зеркало фирм (syncCustomersFromCompanies).
     * Пересоздавать фирму из него по названию нельзя: удалённая фирма возвращалась с новым номером после каждой синхронизации
     * (так размножились копии «Наволоцкий Е.Н.»). Старый список — источник фирм только для очень старых данных, где фирм ещё нет. */
    if(haveCompanies) return;
    let spaceId=c.spaceId||null;
    if(!spaceId&&cid.startsWith('staging-customer-')) spaceId='staging-space';
    const byId=cid?(state.companies||[]).find(x=>x.id===cid):null;
    const byName=!byId&&findCompanyByName(c.name);
    if(!byId&&!byName){
      upsertCompany({
        id:cid||undefined,
        name:c.name,
        roles:['customer'],
        spaceId,
        loadingAddresses:c.loadingAddresses||[], unloadingAddresses:c.unloadingAddresses||[],
        contacts:c.contacts||[], phones:c.phones||[]
      });
    } else {
      const hit=byId||byName;
      if(hit&&!hit.spaceId&&spaceId){
        hit.spaceId=spaceId;
        upsertCompany(hit);
      }
    }
  });
  state.companies=(state.companies||[]).map(normalizeCompany).filter(Boolean);
  // drivers / vehicles: seed missing defaults (Нечаев А.С., В 603 СА 47, …)
  // ...d первым: поля вне списка (accountKind, снилс, сроки ВУ/справки…) не теряются при каждой синхронизации (№171)
  state.drivers=(state.drivers||[]).map(d=>normalizeDriverRecord({
    ...d,
    id:d.id||uuid(),
    name:d.name,
    salaryPercent:d.salaryPercent??30,
    exchangeEnabled:!!d.exchangeEnabled,
    phone:String(d.phone||'').trim(),
    licenseNo:String(d.licenseNo||'').trim(),
    passportSeries:String(d.passportSeries||'').trim(),
    passportNumber:String(d.passportNumber||'').trim(),
    passportIssuedBy:String(d.passportIssuedBy||'').trim(),
    passportIssuedAt:String(d.passportIssuedAt||'').trim(),
    licenseIssuedAt:String(d.licenseIssuedAt||'').trim(),
    passportPhoto:docPhotoOrNull(d.passportPhoto),
    passportRegPhoto:docPhotoOrNull(d.passportRegPhoto),
    licensePhotoFront:docPhotoOrNull(d.licensePhotoFront),
    licensePhotoBack:docPhotoOrNull(d.licensePhotoBack),
    id:d.id||uuid(),
    vehicleId:d.vehicleId||null,
    ownerAdminId:d.ownerAdminId||null,
    ownerAdminName:d.ownerAdminName||null,
    spaceId:d.spaceId||null,
    companyId:d.companyId||null,
    companyName:d.companyName||null
  }));
  // Глобальный список по ФИО больше не сидим — у каждой фирмы свой парк (ensureFleetPerSpaces).
  if(!state.drivers.length && !(state.spaces||[]).length){
    state.drivers=DEFAULT_DRIVERS.map(d=>({...d}));
  }
  state.vehicles=(state.vehicles||[]).map(v=>normalizeFleetVehicle(v)).filter(v=>v&&v.plate);
  migrateFleetCrewLinks();
  if(!state.vehicles.length && !(state.spaces||[]).length){
    state.vehicles=DEFAULT_VEHICLES.map(v=>({...v}));
  }
  // подтянуть габариты/тоннаж для известных номеров, если пусто
  const normPlate=p=>String(p||'').toLowerCase().replace(/\s+/g,'');
  DEFAULT_VEHICLES.forEach(def=>{
    const hit=(state.vehicles||[]).find(v=>normPlate(v.plate)===normPlate(def.plate));
    if(!hit) return;
    if(!(hit.payloadTons>0) && def.payloadTons) hit.payloadTons=def.payloadTons;
    if(!(hit.bodyLengthM>0) && def.bodyLengthM) hit.bodyLengthM=def.bodyLengthM;
    if(!(hit.bodyWidthM>0) && def.bodyWidthM) hit.bodyWidthM=def.bodyWidthM;
    if(!(hit.bodyHeightM>0) && def.bodyHeightM) hit.bodyHeightM=def.bodyHeightM;
  });
  // наши фирмы оператора — отдельные кабинеты создаются через createSpaceForAdmin
  DEFAULT_OWN_COMPANIES.forEach(def=>{
    const existing=findCompanyByName(def.name);
    if(!existing){
      upsertCompany({...def, contacts:[], phones:[], loadingAddresses:[], unloadingAddresses:[], vehicles:[], drivers:[]});
    } else if(!companyHasRole(existing,'own')){
      existing.roles.push('own');
      upsertCompany(existing);
    }
  });
  migrateCustomerPartnerSpaceIds();
  syncCustomersFromCompanies();
  // if still empty companies, mine from orders
  if(!state.companies.length){
    state.orders.forEach(rememberCustomer);
  }
}
function customerNames(){ return companiesByRole('customer').map(c=>c.name); }
function carrierNames(){ return companiesByRole('carrier').map(c=>c.name); }
function primaryContact(company){
  if(!company||!(company.contacts||[]).length) return null;
  return company.contacts.find(c=>c.isPrimary) || company.contacts[0];
}
function contactPhone(contact){
  if(!contact) return '';
  const p=(contact.phones||[])[0];
  return formatPhone(p?p.number:(contact.phone||''));
}
/* driverExchangeEnabled → cabinets/driver-employee/blocks/driver-km-eto-autoclose.js (фаза 7.3) */
function exchangeOrders(){
  return (state.orders||[]).filter(o=>!o.closedAt && o.onExchange && o.startOdometer==null && exchangeOrderTakeable(o));
}
/** БАГИ №178: на биржу «Взять» — только заявки, которые можно выполнить: не отменена, есть номер, настоящие адреса
 *  (не заглушки «Адрес загрузки/выгрузки» из defaultRoutePoints), подача не раньше вчерашнего дня. */
const EXCHANGE_ADDR_STUBS=['адрес загрузки','адрес выгрузки','адрес подачи'];
