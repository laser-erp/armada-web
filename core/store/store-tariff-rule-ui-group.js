/* Хранилище (store.js): tariffRuleUiGroup, tariffRuleDimSort, compareTariffRulesForUi … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function tariffRuleUiGroup(bodyTypeId){
  const id=String(bodyTypeId||'').trim().toLowerCase();
  if(id==='van') return {key:'van', label:'Фургоны'};
  if(id==='tent') return {key:'tent', label:'Тент'};
  const g=typeof mapVtypeToBodyType==='function'?mapVtypeToBodyType(id):'board';
  if(g==='tent') return {key:'tent', label:'Тент'};
  if(g==='board') return {key:'board', label:'Бортовые'};
  if(g==='reefer') return {key:'reefer', label:'Рефрижераторы'};
  if(g==='dump') return {key:'dump', label:'Самосвалы'};
  return {key:'other', label:'Прочее'};
}
function tariffRuleDimSort(rule){
  const r=rule||{};
  const len=+(r.lengthFromM||0)||+(r.lengthToM||0);
  return [len, +(r.widthM||0), +(r.heightM||0)];
}
function compareTariffRulesForUi(a,b){
  const c=tariffRuleDimSort(a);
  const d=tariffRuleDimSort(b);
  for(let i=0;i<3;i++){ if(c[i]!==d[i]) return c[i]-d[i]; }
  return String(a.bodyTypeId||'').localeCompare(String(b.bodyTypeId||''),'ru');
}
function groupTariffRulesForUi(rules){
  const map=new Map();
  (rules||[]).forEach(r=>{
    if(!r) return;
    const g=tariffRuleUiGroup(r.bodyTypeId);
    if(!map.has(g.key)) map.set(g.key, {key:g.key, label:g.label, rules:[]});
    map.get(g.key).rules.push(r);
  });
  const out=[...map.values()];
  out.forEach(gr=>gr.rules.sort(compareTariffRulesForUi));
  out.sort((a,b)=>(TARIFF_UI_GROUP_ORDER[a.key]??99)-(TARIFF_UI_GROUP_ORDER[b.key]??99));
  return out;
}
/** Иконка «два листочка» (копировать) — как в чате заказчика. */
function copySheetsIconHtml(size){
  const s=+size>0?+size:16;
  return `<svg class="icon-copy-sheets" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
}
function formatTariffDimRu(n){
  if(n===''||n==null||n===undefined) return '∞';
  const x=+n;
  if(Number.isNaN(x)) return String(n);
  const s=String(x).replace('.', ',');
  return s;
}
function formatRuDecimalNumber(n, opts){
  opts=opts||{};
  const x=+n;
  if(Number.isNaN(x)) return String(n||'');
  if(!(x>0) && !(opts.allowZero && x===0)) return '';
  let frac=opts.frac;
  if(frac==null){
    if(x>=100) frac=0;
    else if(x>=1) frac=(x%1===0?0:1);
    else frac=2;
  }
  const raw=frac===0?String(Math.round(x)):x.toFixed(frac);
  return raw.replace('.', ',');
}
function formatCargoWeightKgRu(kg){
  const k=+kg;
  if(!(k>0)) return '';
  return `${formatRuDecimalNumber(Math.round(k), {frac:0})} кг`;
}
function formatVolumeM3Ru(m3, opts){
  opts=opts||{};
  const v=+m3;
  if(!(v>0)) return '';
  return `${formatRuDecimalNumber(v, {frac:opts.frac!=null?opts.frac:1})} м³`;
}
function formatCargoDimRuM(n){
  const v=+n;
  if(!(v>0)) return '';
  return `${formatRuDecimalNumber(v, {frac:1})} м`;
}
function formatCargoWeightTonsRu(tons, opts){
  opts=opts||{};
  const t=+tons;
  if(!(t>0)) return '';
  const prefix=opts.fromMin?'от ':'';
  let frac=opts.frac;
  if(frac==null) frac=t>=1&&(t%1===0)?0:(t>=1?1:2);
  return `${prefix}${formatRuDecimalNumber(t, {frac})} т`;
}
/** Масса груза (кг) для UI: cargoWeightKg или reqPayloadTons у портальных заявок без kg на сервере. */
function orderDisplayCargoMassKg(o){
  if(!o) return null;
  const kg=+o.cargoWeightKg;
  if(kg>0) return Math.round(kg);
  const tons=+o.reqPayloadTons;
  if(!(tons>0)) return null;
  const isPortal=o.source==='armada_sx'||o.customerSubmitted||o.publicLeadId;
  if(!isPortal) return null;
  const vtid=(Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds[0])||'';
  const def=ARMADA_SX_VTYPE_DEFAULT_REQS[vtid]||null;
  const defTons=def&&+def.reqPayloadTons||0;
  if(defTons>0 && Math.abs(tons-defTons)<0.001) return null;
  return Math.round(tons*1000);
}
