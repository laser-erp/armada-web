/* Функции admin-cabinet-settings.js (редактор контрагента/каталоги/навигация) — перенесено без изменений (разделение >200 строк). */
function openCounterpartyEditorFromCabinet(company, newRoleHint){
  cabinetSettingsFromHub=true;
  cabinetSettingsCounterpartyEdit=true;
  cabinetSettingsPartnerRole=newRoleHint||defaultRoleForCounterpartyFilter();
  if(typeof catalogDriverCompanyId!=='undefined') catalogDriverCompanyId=null;
  if(typeof openCatalogs==='function'){
    catalogTab='companies';
    openCatalogs();
    if(company) setTimeout(()=>{
      const btn=document.querySelector(`[data-edit-co="${company.id}"]`);
      if(btn) btn.click();
      else {
        const c=findCompanyById(company.id);
        if(c&&typeof catalogCompanyIsPartnerCustomer==='function'&&catalogCompanyIsPartnerCustomer(c)){
          catalogTab='customers';
          showCatalogTab&&showCatalogTab('customers');
        }
        const btn2=document.querySelector(`[data-edit-co="${company.id}"]`);
        if(btn2) btn2.click();
      }
    }, 80);
    else setTimeout(()=>{ $('co-new')&&$('co-new').click(); }, 80);
  }
}

/** @deprecated use openCounterpartyEditorFromCabinet */
function openPartnerEditorFromCabinet(company, role){
  openCounterpartyEditorFromCabinet(company, role);
}

function openCatalogsFromCabinet(tab){
  cabinetSettingsFromHub=true;
  if(tab!=='contracts') cabinetSettingsCounterpartyEdit=false;
  catalogTab=tab||'companies';
  // единый кабинет: вход из вкладки/меню — показываем весь кабинет, без «залипшего» фильтра компании
  if(typeof catalogDriverCompanyId!=='undefined') catalogDriverCompanyId=null;
  if(typeof openCatalogs==='function') openCatalogs();
  // единый кабинет: одна компания в «Компании» — сразу открываем её карточку (2+ — список/выбор)
  if(catalogTab==='companies'&&typeof cabinetAutoOpenCompanyEditor==='function') cabinetAutoOpenCompanyEditor();
}

function cabinetSettingsBackFromCatalogs(){
  cabinetSettingsFromHub=false;
  if(catalogTab==='contracts'||cabinetSettingsCounterpartyEdit){
    cabinetSettingsCounterpartyEdit=false;
    cabinetSettingsPartnerRole=null;
    openCabinetSettings('counterparties');
  }
  else if(catalogTab==='companies') openCabinetSettings('hub'); // макет 16.11: «Профиль компании» — раздел хаба
  else if(catalogTab==='drivers') openCabinetSettings('staff'); // водители — в «Сотрудниках»
  else if(catalogTab==='finance'||catalogTab==='vehicles') openCabinetSettings('fleet');
  else openCabinetSettings('hub');
}

function catalogTabsVisibleFromCabinetHub(){
  if(!cabinetSettingsFromHub) return null;
  const t=catalogTab||'companies';
  if(t==='contracts') return ['contracts'];
  if(cabinetSettingsCounterpartyEdit||t==='customers') return ['companies'];
  if(t==='companies') return ['companies'];
  if(t==='drivers') return ['drivers'];
  return ['vehicles','finance'];
}

function shouldHideAdminCatalogsNav(){
  if(!currentAdmin) return true;
  if(typeof catalogAllCabinetsOpen==='function'&&catalogAllCabinetsOpen()) return false;
  return true;
}

function shouldHideAdminLinksNav(){
  if(!currentAdmin) return true;
  return true;
}
