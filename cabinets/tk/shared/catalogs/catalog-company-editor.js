/* Редактор компании/заказчика в «Справочниках» — вынесен из openCatalogs (admin.js), фаза 7.4.
   Был замыканием openEditor; из внешних переменных openCatalogs брал только allCabinets — теперь параметр. */
function catalogCompanyEditorOpen(company, allCabinets){
    showCatalogTab(catalogTab==='customers'?'customers':'companies');
    if(company&&company.id){
      catalogActiveCompanyId=company.id;
      if(typeof catalogFleetCompany==='function'){
        const co0=findCompanyById(company.id);
        if(co0&&(companyHasRole(co0,'own')||companyHasRole(co0,'carrier'))) catalogDriverCompanyId=company.id;
      }
    } else {
      catalogActiveCompanyId=null;
    }
    const c=company?(()=>{
      const n=normalizeCompany(company);
      if(n) return n;
      return Object.assign({
        id:uuid(), name:'', roles:['customer'], note:'', phones:[], contacts:[],
        loadingAddresses:[], unloadingAddresses:[], vehicles:[], drivers:[],
        spaceId:typeof catalogViewSpaceId==='function'?catalogViewSpaceId():currentSpaceId(), inn:'', ogrn:'', kpp:'', address:''
      }, company, { name:String(company.name||'').trim() });
    })():{id:uuid(),name:'',roles:(typeof cabinetSettingsPartnerRole==='string'&&cabinetSettingsPartnerRole)?[cabinetSettingsPartnerRole]:['customer'],note:'',phones:[],contacts:[],loadingAddresses:[],unloadingAddresses:[],vehicles:[],drivers:[],spaceId:typeof catalogViewSpaceId==='function'?catalogViewSpaceId():currentSpaceId(),inn:'',ogrn:'',kpp:'',address:''};
    const box=$('co-editor');
    box.classList.add('show');
    setCatalogEditorOpen(true);
    try{
      if(!(window.matchMedia&&window.matchMedia('(min-width:1200px)').matches)) box.scrollIntoView({behavior:'smooth', block:'nearest'});
    }catch(_){}
    const isOwn=companyHasRole(c,'own');
    const isCust=companyHasRole(c,'customer');
    const isCarr=companyHasRole(c,'carrier');
    const canonicalOwn=typeof isCanonicalOwnCompany==='function'&&isCanonicalOwnCompany(c);
    const foreignOwn=typeof isForeignCanonicalOwnCompany==='function'&&isForeignCanonicalOwnCompany(c);
    const foreignSpace=foreignOwn&&typeof spaceForCanonicalOwnCompany==='function'?spaceForCanonicalOwnCompany(c):null;
    const lockOwnRole=canonicalOwn||foreignOwn;
    const catalogSid=typeof catalogViewSpaceId==='function'?catalogViewSpaceId():currentSpaceId();
    const f={isOwn,isCust,isCarr,canonicalOwn,foreignOwn,foreignSpace,lockOwnRole,catalogSid}; // фаза 7.4 (пачка 28): флаги — части редактора в company-editor/
    box.innerHTML=catalogCompanyEditorFormHtml(company,allCabinets,c,f);
    box.classList.add('cce-card');
    box.classList.toggle('co-profile-own', !!isOwn); /* Евгений 17.11: в профиле своей фирмы только реквизиты, банк, контакты — остальное в своих разделах */
    if(c.id&&(isCust||isCarr)&&typeof wireCounterpartyContractsTab==='function') wireCounterpartyContractsTab(c.id);
    const ed={}; // фаза 7.4 (пачка 28): contacts/vehicles/drivers — общий объект для частей редактора
    ed.contacts=(c.contacts||[]).map(x=>({...x, phones:(x.phones||[]).map(p=>({...p}))}));
    // Если у «нашей фирмы» есть водители с телефоном, а контактов нет — показать их как контакты
    if(isOwn && c.id){
      fleetDriversForCompany(c.id).forEach(d=>{
        if(!(d.name||'').trim()) return;
        const exists=ed.contacts.some(p=>samePersonName(p.name, d.name));
        if(!exists){
          ed.contacts.push({
            id:uuid(), name:d.name, title:'Водитель',
            phones:d.phone?[{id:uuid(), number:d.phone, label:''}]:[],
            isPrimary:!ed.contacts.length
          });
        } else if(d.phone){
          const p=ed.contacts.find(x=>samePersonName(x.name, d.name));
          if(p && !contactPhone(p)){ const fp=formatPhone(d.phone); if(fp) p.phones=[{id:uuid(), number:fp, label:''}]; }
        }
      });
    }
    ed.vehicles=(c.vehicles||[]).map(x=>({...x}));
    ed.drivers=(c.drivers||[]).map(x=>({...x}));
    if(isOwn&&c.id){
      ed.vehicles=fleetVehiclesForCompany(c.id).map(v=>({
        id:v.id, plate:v.plate, makeModel:v.makeModel||'',
        bodyTypeId:v.bodyTypeId||null, payloadTons:v.payloadTons,
        hasTrailer:!!v.hasTrailer, trailerPlate:v.trailerPlate||'',
        bodyLengthM:v.bodyLengthM, bodyWidthM:v.bodyWidthM, bodyHeightM:v.bodyHeightM
      }));
    }
    if(isCarr&&c.id&&!isOwn){
      const fleet=fleetVehiclesForCompany(c.id);
      if(fleet.length) ed.vehicles=fleet.map(v=>({
        id:v.id, plate:v.plate, makeModel:v.makeModel||'',
        bodyTypeId:v.bodyTypeId||null, payloadTons:v.payloadTons,
        hasTrailer:!!v.hasTrailer, trailerPlate:v.trailerPlate||'',
        bodyLengthM:v.bodyLengthM, bodyWidthM:v.bodyWidthM, bodyHeightM:v.bodyHeightM
      }));
      const fleetDrv=fleetDriversForCompany(c.id);
      if(fleetDrv.length) ed.drivers=fleetDrv.map(d=>({id:d.id, name:d.name, phone:d.phone||'', vehicleId:d.vehicleId||null}));
    }
    const p=catalogCompanyEditorPaints(c,box,ed);
    catalogCompanyEditorWire(c,box,f,ed,p);
    $('co-save').onclick=catalogCompanyEditorSaveHandler(c,box,f,ed,allCabinets);
    // единый кабинет: карточка открыта — в шапке «Сохранить изменения» / «Заполнить по ИНН»
    if(typeof cabinetFrameOnCatalogs==='function') cabinetFrameOnCatalogs();
}
