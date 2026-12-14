/* АРМАДА customer-portal — форма заказа: типы кузова, груз, вес, объём, температура. Фаза 7.4: деление customer-portal-part08.js, перенос без изменений. */
function wireCustomerVehicleTypes(){
  const master=$('cust-vtype-closed-all');
  if(master){
    master.onchange=()=>{
      setCustomerClosedVehicleTypes(master.checked);
      if(!master.checked) clearCustomerLoadUnloadMethods();
      else applyRearOnlyVehicleTypeRules();
      syncCustomerVehicleTypeUi();
      updateCustomerPricePreview();
      paintCustomerFleetOptions();
    };
  }
  const refrMaster=$('cust-vtype-refr-all');
  if(refrMaster){
    refrMaster.onchange=()=>{
      setCustomerRefrVehicleTypes(refrMaster.checked);
      if(!refrMaster.checked) clearCustomerLoadUnloadMethods();
      else applyRearOnlyVehicleTypeRules();
      syncCustomerVehicleTypeUi();
      updateCustomerPricePreview();
      paintCustomerFleetOptions();
    };
  }
  const openMaster=$('cust-vtype-open-all');
  if(openMaster){
    openMaster.onchange=()=>{
      setCustomerOpenVehicleTypes(openMaster.checked);
      if(!openMaster.checked) clearCustomerLoadUnloadMethods();
      syncCustomerVehicleTypeUi();
      updateCustomerPricePreview();
      paintCustomerFleetOptions();
    };
  }
  document.querySelectorAll('#cust-vehicle-types [data-vtype]').forEach(el=>{
    el.onchange=()=>wireCustomerVehicleTypeChange(el);
  });
  document.querySelectorAll('#cust-load-methods [data-load], #cust-unload-methods [data-unload]').forEach(el=>{
    el.onchange=()=>{ updateCustomerPricePreview(); paintCustomerFleetOptions(); scheduleCustomerOrderDraftSave(); customerChatSyncFromForm(); };
  });
  setCustomerLoadUnloadEnabled(false);
}
function inferCargoKindFromText(text){
  const q=String(text||'').toLowerCase();
  if(/продукт|молок|мяс|рыб|овощ|фрукт|холод|замороз/.test(q)) return 'food';
  if(/сып|навал|песок|щеб|зер|уголь|руда/.test(q)) return 'bulk';
  if(/гидроцилинд|гидро.?цилинд|труб(?:а|ы)?|балк|металлопрокат|негабарит|длинномер/.test(q)) return 'other';
  if(/другое|проч/.test(q)) return 'other';
  return 'general';
}
function syncCustomerCargoKind(){
  const text=(($('cust-cargo-text')||{}).value||'').trim();
  const hid=$('cust-cargo-kind');
  let kind=inferCargoKindFromText(text);
  const pack=customerCargoPackaging();
  if(pack==='bulk') kind='bulk';
  if(hid) hid.value=kind;
}
function customerWeightTons(){
  const raw=+(($('cust-weight-value')||{}).value||'').replace(',','.');
  if(!(raw>0)) return null;
  const unit=(($('cust-weight-unit')||{}).value||'t').trim();
  return unit==='kg'?raw/1000:raw;
}
function customerCargoWeightKg(){
  const raw=+(($('cust-weight-value')||{}).value||'').replace(',','.');
  if(!(raw>0)) return null;
  const unit=(($('cust-weight-unit')||{}).value||'t').trim();
  return unit==='kg'?Math.round(raw):Math.round(raw*1000);
}
function syncCustomerPayloadTons(){
  const tons=customerWeightTons();
  const hid=$('cust-req-pay');
  if(hid) hid.value=tons!=null?String(tons):'';
}
function syncCustomerCargoVolume(force){
  const volEl=$('cust-cargo-volume');
  if(!volEl) return;
  if(!force && volEl.dataset.manual==='1') return;
  const l=+(($('cust-req-l')||{}).value||'').replace(',','.');
  const w=+(($('cust-req-w')||{}).value||'').replace(',','.');
  const h=+(($('cust-req-h')||{}).value||'').replace(',','.');
  if(l>0&&w>0&&h>0){
    volEl.value=String(Math.round(l*w*h*10)/10);
    volEl.dataset.manual='0';
  }
}
function customerCargoPlaces(){
  const n=+($('cust-cargo-places')||{}).value;
  return n>0?Math.round(n):null;
}
function customerCargoVolumeM3(){
  const raw=+(($('cust-cargo-volume')||{}).value||'').replace(',','.');
  return raw>0?Math.round(raw*10)/10:null;
}
function customerFormatVolumeLabel(m3){
  if(!(m3>0)) return '';
  const volEl=$('cust-cargo-volume');
  const fromBody=volEl&&volEl.dataset.manual!=='1';
  const text=typeof formatVolumeM3Ru==='function'?formatVolumeM3Ru(m3):String(m3).replace('.', ',')+' м³';
  return fromBody?`${text} (объём кузова)`:text;
}
function customerCargoPackaging(){
  return (($('cust-cargo-packaging')||{}).value||'').trim()||null;
}
function customerCargoFragile(){
  const el=$('cust-cargo-fragile');
  return !!(el&&el.checked);
}
function customerTempInputC(id){
  const raw=+(($(id)||{}).value||'').replace(',','.');
  return Number.isFinite(raw)?raw:null;
}
function customerCargoTempFromC(){
  const on=$('cust-cargo-temp')&&$('cust-cargo-temp').checked;
  if(!on) return null;
  return customerTempInputC('cust-cargo-temp-from');
}
function customerCargoTempToC(){
  const on=$('cust-cargo-temp')&&$('cust-cargo-temp').checked;
  if(!on) return null;
  return customerTempInputC('cust-cargo-temp-to');
}
function formatCustomerTempC(v){
  const n=+v;
  if(!Number.isFinite(n)) return '';
  return (n>0?'+':'')+n;
}
function formatCustomerTempRangeC(from, to){
  const f=from!=null?formatCustomerTempC(from):'';
  const t=to!=null?formatCustomerTempC(to):'';
  if(f&&t) return f+'…'+t+'°C';
  if(f) return f+'°C';
  if(t) return 'до '+t+'°C';
  return null;
}
function syncCustomerTempField(){
  const on=$('cust-cargo-temp')&&$('cust-cargo-temp').checked;
  const wrap=$('cust-cargo-temp-range');
  if(wrap) wrap.hidden=!on;
  if(!on){
    ['cust-cargo-temp-from','cust-cargo-temp-to'].forEach(id=>{
      const inp=$(id); if(inp) inp.value='';
    });
  }
}
