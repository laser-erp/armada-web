/* Редактор компании в «Справочниках» (catalogCompanyEditorOpen из catalog-company-editor.js): кнопка «Сохранить». Разделение 7.4, пачка 28 — код перенесён без изменений, локальные переменные переданы параметрами (contacts/vehicles/drivers — в общем объекте ed). */
function catalogCompanyEditorSaveHandler(c,box,f,ed,allCabinets){
    const {isCarr,catalogSid}=f;
    return async()=>{
      const name=($('co-name').value||'').trim();
      if(!name){ alert('Укажите название'); return; }
      const roles=[];
      if($('co-role-o')&&$('co-role-o').checked) roles.push('own');
      if($('co-role-c').checked) roles.push('customer');
      if($('co-role-r').checked) roles.push('carrier');
      if(typeof isForeignCanonicalOwnCompany==='function'&&isForeignCanonicalOwnCompany(c)&&!roles.includes('own')){
        const sp=typeof spaceForCanonicalOwnCompany==='function'?spaceForCanonicalOwnCompany(c):null;
        alert(`Нельзя снять «Наша фирма» — это кабинет «${sp&&sp.name||'другого перевозчика'}». Для контрагента в Армаде создайте новую карточку (+) в фильтре «ООО «Армада»».`);
        return;
      }
      if(typeof isCanonicalOwnCompany==='function'&&isCanonicalOwnCompany(c)&&!roles.includes('own')){
        alert('Нельзя снять «Наша фирма» у основной компании кабинета. Для партнёра — отдельный админ в «Активность».');
        return;
      }
      if(!roles.length){ alert('Выберите роль: наша фирма / заказчик / перевозчик'); return; }
      // read contacts from DOM
      ed.contacts=ed.contacts.map((p,i)=>{
        const nameEl=document.querySelector(`[data-cn="${i}"]`);
        const titleEl=document.querySelector(`[data-ct="${i}"]`);
        const phoneEl=document.querySelector(`[data-cp="${i}"]`);
        const primEl=document.querySelector(`[data-cprim="${i}"]`);
        const nm=(nameEl&&nameEl.value||'').trim();
        const ph=formatPhone((phoneEl&&phoneEl.value||'').trim());
        return {id:p.id||uuid(), name:nm, title:(titleEl&&titleEl.value||'').trim(), phones:ph?[{id:uuid(),number:ph,label:''}]:[], isPrimary:!!(primEl&&primEl.checked)};
      }).filter(p=>p.name);
      for(let vi=0;vi<ed.vehicles.length;vi++){
        const hasTr=!!document.querySelector(`[data-vtrailer="${vi}"]`)?.checked;
        if(hasTr){
          let tpl=String(document.querySelector(`[data-vtrailer-plate="${vi}"]`)?.value||'').trim();
          if(!tpl){ alert('Укажите госномер прицепа'); return; }
          const tr=tpl===String((ed.vehicles[vi]||{}).trailerPlate||'').trim()?{ok:true}:parseRuPlateFromForm(tpl, 'Прицеп'); // не трогали — не проверяем (23.11)
          if(!tr.ok){ alert(tr.message); return; }
        }
      }
      try{
        ed.vehicles=ed.vehicles.map((v,i)=>{
          let plate=(document.querySelector(`[data-vp="${i}"]`)?.value||'').trim();
          // Евгений 23.11: профиль не сохранялся из-за старой тестовой машины с латинским номером — проверяем только изменённые номера
          if(plate&&plate!==String(v.plate||'').trim()){
            const pr=parseRuPlateFromForm(plate, 'Госномер');
            if(!pr.ok){ alert(pr.message); throw new Error('plate'); }
            plate=pr.plate;
          }
          const makeModel=(document.querySelector(`[data-vm="${i}"]`)?.value||'').trim();
          const bodyTypeId=(document.querySelector(`[data-vbody="${i}"]`)?.value||'').trim()||null;
          const hasTrailer=!!document.querySelector(`[data-vtrailer="${i}"]`)?.checked;
          let trailerPlate=hasTrailer?String(document.querySelector(`[data-vtrailer-plate="${i}"]`)?.value||'').trim():'';
          if(hasTrailer&&trailerPlate&&trailerPlate!==String(v.trailerPlate||'').trim()){
            const tr=parseRuPlateFromForm(trailerPlate, 'Прицеп');
            if(!tr.ok){ alert(tr.message); throw new Error('plate'); }
            trailerPlate=tr.plate;
          }
          const num=id=>{ const raw=document.querySelector(`[data-${id}="${i}"]`)?.value||''; const n=+String(raw).replace(',','.'); return n>0?n:null; };
          const loadingFloorHeightM=fleetVehicleHeightUiMode(bodyTypeId)==='open'?num('vfloor'):null;
          // масса по СТС → грузоподъёмность (cabinets/shared/vehicle-sts-mass.js); ошибка показана под полем
          const stsRes=typeof vehicleStsMassRead==='function'
            ?vehicleStsMassRead(document.querySelector(`[data-vsts-max="${i}"]`), document.querySelector(`[data-vsts-curb="${i}"]`), document.querySelector(`[data-vpay="${i}"]`), document.querySelector(`[data-vsts-err="${i}"]`), document.querySelector(`[data-vaxles="${i}"]`))
            :{ok:true};
          if(!stsRes.ok) throw new Error('plate');
          return {id:v.id||uuid(), plate, makeModel, bodyTypeId, hasTrailer, trailerPlate, payloadTons:num('vpay'), stsMaxMassKg:stsRes.stsMaxMassKg??null, stsCurbMassKg:stsRes.stsCurbMassKg??null, axles:stsRes.axles??null, bodyLengthM:num('vl'), bodyWidthM:num('vw'), bodyHeightM:num('vh'), loadingFloorHeightM};
        }).filter(v=>v.plate);
      }catch(e){
        if(e&&e.message==='plate') return;
        throw e;
      }
      for(let vi=0; vi<ed.vehicles.length; vi++){
        const vv=ed.vehicles[vi];
        const miss=typeof vehicleMissingRequiredParams==='function'?vehicleMissingRequiredParams(vv):[];
        if(miss.length){
          highlightFleetVehicleMissing(miss, fleetVehicleFieldIdsCompany(vi), box);
          alert(typeof vehicleRequiredParamsMessage==='function'?vehicleRequiredParamsMessage(miss):('Заполните: '+miss.join(', ')));
          return;
        }
      }
      ed.drivers=ed.drivers.map((d,i)=>{
        const name=(document.querySelector(`[data-dn="${i}"]`)?.value||'').trim();
        const phone=formatPhone((document.querySelector(`[data-dp="${i}"]`)?.value||'').trim());
        return {id:d.id||uuid(), name, phone, vehicleId:d.vehicleId||null};
      }).filter(d=>d.name);
      // телефоны водителей фирмы из блока карточки
      document.querySelectorAll('[data-own-dp]').forEach(inp=>{
        const idx=+inp.dataset.ownDp;
        if(!(idx>=0) || !state.drivers[idx]) return;
        state.drivers[idx].phone=formatPhone((inp.value||'').trim());
      });
      // контакт с тем же ФИО → телефон водителя этой фирмы
      if(roles.includes('own') && c.id){
        ed.contacts.forEach(p=>{
          const ph=contactPhone(p);
          if(!ph || !p.name) return;
          const rec=findDriverRecord(p.name, c.id);
          if(rec) rec.phone=ph;
        });
      }
      const loads=uniqAddrs((($('co-loads')||{}).value||'').split(/\n/));
      const unloads=uniqAddrs((($('co-unloads')||{}).value||'').split(/\n/));
      const innRaw=String((($('co-inn')||{}).value||'')).replace(/\D/g,'');
      const liveCo=findCompanyById(c.id);
      const contractSigned=roles.includes('customer')&&liveCo&&typeof customerFrameworkContractSigned==='function'?customerFrameworkContractSigned(liveCo):false;
      const prevFc=typeof normalizeFrameworkContract==='function'?normalizeFrameworkContract(liveCo&&liveCo.frameworkContract||c.frameworkContract):{status:'none'};
      const frameworkContract=prevFc;
      if(roles.includes('customer') && $('co-portal-enabled')&&$('co-portal-enabled').checked){
        const pp=(($('co-portal-pin')||{}).value||'').trim();
        // №140: PIN хранится на сервере (хэш) и в карточку не возвращается — пустое поле у включённого портала = PIN без изменений
        const portalWasOn=!!(c&&c.portalEnabled&&c.portalPhone);
        if(pp&&!/^\d{4,8}$/.test(pp)){ alert('PIN портала — от 4 до 8 цифр'); return; }
        if(!pp&&!portalWasOn){ alert('Для портала заказчика PIN от 4 цифр'); return; }
        const ph=formatPhone((($('co-portal-phone')||{}).value||'').trim());
        if(!ph){ alert('Укажите телефон для входа в портал'); return; }
      }
      const emailNotify={};
      if(roles.includes('customer')) EMAIL_NOTIFY_KEYS.forEach(k=>{ const el=$('co-email-'+k); if(!el||!el.checked) emailNotify[k]=false; });
      const savedId=c.id;
      const catalogSidForDup=c.spaceId||catalogSid||currentSpaceId();
      const custDupOk=await guardCustomerDuplicateBeforeSave({
        id:savedId, name, inn:innRaw,
        portalPhone:formatPhone((($('co-portal-phone')||{}).value||'').trim()),
        contacts: ed.contacts,
      }, { spaceId:catalogSidForDup, excludeId:savedId });
      if(!custDupOk) return;
      let syncedVehicleIds=[];
      if(isCarr&&c.id){
        syncedVehicleIds=syncFleetVehiclesFromEditor(c.id, ed.vehicles, {companyName:name, spaceId:c.spaceId||catalogSid||currentSpaceId()})||[];
        // 16.12: правки машин в «Профиле компании» не должны затираться ответом сохранения компании (applyPayload):
        // pending-защита до PATCH + отдельный push после сохранения компании (см. persist() ниже).
        if(typeof markLocalVehiclePending==='function') syncedVehicleIds.forEach(id=>markLocalVehiclePending(id));
      }
      upsertCompany({...(typeof cceTaxFieldsFromForm==='function'?cceTaxFieldsFromForm():{}),
        id:c.id, name, roles, note:($('co-note').value||'').trim(),
        inn:innRaw, ogrn:(($('co-ogrn')||{}).value||'').trim(),
        kpp:(($('co-kpp')||{}).value||'').trim(),
        address:(($('co-address')||{}).value||'').trim(),
        postalAddress:(($('co-postal-address')||{}).value||'').trim(),
        docEmail:(($('co-doc-email')||{}).value||'').trim(),
        emailNotify:roles.includes('customer')?emailNotify:undefined,
        // логист сохранил карточку — изменения заказчика просмотрены
        requisitesSeenAt:c.requisitesChangedByCustomerAt?new Date().toISOString():(c.requisitesSeenAt||undefined),
        contacts: ed.contacts, vehicles: ed.vehicles, drivers: ed.drivers,
        loadingAddresses:roles.includes('customer')?loads:[],
        unloadingAddresses:roles.includes('customer')?unloads:[],
        phones:c.phones||[],
        spaceId:c.spaceId||catalogSid||currentSpaceId(),
        logistKind:roles.includes('own')?(($('co-dispatcher')||{}).checked?'broker':'staff'):null,
        vatPayer:roles.includes('own')?(($('co-vat-payer')||{}).value==='vat'?'vat':'none'):null, clientPaymentForm:roles.includes('customer')?(['cash','withoutVat','withVat'].includes((($('co-client-payment-form')||{}).value||''))?(($('co-client-payment-form')||{}).value||''):''):null,
        portalEnabled:roles.includes('customer')&&!!($('co-portal-enabled')&&$('co-portal-enabled').checked),
        portalPhone:formatPhone((($('co-portal-phone')||{}).value||'').trim()),
        portalPin:(($('co-portal-pin')||{}).value||'').trim(),
        contractSigned,
        frameworkContract:roles.includes('customer')?frameworkContract:undefined,
        bank:normalizeCompanyBank({
          bankName:(($('co-bank-name')||{}).value||'').trim(),
          bankBik:(($('co-bank-bik')||{}).value||'').trim(),
          bankAccount:(($('co-bank-account')||{}).value||'').trim(),
          bankCorrAccount:(($('co-bank-corr')||{}).value||'').trim()
        }),
        ratesByType:Array.isArray(c.ratesByType)?c.ratesByType:[]
      });
      if(typeof migrateStripSpuriousOwnRoles==='function') migrateStripSpuriousOwnRoles();
      // 14.12 (Евгений): у заказчика сразу заводим договор перевозки (черновик), если его ещё нет;
      // одновременно действующий договор перевозки у заказчика — только один (см. enforceSingleActiveCarriageContract)
      let autoContract=null;
      if(roles.includes('customer') && typeof contractsForCounterparty==='function' && typeof createMainContractDraft==='function' && !contractsForCounterparty(c.id).length){
        try{
          const sidAuto=c.spaceId||catalogSid||currentSpaceId();
          autoContract=createMainContractDraft({counterpartyId:c.id, ourCompanyId:resolveOurCompanyIdForSpace(sidAuto), spaceId:sidAuto});
        }catch(_){}
      }
      bumpDataEpoch('save-company');
      const saveBtn=$('co-save');
      const prevLabel=saveBtn&&saveBtn.textContent;
      if(saveBtn){ saveBtn.disabled=true; saveBtn.textContent='…'; }
      let saveResult={ ok:navigator.onLine!==false, offline:navigator.onLine===false };
      if(typeof persistCompanyImmediate==='function'){
        saveResult=await persistCompanyImmediate(savedId);
      } else {
        persist();
      }
      // 16.12: машины из редактора компании, помеченные pending, отправляем отдельным push (entity PATCH).
      if(syncedVehicleIds.length&&typeof persist==='function') persist();
      if(saveBtn){ saveBtn.disabled=false; saveBtn.textContent=prevLabel||'Сохранить'; }
      if(cabinetSettingsCounterpartyEdit){
        cabinetSettingsCounterpartyEdit=false;
        cabinetSettingsPartnerRole=null;
        cabinetSettingsFromHub=true;
        if(typeof openCabinetSettings==='function') openCabinetSettings('counterparties');
        else openCatalogs();
      } else if(typeof cabinetSettingsPartnerRole==='string'){
        cabinetSettingsPartnerRole=null;
        openCatalogs();
      } else {
        openCatalogs();
      }
      if(saveResult.ok){
        flashCatOk('Сохранено'+(autoContract?`, создан договор ${autoContract.contractNumber} (черновик)` : ''));
      } else {
        flashCatOk(saveResult.offline?'Сохранено локально — нет связи с сервером':'Сохранено локально — не синхронизировано с сервером', true);
      }
      const saved=findCompanyById(savedId);
      if(saved&&!cabinetSettingsFromHub) catalogCompanyEditorOpen(saved, allCabinets);
      else if(saved&&cabinetSettingsFromHub&&!cabinetSettingsCounterpartyEdit&&catalogTab==='companies'
        &&document.querySelector&&document.querySelector('#admin-catalogs-screen.show')
        &&typeof catalogCompanyEditorOpen==='function'){
        // единый кабинет: после сохранения в «Компании» карточка остаётся открытой (1 компания — сразу карточка)
        catalogCompanyEditorOpen(saved, allCabinets);
      }
    };
}
