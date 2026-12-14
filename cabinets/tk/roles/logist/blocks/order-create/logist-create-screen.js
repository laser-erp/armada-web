/* Форма заявки: экран, привязки, проверка полей — перенесено из admin.js без изменений, фаза 7.4. */
async function openAdminCreateScreen(opts){
  if(!currentAdmin){ fillAdminLoginSelect(); show('admin-pin'); return; }
  const g=await billingGuardCurrentAdminWithServer('create_order');
  if(!g.ok){ alert(g.message); return; }
  const fromOrderId=opts&&opts.fromOrderId;
  resetCreateFormFields();
  fillCreateSelects();
  fillCustomerPickers();
  fillCreateRouteTemplateSelect('');
  if(fromOrderId){
    const src=(state.orders||[]).find(x=>x.id===fromOrderId);
    if(src){
      if(!canAdminSeeOrder(src)){ alert('Нет доступа к этому заказу'); return; }
      fillCreateFormFromOrder(src);
    } else fillCreateCopySelect('');
  }else{
    fillAddressPickers('');
    fillContactPickers('');
    fillCreateCopySelect('');
  }
  fillExecutorUI();
  wireVehicleAtHint('create');
  wireCreateCustomerInn();
  if(typeof wireCreateAddressFields==='function') wireCreateAddressFields();
  if(typeof wireCreatePricePreview==='function') wireCreatePricePreview();
  if(typeof wireCreateOrderPricingUi==='function') wireCreateOrderPricingUi();
  if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
  ['create-req-pay','create-req-l','create-req-w','create-req-h'].forEach(rid=>{
    const el=$(rid);
    if(!el||el.dataset.fleetReqHook) return;
    el.dataset.fleetReqHook='1';
    el.oninput=()=>fillCreateFleetSelects();
  });
  const createUnloadSame=$('create-unload-phone-same');
  const createLoadPhone=$('create-loading-contact-phone');
  if(createUnloadSame){
    createUnloadSame.onchange=()=>syncCreateUnloadPhoneFromLoad();
    syncCreateUnloadPhoneFromLoad();
  }
  if(createLoadPhone){
    createLoadPhone.oninput=()=>{
      if(createUnloadSame&&createUnloadSame.checked) syncCreateUnloadPhoneFromLoad();
    };
  }
  show('admin-create');
  highlightDay();
  const createScroll=document.querySelector('#admin-create .admin-form-scroll');
  if(createScroll) createScroll.scrollTop=0;
}
function bindAdminCreate(){
  // №184: на страницах без экрана логиста (customer-invite.html) кнопок нет — не падать
  if($('admin-new')) $('admin-new').onclick=()=>openAdminCreateScreen();
  if($('create-back')) $('create-back').onclick=()=>{ show('admin'); renderAdmin(); };
  document.querySelectorAll('[data-cday]').forEach(b=>b.onclick=()=>{ createDay=+b.dataset.cday; highlightDay(); });
  if($('create-save')) $('create-save').onclick=saveDispatcherOrder;
  const copySel=$('create-copy-from');
  if(copySel && !copySel._wired){
    copySel._wired=true;
    copySel.onchange=()=>{
      const id=copySel.value;
      if(!id){
        resetCreateFormFields();
        fillCreateSelects();
        fillCustomerPickers();
        fillAddressPickers('');
        fillContactPickers('');
        fillCreateRouteTemplateSelect('');
        fillExecutorUI();
        if(typeof updateCreatePricePreview==='function') updateCreatePricePreview();
        updateCreateFreeHint();
        return;
      }
      const o=(state.orders||[]).find(x=>x.id===id);
      if(o) fillCreateFormFromOrder(o);
    };
  }
  const routeTplSel=$('create-route-template');
  if(routeTplSel && !routeTplSel._wired){
    routeTplSel._wired=true;
    routeTplSel.onchange=()=>{
      if(routeTplSel.value) applyRouteTemplateToCreateForm(routeTplSel.value);
    };
  }
  const routeTplApply=$('create-route-template-apply');
  if(routeTplApply && !routeTplApply._wired){
    routeTplApply._wired=true;
    routeTplApply.onclick=()=>{
      const id=(routeTplSel&&routeTplSel.value)||'';
      if(!id){ alert('Выберите шаблон'); return; }
      applyRouteTemplateToCreateForm(id);
    };
  }
  const routeTplSave=$('create-route-template-save');
  if(routeTplSave && !routeTplSave._wired){
    routeTplSave._wired=true;
    routeTplSave.onclick=saveRouteTemplateFromCreateForm;
  }
  const routeTplDel=$('create-route-template-del');
  if(routeTplDel && !routeTplDel._wired){
    routeTplDel._wired=true;
    routeTplDel.onclick=deleteSelectedRouteTemplate;
  }
}
function syncCreateUnloadPhoneFromLoad(){
  const same=$('create-unload-phone-same');
  const loadEl=$('create-loading-contact-phone');
  const unloadEl=$('create-unloading-contact-phone');
  if(!unloadEl) return;
  const on=!!(same&&same.checked);
  if(on){
    if(loadEl) unloadEl.value=loadEl.value;
    unloadEl.readOnly=true;
    unloadEl.setAttribute('aria-readonly','true');
  }else{
    unloadEl.readOnly=false;
    unloadEl.removeAttribute('aria-readonly');
  }
}
function adminCreateOrderFieldErrors(){
  const errors=[];
  const add=msg=>{ if(msg&&!errors.includes(msg)) errors.push(msg); };
  const reqs=readOrderRequirementsFromCreate();
  const dimCheck=typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.validateOrderCargoDimsValues
    ?armadaVehiclePodbor.validateOrderCargoDimsValues(reqs)
    :{ok:!!(reqs.reqLengthM>0&&reqs.reqWidthM>0&&reqs.reqHeightM>0), errors:['Укажите длину, ширину и высоту груза (м)']};
  if(!dimCheck.ok) dimCheck.errors.forEach(add);
  const weightCheck=typeof armadaVehiclePodbor!=='undefined'&&armadaVehiclePodbor.validateOrderCargoWeight
    ?armadaVehiclePodbor.validateOrderCargoWeight({reqPayloadTons:reqs.reqPayloadTons})
    :{ok:!!(reqs.reqPayloadTons>0), errors:['Укажите вес груза (т)']};
  if(!weightCheck.ok) weightCheck.errors.forEach(add);
  if(!formatPhone((($('create-loading-contact-phone')||{}).value||'').trim())) add('Укажите телефон на погрузке');
  if(!formatPhone((($('create-unloading-contact-phone')||{}).value||'').trim())) add('Укажите телефон на выгрузке');
  return errors;
}
function highlightDay(){
  document.querySelectorAll('[data-cday]').forEach(b=>{
    const on=+b.dataset.cday===createDay;
    b.classList.toggle('on', on);
    b.style.background=on?'var(--accent)':'var(--field)';
    b.style.color=on?'#fff':'var(--text)';
  });
}
