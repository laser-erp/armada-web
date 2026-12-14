/* Кабинет ТК, новая заявка: расчёт расстояния и предварительной цены (refreshCreateRouteKm, scheduleCreateRouteEstimate, resetCreatePriceState, wireCreatePricePreview). Фаза 7.3, перенесено без изменений из app.js. */
async function refreshCreateRouteKm(){
  const hint=$('create-route-km-hint');
  const load=(($('create-load')||{}).value||'').trim();
  const unload=(($('create-unload')||{}).value||'').trim();
  if(!load||!unload){
    createRouteKm=null;
    if(hint) hint.textContent='Укажите адреса — построим маршрут для расчёта км и стоимости.';
    updateCreatePricePreview();
    return;
  }
  if(createRouteBusy) return;
  createRouteBusy=true;
  if(hint) hint.textContent='Строим маршрут для грузового транспорта…';
  try{
    const geom=typeof estimateRouteGeometry==='function'?await estimateRouteGeometry(load, unload):null;
    createRouteKm=geom&&geom.km>0?geom.km:null;
    const ownId=(($('create-own-company')||{}).value)||(currentOwnCompany()||{}).id;
    const fin=financeForCompanyId(ownId);
    if(hint){
      hint.textContent=createRouteKm
        ?`≈ ${createRouteKm} км · ${tripModeLabel(inferTripMode(createRouteKm, fin))}. Маршрут для грузовиков (ориентир).`
        :'Маршрут не определился — стоимость посчитаем по тарифу ₽/час, если задан.';
    }
  }catch(_){
    createRouteKm=null;
    if(hint) hint.textContent='Маршрут не определился — стоимость посчитаем по тарифу ₽/час, если задан.';
  }
  createRouteBusy=false;
  updateCreatePricePreview();
}
/* refreshCreateRouteKm → cabinets/tk/roles/logist/blocks/order-create/logist-create-price-preview.js (фаза 7.3) */
function scheduleCreateRouteEstimate(){
  clearTimeout(createRouteTimer);
  createRouteTimer=setTimeout(()=>{ refreshCreateRouteKm(); }, 450);
}
/* scheduleCreateRouteEstimate → cabinets/tk/roles/logist/blocks/order-create/logist-create-price-preview.js (фаза 7.3) */
function resetCreatePriceState(){
  createRouteKm=null;
  createRouteBusy=false;
  clearTimeout(createRouteTimer);
  const hint=$('create-route-km-hint');
  if(hint) hint.textContent='Укажите адреса — построим маршрут для расчёта км и стоимости.';
  const prev=$('create-price-preview');
  if(prev) prev.innerHTML='';
  ['create-price-client','create-price-carrier'].forEach(id=>{
    const el=$(id);
    if(el){ el.value=''; el.dataset.auto='1'; }
  });
}
/* resetCreatePriceState → cabinets/tk/roles/logist/blocks/order-create/logist-create-price-preview.js (фаза 7.3) */
function wireCreatePricePreview(){
  if(wireCreatePricePreview._done) return;
  wireCreatePricePreview._done=true;
  const bump=()=>updateCreatePricePreview();
  const routeBump=()=>scheduleCreateRouteEstimate();
  ['create-load','create-unload'].forEach(id=>{
    const el=$(id);
    if(el){
      el.oninput=routeBump;
      el.onchange=routeBump;
    }
  });
  ['create-own-company','create-req-pay','create-req-l','create-req-w','create-req-h',
   'create-plate','create-driver','create-carrier-company','create-carrier-driver','create-carrier-vehicle'].forEach(id=>{
    const el=$(id);
    if(el) el.onchange=bump;
  });
  ['create-price-client','create-price-carrier'].forEach(id=>{
    const el=$(id);
    if(el){
      el.oninput=()=>{ el.dataset.auto='0'; };
    }
  });
}
