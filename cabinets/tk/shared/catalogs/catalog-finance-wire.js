/* «Справочники»: выбор компании (тариф/водители/авто), «заполнить параметры авто», правила тарифа, список своих авто — вынесено из openCatalogs (admin.js), фаза 7.4.
   Внешних переменных openCatalogs не использует. */
function catalogWireFinanceAndPickers(){
  const finCoSel=$('fin-company');
  if(finCoSel){
    finCoSel.onchange=()=>{
      catalogFinanceCompanyId=finCoSel.value||null;
      catalogTab='finance';
      openCatalogs();
    };
  }
  const drvCoSel=$('drv-company-pick');
  if(drvCoSel){
    drvCoSel.onchange=()=>{
      const v=drvCoSel.value||'';
      catalogDriverCompanyId=v||null;
      catalogTab='drivers';
      openCatalogs();
    };
  }
  const vehCoSel=$('veh-company-pick');
  if(vehCoSel){
    vehCoSel.onchange=()=>{
      const v=vehCoSel.value||'';
      catalogDriverCompanyId=v||null;
      catalogTab='vehicles';
      openCatalogs();
    };
  }
  const openFirstVehMissingParams=(btn)=>{
    if(!btn) return;
    const key=btn.getAttribute('data-first-veh')||'';
    if(!key) return;
    let v=fleetVehicleById(key);
    if(!v&&String(key).startsWith('idx-')) v=state.vehicles[+String(key).slice(4)];
    if(!v&&/^\d+$/.test(String(key))) v=state.vehicles[+key];
    if(!v){ alert('Авто не найдено'); return; }
    if(!v.id) v.id=uuid();
    openVehicleCard(v.id);
  };
  $('veh-params-fill-btn')&&($('veh-params-fill-btn').onclick=()=>openFirstVehMissingParams($('veh-params-fill-btn')));
  $('own-veh-add-open')&&($('own-veh-add-open').onclick=()=>{
    fleetVehAddFormOpen=true;
    catalogTab='vehicles';
    openCatalogs();
    setTimeout(()=>{ const p=$('own-veh-plate'); if(p) p.focus(); }, 0);
  });
  wireFinRuleButtons();
  $('fin-filter-open')&&($('fin-filter-open').onclick=()=>openFinTariffFilterModal());
  $('fin-add-rule')&&($('fin-add-rule').onclick=()=>{
    const finCo=catalogFinanceCompany();
    const fin=finCo?financeForCompanyId(finCo.id):normalizeFinance(state.finance);
    const wrap=$('fin-rules-wrap');
    if(!wrap) return;
    const empty=wrap.querySelector('.hint');
    if(empty) empty.remove();
    const rules=readCabinetTariffRulesFromDom();
    rules.push({id:typeof uuid==='function'?uuid():String(Date.now()), bodyTypeId:'board'});
    wrap.innerHTML=finRulesGroupsInnerHtml(rules, fin, new Set([rules[rules.length-1].id]));
    wireFinRuleButtons();
  });
  $('fin-save')&&($('fin-save').onclick=()=>{
    const co=catalogFinanceCompany();
    if(!co){ alert('Нет «нашей фирмы» для тарифа'); return; }
    const prev=financeForCompanyId(co.id);
    const next=normalizeFinance(Object.assign({}, prev, {
      markupPercent:+(($('fin-markup').value||'').replace(',','.')),
      logistFeePercent:+(($('fin-logist-fee')||{}).value||'').replace(',','.'),
      tariffRules:readCabinetTariffRulesFromDom(),
      byType:readCabinetTypeTariffs()
    }));
    co.finance=next;
    // глобальный state.finance — запасной для старых заказов без ownCompanyId
    const my=currentOwnCompany();
    if(my && my.id===co.id) state.finance=Object.assign({}, next);
    catalogFinanceCompanyId=co.id;
    recalculateOrderTariffsForCompany(co.id);
    bumpDataEpoch('tariff-recalc');
    persist();
    try{
      if(state.detailId && typeof openDetail==='function' && (state.orders||[]).some(o=>o.id===state.detailId)){
        openDetail(state.detailId);
      } else {
        catalogTab='finance';
        openCatalogs();
      }
    }catch(_){}
    flashCatOk();
  });
  wireFleetTrailerToggles($('catalogs-form'));
  wireCatalogVehicleFilters($('catalogs-form'));
  const ownBody=$('own-veh-body');
  if(ownBody){
    let wrap=$('own-veh-body-search-wrap');
    if(!wrap&&ownBody.parentElement){
      wrap=document.createElement('label');
      wrap.className='svc-full';
      wrap.id='own-veh-body-search-wrap';
      wrap.innerHTML='Поиск типа кузова<input id="own-veh-body-search" placeholder="Тент, реф…" autocomplete="off" />';
      ownBody.parentElement.insertBefore(wrap, ownBody);
      wireFleetBodyTypeSearch(ownBody,'own-veh-body-search');
    }
  }
}
