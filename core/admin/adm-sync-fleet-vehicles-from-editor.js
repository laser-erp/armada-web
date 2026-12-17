/* Функции из admin.js (syncFleetVehiclesFromEditor, wireFleetTrailerToggles, showCatalogTab, catalogCompanyIsPartnerCustomer …) — перенесено без изменений, фаза 7.4. Грузится ДО admin.js. */
/* Парк: поля размеров и высоты авто → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-dims.js (фаза 7.4) */
/* Парк: проверки дублей и обязательных полей, сохранение строки авто → cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-guards.js (фаза 7.4) */
function syncFleetVehiclesFromEditor(companyId, edited, meta){
  if(!companyId||!Array.isArray(edited)) return;
  const companyName=meta&&meta.companyName||null;
  const spaceId=meta&&meta.spaceId||null;
  const savedIds=new Set();
  edited.forEach(ev=>{
    if(!ev||!ev.plate) return;
    const prev=(state.vehicles||[]).find(x=>x.id===ev.id)
      || fleetVehiclesForCompany(companyId).find(x=>x.plate===ev.plate);
    const merged=normalizeFleetVehicle(Object.assign({}, prev||{}, ev, {
      id:(prev&&prev.id)||ev.id||uuid(),
      companyId,
      companyName:companyName||(prev&&prev.companyName)||null,
      spaceId:spaceId||(prev&&prev.spaceId)||null,
      consumptionPer100Km:(prev&&+prev.consumptionPer100Km>0)?+prev.consumptionPer100Km:20
    }));
    if(!merged) return;
    savedIds.add(merged.id);
    const idx=(state.vehicles||[]).findIndex(x=>x.id===merged.id || (x.plate===merged.plate && x.companyId===companyId));
    if(idx>=0) state.vehicles[idx]=merged;
    else state.vehicles.push(merged);
  });
  state.vehicles=(state.vehicles||[]).filter(v=>{
    if(v.companyId!==companyId) return true;
    return savedIds.has(v.id);
  });
  return [...savedIds];
}
function wireFleetTrailerToggles(root){
  (root||document).querySelectorAll('[data-veh-trailer-toggle]').forEach(cb=>{
    const key=cb.dataset.vehTrailerToggle;
    const wrap=(root||document).querySelector(`[data-veh-trailer-plate-wrap="${key}"]`);
    if(!wrap) return;
    const sync=()=>{ wrap.hidden=!cb.checked; };
    cb.onchange=sync;
    sync();
  });
}
function showCatalogTab(tab){
  catalogTab=tab||'companies';
  document.querySelectorAll('[data-cat-tab]').forEach(b=>b.classList.toggle('on', b.dataset.catTab===catalogTab));
  document.querySelectorAll('[data-cat-panel]').forEach(p=>p.classList.toggle('on', p.dataset.catPanel===catalogTab));
}
/** Заказчик-партнёр (не наша фирма и не перевозчик) — отдельно от вкладки «Компании». */
function catalogCompanyIsPartnerCustomer(c){
  return typeof companyHasRole==='function'
    && companyHasRole(c,'customer')
    && !companyHasRole(c,'own')
    && !companyHasRole(c,'carrier');
}
function flashCatOk(msg){
  const el=$('cat-ok'); if(!el) return;
  el.textContent=msg||'Сохранено';
  el.style.display='block';
  clearTimeout(flashCatOk._t);
  const ms=(msg&&msg.length>20)?3200:1600;
  flashCatOk._t=setTimeout(()=>{ if(el) el.style.display='none'; }, ms);
}
function finRuleTitleFromDomBox(box){
  const num=sel=>{
    const el=box.querySelector(sel);
    const raw=(el&&el.value||'').trim().replace(',','.');
    if(raw==='') return 0;
    const n=+raw;
    return Number.isNaN(n)?0:n;
  };
  const bodyEl=box.querySelector('[data-fin-body]');
  const len=num('[data-fin-len]');
  const lto=num('[data-fin-lto]');
  const rule={
    bodyTypeId:(bodyEl&&bodyEl.value||'').trim(),
    lengthFromM:len,
    lengthToM:lto>0?lto:len,
    widthM:num('[data-fin-w]'),
    heightM:num('[data-fin-h]'),
    payloadFromTons:num('[data-fin-from]'),
    payloadToTons:num('[data-fin-to]')
  };
  return typeof tariffRuleDisplayTitle==='function'?tariffRuleDisplayTitle(rule):'Правило тарифа';
}
function refreshFinRuleTitles(){
  document.querySelectorAll('.fin-rule-row').forEach(box=>{
    const el=box.querySelector('.fin-rule-title');
    if(el) el.textContent=finRuleTitleFromDomBox(box);
  });
}
