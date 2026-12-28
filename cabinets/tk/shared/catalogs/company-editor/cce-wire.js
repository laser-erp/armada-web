/* Редактор компании в «Справочниках» (catalogCompanyEditorOpen из catalog-company-editor.js): кнопки и поля. Разделение 7.4, пачка 28 — код перенесён без изменений, локальные переменные переданы параметрами (contacts/vehicles/drivers — в общем объекте ed). */
function catalogCompanyEditorWire(c,box,f,ed,p){
    const {isOwn,isCust,isCarr}=f;
    const {paintContacts,paintOwnDrivers,paintOwnVehicles,paintVehicles,paintDrivers}=p;
    paintContacts(); paintOwnDrivers(); paintOwnVehicles(); paintVehicles(); paintDrivers();
    // 28.12.2026: на телефоне примеры писем — по тапу, чтобы «Портал и письма» не растягивал профиль.
    if(typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(max-width: 640px)').matches){ document.querySelectorAll('.co-email-more').forEach(d=>{ d.open=false; }); document.querySelectorAll('.cce-sec[open]').forEach(d=>{ d.open=false; }); }
    if((isOwn||isCarr)&&typeof window!=='undefined'&&window.armadaFleetRatesUi&&window.armadaFleetRatesUi.wireCompanyRatesByType){
      window.armadaFleetRatesUi.wireCompanyRatesByType(c, box);
    }
    if((isOwn||isCarr)&&typeof window!=='undefined'&&window.armadaFleetRatesUi&&window.armadaFleetRatesUi.wireCompanyPolicies){
      window.armadaFleetRatesUi.wireCompanyPolicies(c, box);
    }
    if(isCust&&typeof wireFrameworkContractPanel==='function') wireFrameworkContractPanel(c, box);
    const syncRoleVisibility=()=>{
      const customer=!!($('co-role-c')&&$('co-role-c').checked);
      const carrier=!!($('co-role-r')&&$('co-role-r').checked);
      const on=!!($('co-role-o')&&$('co-role-o').checked);
      $('co-customer-fields').style.display=customer?'block':'none';
      $('co-carrier-fields').style.display=carrier?'block':'none';
      const ownBox=$('co-own-fleet');
      const ownKind=$('co-own-kind');
      if(ownBox) ownBox.style.display=on?'block':'none';
      if(ownKind) ownKind.style.display=on?'block':'none';
      const setSec=(id,show)=>{ const el=$(id); if(el) el.style.display=show?'block':'none'; };
      setSec('cce-sec-portal',customer);
      setSec('cce-sec-park',on||carrier);
      setSec('co-customer-terms',customer);
    };
    $('co-role-c').onchange=syncRoleVisibility;
    $('co-role-r').onchange=syncRoleVisibility;
    $('co-role-o')&&($('co-role-o').onchange=syncRoleVisibility);
    if(typeof cceWireHeadSync==='function') cceWireHeadSync(c,ed);
    $('co-add-contact').onclick=()=>{ ed.contacts.push({id:uuid(),name:'',title:'',phones:[],isPrimary:!ed.contacts.length}); paintContacts(); };
    $('co-add-veh').onclick=()=>{ ed.vehicles.push({id:uuid(),plate:'',makeModel:'',bodyTypeId:null,payloadTons:null,hasTrailer:false,trailerPlate:'',bodyLengthM:null,bodyWidthM:null,bodyHeightM:null,loadingFloorHeightM:null}); paintVehicles(); };
    $('co-add-drv').onclick=()=>{ ed.drivers.push({id:uuid(),name:'',phone:'',vehicleId:null}); paintDrivers(); };
    $('co-cancel').onclick=()=>{
      catalogActiveCompanyId=null;
      setCatalogEditorOpen(false);
      box.classList.remove('show');
      box.innerHTML='';
      // единый кабинет: карточка контрагента открывалась из «Контрагентов» — возвращаемся к журналу
      if(typeof cabinetSettingsCounterpartyEdit!=='undefined' && cabinetSettingsCounterpartyEdit){
        cabinetSettingsCounterpartyEdit=false;
        cabinetSettingsPartnerRole=null;
        cabinetSettingsFromHub=true;
        if(typeof catalogDriverCompanyId!=='undefined') catalogDriverCompanyId=null;
        if(typeof openCabinetSettings==='function'){ openCabinetSettings('counterparties'); return; }
      }
      // единый кабинет: после закрытия карточки компании возвращаем полный список компаний кабинета
      if(typeof cabinetSettingsFromHub!=='undefined' && cabinetSettingsFromHub && typeof catalogDriverCompanyId!=='undefined') catalogDriverCompanyId=null;
      openCatalogs();
    };
    $('co-inn-lookup')&&($('co-inn-lookup').onclick=async()=>{
      const st=$('co-inn-status');
      const inn=(($('co-inn')||{}).value||'').trim();
      if(st) st.textContent='Загрузка…';
      try{
        const existing=findCompanyByInn(inn);
        if(existing && existing.id!==c.id){
          if(st) st.textContent='ИНН уже в справочнике: '+existing.name;
          return;
        }
        const party=await lookupPartyByInn(inn);
        const freshAddr=String(party.address||'').trim();
        const curAddr=String(($('co-address')||{}).value||'').trim();
        // 16.12: ЕГРЮЛ-поиск может вернуть только регион («Г.Санкт-Петербург») — не затираем им уже введённый полный адрес
        const freshRegionOnly=!!freshAddr && !/\d/.test(freshAddr);
        const keptFullAddress=freshRegionOnly&&/\d/.test(curAddr);
        if($('co-name')) $('co-name').value=party.name||($('co-name').value||'');
        if($('co-inn')) $('co-inn').value=party.inn||inn;
        if($('co-ogrn')) $('co-ogrn').value=party.ogrn||'';
        if($('co-kpp')) $('co-kpp').value=party.kpp||'';
        if($('co-address')) $('co-address').value=keptFullAddress?curAddr:(freshAddr||curAddr);
        if(st) st.textContent=keptFullAddress
          ? 'Реквизиты загружены; введённый полный адрес сохранён'
          : (freshRegionOnly?('Реквизиты загружены; адрес — только регион, впишите улицу и дом'):'Реквизиты загружены');
        if(typeof Event==='function') ['co-name','co-inn','co-ogrn','co-kpp'].forEach(id=>{ const el=$(id); if(el&&typeof el.dispatchEvent==='function') el.dispatchEvent(new Event('input',{bubbles:true})); });
      }catch(err){
        if(st) st.textContent=String(err.message||err);
      }
    });
    const portalInviteBtn=$('co-portal-invite');
    if(portalInviteBtn) portalInviteBtn.onclick=async()=>{
      if(!c.id){ alert('Сначала сохраните карточку заказчика'); return; }
      if(typeof armadaApiCreateCustomerPortalInvite!=='function'){
        alert('Приглашения доступны при работе через сервер (API).');
        return;
      }
      portalInviteBtn.disabled=true;
      const res=await armadaApiCreateCustomerPortalInvite(c.id);
      portalInviteBtn.disabled=false;
      if(!res.ok){ alert(res.message||'Не удалось создать ссылку'); return; }
      const exp=res.expiresAt?new Date(res.expiresAt).toLocaleDateString('ru-RU'):'7 дней';
      const lastEl=$('co-portal-invite-last');
      if(lastEl && res.url){
        lastEl.hidden=false;
        lastEl.innerHTML=`Последняя ссылка (до ${esc(exp)}): <a href="${esc(res.url)}" target="_blank" rel="noopener">${esc(res.url)}</a>`;
      }
      if(/\/z\/invite\//i.test(String(res.url||''))){
        try{ c.lastPortalInviteUrl=res.url; }catch(_){}
      }
      openShareSheet({
        kind:'customerPortalInvite',
        url:res.url,
        title:'Регистрация заказчика',
        carrier:c.name||'Заказчик',
        expires:exp
      });
    };
}
