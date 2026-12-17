/* Кабинет ТК (admin): openCatalogs — перенесено из admin.js без изменений, фаза 7.4. */
function openCatalogs(){
  if(!currentAdmin){ fillAdminLoginSelect(); show('admin-pin'); return; }
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b=>{
    b.classList.toggle('on', b.dataset.nav==='catalogs');
  });
  const catTitle=$('cat-title');
  if(catTitle){
    let hubTitle=catalogTab==='companies'?'Профиль компании':catalogTab==='drivers'?'Водители':'Свой автопарк'; // макет 16.11
    if(cabinetSettingsFromHub&&(catalogTab==='contracts'||cabinetSettingsCounterpartyEdit)) hubTitle='Контрагенты';
    catTitle.textContent=cabinetSettingsFromHub?hubTitle:'Справочники';
  }
  paintCatalogOwnerFilters();
  if(catalogActiveCompanyId){
    const hit=findCompanyById(catalogActiveCompanyId);
    if(!hit || !companyInMySpace(hit)) catalogActiveCompanyId=null;
  }
  if(catalogDriverCompanyId){
    const hit=findCompanyById(catalogDriverCompanyId);
    if(!hit || !companyInMySpace(hit)) catalogDriverCompanyId=null;
  }
  const viewSid=typeof catalogViewSpaceId==='function'?catalogViewSpaceId():null;
  const scopeCoId=typeof catalogScopeCompanyId==='function'?catalogScopeCompanyId():null;
  // единый кабинет: в «Компании» список — все компании кабинета ( scope от выбранной фирмы не сужаем )
  const companiesScopeId=(cabinetSettingsFromHub&&catalogTab==='companies'&&!cabinetSettingsCounterpartyEdit)?null:scopeCoId;
  const companiesInScope=(state.companies||[]).filter(c=>companyInMySpace(c)
    &&!(typeof isSpaceShadowCompany==='function'&&isSpaceShadowCompany(c))
    &&(!companiesScopeId||c.id===companiesScopeId));
  const customers=companiesInScope.filter(catalogCompanyIsPartnerCustomer);
  const companies=companiesInScope.filter(c=>!catalogCompanyIsPartnerCustomer(c));
  const fleetCo=typeof catalogFleetCompany==='function'?catalogFleetCompany():currentOwnCompany();
  const inCatalogScope=(d,v)=>{
    if(typeof driverInCatalogScope==='function'&&d) return driverInCatalogScope(d, scopeCoId, viewSid);
    if(typeof vehicleInCatalogScope==='function'&&v) return vehicleInCatalogScope(v, scopeCoId, viewSid);
    return false;
  };
  const fleetVehAll=(state.vehicles||[]).filter(v=>inCatalogScope(null,v));
  const vehParamsMissing=fleetVehAll.filter(v=>typeof vehicleFleetParamsIncomplete==='function'&&vehicleFleetParamsIncomplete(v));
  const vehParamsMissingCount=vehParamsMissing.length;
  const vehParamsMissingFirstKey=(()=>{
    const fv=vehParamsMissing[0];
    if(!fv) return '';
    if(fv.id) return fv.id;
    const fi=(state.vehicles||[]).findIndex(x=>x===fv||(x.plate===fv.plate&&x.companyId===fv.companyId));
    if(fi<0) return '';
    const row=state.vehicles[fi];
    return row&&row.id?row.id:`idx-${fi}`;
  })();
  const drivers=(state.drivers||[]).map((d,i)=>({d,i})).filter(({d})=>inCatalogScope(d,null));
  const vehicles=(state.vehicles||[]).map((v,i)=>({v,i})).filter(({v})=>inCatalogScope(null,v));
  const allCabinets=typeof catalogAllCabinetsOpen==='function'&&catalogAllCabinetsOpen();
  const catalogHint=allCabinets
    ? '<p class="cat-panel-hint">Показаны компании <strong>всех кабинетов</strong>. Чтобы видеть справочник как у логиста — выберите его кабинет в фильтре сверху.</p>'
    : '';
  const companyCards=catalogCompanyCardsHtml(companies, allCabinets, scopeCoId);

  const customerCards=catalogCustomerCardsHtml(customers, allCabinets, scopeCoId);

  const driverCards=catalogDriverCardsHtml(drivers, allCabinets, scopeCoId);

  const vehicleCards=catalogVehicleCardsHtml(vehicles, allCabinets, scopeCoId);

  const tab=catalogTab||'companies';
  const contractsN=typeof contractsInCatalogScope==='function'?contractsInCatalogScope().length:((state.contracts||[]).length);
  const hubTabKeys=typeof catalogTabsVisibleFromCabinetHub==='function'?catalogTabsVisibleFromCabinetHub():null;
  const catTabBtn=(key,label,n)=>{
    if(hubTabKeys&&!hubTabKeys.includes(key)) return '';
    const cls=tab===key?'on':'';
    const cnt=n!=null?`<span class="n">${n}</span>`:'';
    return `<button type="button" data-cat-tab="${key}" class="${cls}">${label}${cnt}</button>`;
  };
  const tabs=$('cat-tabs');
  if(tabs){
    tabs.innerHTML=`
      ${catTabBtn('companies','Компании',companies.length)}
      ${catTabBtn('customers','Заказчики',customers.length)}
      ${catTabBtn('contracts','Журнал договоров',contractsN)}
      ${catTabBtn('drivers','Водители',drivers.length)}
      ${catTabBtn('vehicles','Авто',vehicles.length)}
      ${catTabBtn('finance','Тариф','₽')}
    `;
  }
  /* карточки → catalog-cards.js, разметка → catalog-form-html.js (cabinets/tk/shared/catalogs, фаза 7.4) */
  $('catalogs-form').innerHTML=catalogFormHtml({allCabinets, catalogHint, companyCards, customerCards, driverCards, vehicleCards, fleetCo, scopeCoId, tab, vehParamsMissingCount, vehParamsMissingFirstKey, companiesCount:companies.length, vehiclesCount:vehicles.length, driversCount:drivers.length});
  show('admin-catalogs-screen');
  showCatalogTab(tab);
  if(tab==='finance'&&typeof window!=='undefined'&&window.armadaFleetRatesUi&&window.armadaFleetRatesUi.wireCatalogTariffRules){
    window.armadaFleetRatesUi.wireCatalogTariffRules($('catalogs-form'));
  }
  if(tab==='contracts'&&typeof wireCatalogContractsJournal==='function') wireCatalogContractsJournal();
  document.querySelectorAll('#cat-tabs [data-cat-tab]').forEach(b=>b.onclick=()=>{
    catalogTab=b.dataset.catTab;
    openCatalogs();
  });
  const search=$('co-search');
  if(search){
    search.oninput=()=>{
      const q=(search.value||'').trim().toLowerCase();
      document.querySelectorAll('#co-list [data-co-row]').forEach(row=>{
        const name=(row.querySelector('.name')?.textContent||'').toLowerCase();
        const inn=(row.querySelector('.inn')?.textContent||'').toLowerCase();
        row.style.display=!q || name.includes(q) || inn.includes(q)?'':'none';
      });
    };
  }
  const custSearch=$('cust-search');
  if(custSearch){
    custSearch.oninput=()=>{
      const q=(custSearch.value||'').trim().toLowerCase();
      document.querySelectorAll('#cust-list [data-cust-row]').forEach(row=>{
        const name=(row.querySelector('.name')?.textContent||'').toLowerCase();
        const meta=(row.querySelector('.meta')?.textContent||'').toLowerCase();
        row.style.display=!q || name.includes(q) || meta.includes(q)?'':'none';
      });
    };
  }
  $('cat-back').onclick=()=>{
    if(cabinetSettingsFromHub&&typeof cabinetSettingsBackFromCatalogs==='function'){ cabinetSettingsBackFromCatalogs(); return; }
    show('admin'); renderAdmin();
  };

  /* редактор компании → cabinets/tk/shared/catalogs/catalog-company-editor.js (фаза 7.4) */
  const openEditor=(company)=>catalogCompanyEditorOpen(company, allCabinets);

  $('co-new')&&($('co-new').onclick=()=>{ catalogTab='companies'; openEditor(null); });
  $('cust-new')&&($('cust-new').onclick=()=>{ catalogTab='customers'; cabinetSettingsPartnerRole='customer'; openEditor(null); });
  document.querySelectorAll('[data-edit-co]').forEach(b=>b.onclick=()=>{
    const co=findCompanyById(b.dataset.editCo);
    if(co&&catalogCompanyIsPartnerCustomer(co)) catalogTab='customers';
    openEditor(co);
  });
  document.querySelectorAll('[data-del-co]').forEach(b=>b.onclick=async ()=>{
    const id=b.dataset.delCo;
    if(!await armadaDeleteFleetItemOrAlert('companies', id)) return;
    state.companies=state.companies.filter(c=>c.id!==id);
    syncCustomersFromCompanies();
    persist(); openCatalogs();
  });
  document.querySelectorAll('[data-open-veh]').forEach(b=>b.onclick=()=>{
    const key=b.dataset.openVeh;
    let v=fleetVehicleById(key);
    if(!v && String(key).startsWith('idx-')) v=state.vehicles[+String(key).slice(4)];
    if(!v && /^\d+$/.test(String(key))) v=state.vehicles[+key];
    if(!v){ alert('Авто не найдено'); return; }
    if(!v.id) v.id=uuid();
    openVehicleCard(v.id);
  });
  document.querySelectorAll('[data-save-veh]').forEach(b=>b.onclick=()=>saveFleetVehicleRow(+b.dataset.saveVeh));
  document.querySelectorAll('[data-del-veh]').forEach(b=>b.onclick=async ()=>{
    const i=+b.dataset.delVeh;
    const v=state.vehicles[i];
    if(!v) return;
    const plate=v.plate||'';
    const firm=v.companyName||(findCompanyById(v.companyId)||{}).name||'этой фирмы';
    if(!await armadaConfirmFleet({
      title:'Удалить автомобиль?',
      message:`Удалить авто ${plate} из «${firm}»?`,
      okLabel:'Удалить',
      cancelLabel:'Отмена'
    })) return;
    const sameFirm=(state.vehicles||[]).filter(x=>v.companyId?x.companyId===v.companyId:x.spaceId===v.spaceId);
    if(sameFirm.length<=1){ alert('В этой фирме должен остаться хотя бы один автомобиль'); return; }
    if(!await armadaDeleteFleetItemOrAlert('vehicles', v.id)) return;
    const j=state.vehicles.indexOf(v);
    if(j>=0) state.vehicles.splice(j,1);
    bumpDataEpoch('del-vehicle');
    persist(); openCatalogs();
  });
  catalogWireFleetAdd(fleetCo); /* → cabinets/tk/shared/catalogs/catalog-fleet-add.js (фаза 7.4) */
  catalogWireFinanceAndPickers(); /* → cabinets/tk/shared/catalogs/catalog-finance-wire.js (фаза 7.4) */
  if(typeof wireCabinetOverloadSettings==='function') wireCabinetOverloadSettings($('catalogs-form'));
  if(typeof cabinetFrameOnCatalogs==='function') cabinetFrameOnCatalogs(); /* единый каркас кабинета (Вариант 1) */
  finishAdminNavPerf();
}
