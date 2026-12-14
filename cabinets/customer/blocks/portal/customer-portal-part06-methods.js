/* АРМАДА customer-portal — способы погрузки/выгрузки и типы кузова в форме заказа (выбор, галочки, подсветка). Фаза 7.4: деление customer-portal-part06.js, перенос без изменений. */
function customerLoadMatchAll(){
  const el=$('cust-load-match-all');
  return !!(el&&el.checked);
}
function customerUnloadMatchAll(){
  const el=$('cust-unload-match-all');
  return !!(el&&el.checked);
}
function clearCustomerLoadUnloadMethods(){
  document.querySelectorAll('#cust-load-methods [data-load]').forEach(el=>{ el.checked=false; });
  document.querySelectorAll('#cust-unload-methods [data-unload]').forEach(el=>{ el.checked=false; });
}
function setCustomerLoadUnloadEnabled(on){
  document.querySelectorAll('#cust-load-methods [data-load], #cust-unload-methods [data-unload]').forEach(el=>{ el.disabled=!on; });
  ['cust-load-match-all','cust-unload-match-all'].forEach(id=>{
    const el=$(id);
    if(el){
      el.disabled=!on;
      if(!on) el.checked=false;
    }
  });
  ['cust-load-col','cust-unload-col'].forEach(id=>{
    const col=$(id);
    if(col) col.classList.toggle('is-disabled', !on);
  });
}

function customerSelectedVehicleTypes(){
  return [...document.querySelectorAll('#cust-vehicle-types [data-vtype]:checked')].map(el=>el.dataset.vtype).filter(Boolean);
}
function customerSelectedLoadMethods(){
  return [...document.querySelectorAll('#cust-load-methods [data-load]:checked')].map(el=>el.dataset.load).filter(Boolean);
}
function customerSelectedUnloadMethods(){
  return [...document.querySelectorAll('#cust-unload-methods [data-unload]:checked')].map(el=>el.dataset.unload).filter(Boolean);
}
function setCustomerLoadMethod(id, on){
  const el=document.querySelector(`#cust-load-methods [data-load="${id}"]`);
  if(el) el.checked=!!on;
}
function setCustomerUnloadMethod(id, on){
  const el=document.querySelector(`#cust-unload-methods [data-unload="${id}"]`);
  if(el) el.checked=!!on;
}
function setCustomerIsotherm(on){
  const el=document.querySelector(`#cust-vehicle-types [data-vtype="${CUST_ISOTHERM_VTYPE_ID}"]`);
  if(el) el.checked=!!on;
}
function syncCustomerClosedAllCheckbox(){
  const master=$('cust-vtype-closed-all');
  if(!master) return;
  master.checked=CUST_CLOSED_MASTER_IDS.every(id=>{
    const el=document.querySelector(`#cust-vehicle-types [data-vtype="${id}"]`);
    return el&&el.checked;
  });
}
function setCustomerClosedVehicleTypes(on){
  CUST_MASTER_VTYPE_IDS.forEach(id=>{
    const el=document.querySelector(`#cust-vehicle-types [data-vtype="${id}"]`);
    if(el) el.checked=!!on;
  });
  if(on) setCustomerIsotherm(true);
  else{
    const anyRefr=CUST_REFR_VTYPE_IDS.some(id=>{
      const el=document.querySelector(`#cust-vehicle-types [data-vtype="${id}"]`);
      return el&&el.checked;
    });
    if(!anyRefr) setCustomerIsotherm(false);
  }
}
function syncCustomerRefrAllCheckbox(){
  const master=$('cust-vtype-refr-all');
  if(!master) return;
  master.checked=CUST_REFR_MASTER_IDS.every(id=>{
    const el=document.querySelector(`#cust-vehicle-types [data-vtype="${id}"]`);
    return el&&el.checked;
  });
}
function setCustomerRefrVehicleTypes(on){
  CUST_REFR_VTYPE_IDS.forEach(id=>{
    const el=document.querySelector(`#cust-vehicle-types [data-vtype="${id}"]`);
    if(el) el.checked=!!on;
  });
  if(on) setCustomerIsotherm(true);
  else{
    const anyClosed=CUST_MASTER_VTYPE_IDS.some(id=>{
      const el=document.querySelector(`#cust-vehicle-types [data-vtype="${id}"]`);
      return el&&el.checked;
    });
    if(!anyClosed) setCustomerIsotherm(false);
  }
}
function syncCustomerOpenAllCheckbox(){
  const master=$('cust-vtype-open-all');
  if(!master) return;
  master.checked=CUST_OPEN_MASTER_IDS.every(id=>{
    const el=document.querySelector(`#cust-vehicle-types [data-vtype="${id}"]`);
    return el&&el.checked;
  });
}
function setCustomerOpenVehicleTypes(on){
  CUST_OPEN_VTYPE_IDS.forEach(id=>{
    const el=document.querySelector(`#cust-vehicle-types [data-vtype="${id}"]`);
    if(el) el.checked=!!on;
  });
}
function paintCustomerIsothermHighlight(){
  const el=document.querySelector(`#cust-vehicle-types [data-vtype="${CUST_ISOTHERM_VTYPE_ID}"]`);
  const wrap=el&&el.closest('.cust-vtype-isotherm');
  if(wrap) wrap.classList.toggle('is-highlight', !!(el&&el.checked));
}
function customerLoadMethodsLabel(ids){
  return (ids||[]).map(id=>typeof custLoadMethodLabel==='function'?custLoadMethodLabel(id):id).join(', ');
}
