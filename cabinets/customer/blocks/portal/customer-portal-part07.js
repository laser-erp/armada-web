/* АРМАДА customer-portal — блок 07 */
function customerFormReadyToSubmit(){
  if(!readCustomerVehicleAt()) return false;
  const load=(($('cust-load')||{}).value||'').trim();
  const unload=(($('cust-unload')||{}).value||'').trim();
  if(!load||!unload) return false;
  if(!customerSelectedVehicleTypes().length) return false;
  if(!(($('cust-cargo-text')||{}).value||'').trim()) return false;
  if(!(customerWeightTons()>0)) return false;
  return true;
}
function setCustomerChecklistItem(step, done, partial, detail){
  const item=document.querySelector(`.cust-checklist-item[data-cust-step="${step}"]`);
  const detailEl=$(`cust-check-${step}`);
  if(detailEl) detailEl.textContent=detail||'';
  if(item){
    item.classList.toggle('is-done', !!done);
    item.classList.toggle('is-partial', !!partial&&!done);
  }
}
function paintCustomerFormChecklist(){
  if(!$('cust-form-checklist')) return;
  const vehicleAt=!!readCustomerVehicleAt();
  const load=(($('cust-load')||{}).value||'').trim();
  const unload=(($('cust-unload')||{}).value||'').trim();
  const routeDone=!!(load&&unload);
  const routePartial=!!(load||unload);
  const vtypes=customerSelectedVehicleTypes();
  const cargo=(($('cust-cargo-text')||{}).value||'').trim();
  const tons=customerWeightTons();
  const cargoDone=!!(cargo&&tons>0);
  const cargoPartial=!!(cargo||tons>0);
  const datePartial=!!(($('cust-vehicle-date')||{}).value||'').trim()||!!(($('cust-vehicle-time')||{}).value||'').trim();
  setCustomerChecklistItem('vehicle', vehicleAt, !vehicleAt&&datePartial, customerVehicleChecklistDetail());
  setCustomerChecklistItem('route', routeDone, routePartial&&!routeDone, customerRouteChecklistDetail());
  setCustomerChecklistItem('transport', vtypes.length>0, false, vtypes.length?customerTransportChecklistSummary():'не заполнено');
  setCustomerChecklistItem('cargo', cargoDone, cargoPartial&&!cargoDone, customerCargoChecklistDetail());
  setCustomerChecklistItem('terms', true, false, customerTermsChecklistDetail());
  const ready=customerFormReadyToSubmit();
  const sideSubmit=$('cust-checklist-submit');
  if(sideSubmit) sideSubmit.disabled=!ready;
  // 17.12: счётчик «N из 5» в шапке чек-листа
  const countEl=$('cust-checklist-count');
  if(countEl){
    const done=document.querySelectorAll('.cust-checklist-item.is-done').length;
    countEl.textContent=`${done} из 5`;
  }
}
function wireCustomerFormChecklist(){
  document.querySelectorAll('.cust-checklist-item[data-cust-step]').forEach(btn=>{
    if(btn.dataset.scrollWired) return;
    btn.dataset.scrollWired='1';
    btn.onclick=()=>{
      const block=document.querySelector(`.cust-form-block[data-cust-step="${btn.dataset.custStep}"]`);
      if(block) block.scrollIntoView({behavior:'smooth', block:'start'});
    };
  });
  const sideSubmit=$('cust-checklist-submit');
  if(sideSubmit&&!sideSubmit.dataset.wired){
    sideSubmit.dataset.wired='1';
    sideSubmit.onclick=()=>{ const btn=$('cust-submit'); if(btn) btn.click(); };
  }
}
function customerPrimaryBodyType(types){
  types=types||customerSelectedVehicleTypes();
  if(types.some(id=>CUST_REFR_VTYPE_IDS.includes(id)||id==='reefer_meat')) return 'reefer';
  if(types.includes('isotherm') && !types.some(id=>CUST_CLOSED_VTYPE_IDS.includes(id))) return 'reefer';
  if(types.includes('dump')||types.includes('grain')) return 'dump';
  if(types.some(id=>CUST_OPEN_VTYPE_IDS.includes(id))) return 'board';
  for(const id of types){
    const meta=typeof custVehicleTypeMeta==='function'?custVehicleTypeMeta(id):null;
    if(meta&&meta.mapTo) return meta.mapTo;
  }
  if(types.length) return 'tent';
  return 'tent';
}
function applyRearOnlyVehicleTypeRules(){
  const types=customerSelectedVehicleTypes();
  const needRear=types.some(id=>CUST_REAR_AUTO_VTYPE_IDS.has(id));
  if(needRear){
    setCustomerLoadMethod('rear', true);
    setCustomerUnloadMethod('rear', true);
  }
}
function syncCustomerVehicleTypeUi(){
  const types=customerSelectedVehicleTypes();
  const hid=$('cust-body-type');
  if(hid) hid.value=customerPrimaryBodyType(types);
  setCustomerLoadUnloadEnabled(types.length>0);
  paintCustomerLoadMethodOptions();
  syncCustomerClosedAllCheckbox();
  syncCustomerRefrAllCheckbox();
  syncCustomerOpenAllCheckbox();
  paintCustomerIsothermHighlight();
  paintCustomerFormChecklist();
}
function syncCustomerBodyType(){
  syncCustomerVehicleTypeUi();
}
function resetCustomerVehicleTypes(){
  document.querySelectorAll('#cust-vehicle-types [data-vtype]').forEach(el=>{ el.checked=false; });
  document.querySelectorAll('#cust-load-methods [data-load]').forEach(el=>{ el.checked=false; });
  document.querySelectorAll('#cust-unload-methods [data-unload]').forEach(el=>{ el.checked=false; });
  const master=$('cust-vtype-closed-all');
  if(master) master.checked=false;
  const refrMaster=$('cust-vtype-refr-all');
  if(refrMaster) refrMaster.checked=false;
  const openMaster=$('cust-vtype-open-all');
  if(openMaster) openMaster.checked=false;
  ['cust-load-match-all','cust-unload-match-all'].forEach(id=>{
    const el=$(id); if(el){ el.checked=false; el.disabled=true; }
  });
  setCustomerLoadUnloadEnabled(false);
  const hid=$('cust-body-type');
  if(hid) hid.value='tent';
  syncCustomerVehicleTypeUi();
}
function wireCustomerVehicleTypeChange(el){
  if(!el.checked) clearCustomerLoadUnloadMethods();
  else if(CUST_REAR_AUTO_VTYPE_IDS.has(el.dataset.vtype)) applyRearOnlyVehicleTypeRules();
  if(CUST_MASTER_VTYPE_IDS.includes(el.dataset.vtype)||el.dataset.vtype===CUST_ISOTHERM_VTYPE_ID) syncCustomerClosedAllCheckbox();
  if(CUST_REFR_VTYPE_IDS.includes(el.dataset.vtype)||el.dataset.vtype===CUST_ISOTHERM_VTYPE_ID||el.dataset.vtype==='reefer_meat') syncCustomerRefrAllCheckbox();
  if(CUST_OPEN_VTYPE_IDS.includes(el.dataset.vtype)) syncCustomerOpenAllCheckbox();
  syncCustomerVehicleTypeUi();
  customerChatSyncFromForm();
  updateCustomerPricePreview();
  paintCustomerFleetOptions();
  filterCustomerVtypeSearch(($('cust-vtype-search')||{}).value||'');
  scheduleCustomerOrderDraftSave();
}
function initCustomerVtypeExtraList(){
  const box=$('cust-vtype-extra-list');
  if(!box||box.dataset.ready) return;
  box.dataset.ready='1';
  const extras=typeof custExtraVehicleTypes==='function'?custExtraVehicleTypes():[];
  box.innerHTML=`<div class="cust-vtype-extra-head">Другие типы кузова</div>${
    extras.map(t=>`<label class="cust-vtype-item cust-vtype-extra"><input type="checkbox" data-vtype="${esc(t.id)}" /> ${esc(t.ati)}</label>`).join('')
  }`;
  box.querySelectorAll('[data-vtype]').forEach(el=>{ el.onchange=()=>wireCustomerVehicleTypeChange(el); });
}
function filterCustomerVtypeSearch(raw){
  const q=String(raw||'').trim().toLowerCase();
  const bodyList=$('cust-vtype-body-list');
  const extraBox=$('cust-vtype-extra-list');
  if(!bodyList) return;
  const searching=!!q;
  bodyList.querySelectorAll('.cust-vtype-master, .cust-vtype-tree, .cust-vtype-isotherm').forEach(el=>{
    if(el.closest('#cust-vtype-extra-list')) return;
    el.hidden=searching;
  });
  bodyList.querySelectorAll('.cust-vtype-item').forEach(lbl=>{
    if(lbl.closest('#cust-vtype-extra-list')) return;
    const inp=lbl.querySelector('[data-vtype]');
    const meta=typeof custVehicleTypeMeta==='function'?custVehicleTypeMeta(inp&&inp.dataset.vtype):null;
    const match=!searching||(meta&&typeof custVtypeMatchesQuery==='function'?custVtypeMatchesQuery(meta,q):lbl.textContent.toLowerCase().includes(q));
    lbl.hidden=!match;
  });
  if(extraBox){
    extraBox.hidden=!searching;
    if(searching){
      extraBox.querySelectorAll('.cust-vtype-item').forEach(lbl=>{
        const inp=lbl.querySelector('[data-vtype]');
        const meta=typeof custVehicleTypeMeta==='function'?custVehicleTypeMeta(inp&&inp.dataset.vtype):null;
        lbl.hidden=!(meta&&typeof custVtypeMatchesQuery==='function'&&custVtypeMatchesQuery(meta,q));
      });
    }
  }
}
function wireCustomerVtypeSearch(){
  initCustomerVtypeExtraList();
  const wrap=$('cust-vtype-search-wrap');
  const toggle=$('cust-vtype-search-toggle');
  const inp=$('cust-vtype-search');
  if(toggle&&wrap&&!toggle.dataset.wired){
    toggle.dataset.wired='1';
    toggle.onclick=()=>{
      wrap.classList.remove('cust-vtype-search-collapsed');
      toggle.setAttribute('aria-expanded','true');
      if(inp){
        inp.hidden=false;
        inp.focus();
        filterCustomerVtypeSearch(inp.value);
      }
    };
  }
  if(!inp||inp.dataset.wired) return;
  inp.dataset.wired='1';
  inp.oninput=()=>filterCustomerVtypeSearch(inp.value);
  inp.onsearch=()=>filterCustomerVtypeSearch(inp.value);
}
