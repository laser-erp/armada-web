/* АРМАДА customer-portal — подписи способов, краткие итоги чек-листа заявки (машина, маршрут, груз, условия). Фаза 7.4: деление customer-portal-part06.js, перенос без изменений. */
function paintCustomerLoadMethodOptions(){
  const types=customerSelectedVehicleTypes();
  const allowedLoad=new Set(typeof custLoadMethodsForVehicleTypes==='function'?custLoadMethodsForVehicleTypes(types):[]);
  const allowedUnload=new Set(typeof custUnloadMethodsForVehicleTypes==='function'?custUnloadMethodsForVehicleTypes(types):[]);
  document.querySelectorAll('#cust-load-methods [data-load]').forEach(el=>{
    const id=el.dataset.load;
    const lbl=el.closest('.cust-check-item');
    const ok=allowedLoad.has(id);
    if(lbl) lbl.hidden=!ok;
    if(!ok && el.checked) el.checked=false;
    el.disabled=!types.length||!ok;
  });
  document.querySelectorAll('#cust-unload-methods [data-unload]').forEach(el=>{
    const id=el.dataset.unload;
    const lbl=el.closest('.cust-check-item');
    const ok=allowedUnload.has(id);
    if(lbl) lbl.hidden=!ok;
    if(!ok && el.checked) el.checked=false;
    el.disabled=!types.length||!ok;
  });
}
function customerChecklistShortText(s, max){
  max=max||32;
  s=String(s||'').trim();
  if(!s) return '';
  return s.length<=max?s:s.slice(0,max-1)+'…';
}
const CUST_METHOD_SHORT={top:'верх.',side:'бок.',rear:'задн.',full_tent:'раст.',remove_crossbars:'перекл.',remove_posts:'стоек',no_gates:'б/ ворот',tail_lift:'гидр.',ramps:'апп.',crate:'обр.',boards:'борт.',side_both:'бок×2',pour:'налив',pneumatic:'пневм.',hydraulic:'гидр.',electric:'эл.',diesel_compressor:'компр.'};
function customerChecklistMethodShort(id){
  return CUST_METHOD_SHORT[id]||id;
}
function customerVehicleChecklistDetail(){
  const vehicleAt=readCustomerVehicleAt();
  if(vehicleAt&&typeof dateTime==='function') return dateTime(vehicleAt);
  const d=(($('cust-vehicle-date')||{}).value||'').trim();
  const t=(($('cust-vehicle-time')||{}).value||'').trim();
  if(d&&t) return `${d}, ${t}`;
  if(d||t) return 'уточните дату и время';
  return 'не заполнено';
}
function customerRouteChecklistDetail(){
  const load=(($('cust-load')||{}).value||'').trim();
  const unload=(($('cust-unload')||{}).value||'').trim();
  if(!load&&!unload) return 'не заполнено';
  if(!load||!unload) return load?`загрузка: ${customerChecklistShortText(load)}`:`выгрузка: ${customerChecklistShortText(unload)}`;
  let s=`${customerChecklistShortText(load,22)} → ${customerChecklistShortText(unload,22)}`;
  const loadNote=(($('cust-load-note')||{}).value||'').trim();
  const unloadNote=(($('cust-unload-note')||{}).value||'').trim();
  if(loadNote||unloadNote) s+=' · есть комментарии';
  if(customerRouteKm>0) s+=` · ≈${Math.round(customerRouteKm)} км`;
  const modeEl=$('cust-trip-mode-display');
  if(modeEl&&modeEl.textContent&&modeEl.textContent!=='—') s+=` · ${modeEl.textContent}`;
  return s;
}
function customerTransportChecklistSummary(){
  const types=customerSelectedVehicleTypes();
  if(!types.length) return null;
  const names=types.slice(0,3).map(id=>{
    const lbl=typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(id):id;
    return String(lbl).split(/\s+/)[0].toLowerCase();
  });
  let s=names.join(', ');
  if(types.length>3) s+=` и ещё ${types.length-3}`;
  const loads=customerSelectedLoadMethods();
  const unloads=customerSelectedUnloadMethods();
  if(loads.length) s+=`, загр.: ${loads.map(customerChecklistMethodShort).join(', ')}`;
  if(unloads.length) s+=`, выгр.: ${unloads.map(customerChecklistMethodShort).join(', ')}`;
  return s;
}
function customerCargoChecklistDetail(){
  const cargo=(($('cust-cargo-text')||{}).value||'').trim();
  const raw=+(($('cust-weight-value')||{}).value||'').replace(',','.');
  const unit=(($('cust-weight-unit')||{}).value||'t').trim();
  const parts=[];
  if(raw>0){
    if(unit==='kg') parts.push(formatCargoWeightKgRu(raw));
    else parts.push(formatCargoWeightTonsRu(raw));
  }
  const places=customerCargoPlaces();
  if(places) parts.push(places+' мест');
  const vol=customerCargoVolumeM3();
  if(vol) parts.push(customerFormatVolumeLabel(vol));
  const pack=customerCargoPackaging();
  if(pack&&typeof custPackagingLabel==='function') parts.push(custPackagingLabel(pack));
  if(cargo) parts.push(customerChecklistShortText(cargo,24));
  if(customerCargoFragile()) parts.push('хрупкий');
  const tempRange=formatCustomerTempRangeC(customerCargoTempFromC(), customerCargoTempToC());
  if(tempRange) parts.push(tempRange);
  return parts.length?parts.join(' · '):'не заполнено';
}
function customerTermsChecklistDetail(){
  const carrier=customerCarrierForForm();
  const parts=[];
  // 14.12 БАГИ №241: не писать «срочно», если человек не выбирал срочность — это просто способ закрытия рейса
  parts.push(customerSelectedFulfillment()==='direct'?'свой парк':'логист подберёт');
  const priceRaw=(($('cust-price')||{}).value||'').replace(/\s/g,'').replace(',','.');
  const price=priceRaw?+priceRaw:null;
  parts.push(price>0?`${fmt(Math.round(price))} ₽`:'без цены');
  const plate=(($('cust-book-plate')||{}).value||'').trim();
  if(plate) parts.push(`бронь ${plate}`);
  return parts.join(' · ');
}
