/* Хранилище (store.js): financeFromTariffRule, tariffRuleHumanLabel, findTariffRuleForOrder … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function financeFromTariffRule(base, rule){
  const rateHour=(+rule.ratePerHour>0)?+rule.ratePerHour:(+base.defaultRatePerHourWork||0);
  const rateKm=(+rule.ratePerKm>0)?+rule.ratePerKm:(+base.defaultRatePerKmCash||0);
  return Object.assign({}, base, {
    minWorkHours:rule.minWorkHours,
    podachaHours:rule.podachaHours,
    podachaEmptyKmLimit:rule.podachaEmptyKmLimit,
    cityKmThreshold:rule.cityKmThreshold,
    defaultRatePerHourWork:rateHour,
    defaultRatePerKmCash:rateKm,
    ratePerKmOutsideKad:rule.ratePerKmKad>0?rule.ratePerKmKad:base.ratePerKmOutsideKad,
    payloadFromTons:rule.payloadFromTons>0?rule.payloadFromTons:base.payloadFromTons,
    payloadToTons:rule.payloadToTons>0?rule.payloadToTons:base.payloadToTons
  });
}
function tariffRuleHumanLabel(rule, dims){
  let title=typeof tariffRuleDisplayTitle==='function'?tariffRuleDisplayTitle(rule):'';
  if(dims&&(dims.payloadTons>0||dims.lengthM>0)){
    title+=` · заявка ${dims.payloadTons||'?'} т`;
    if(dims.lengthM>0) title+=`, ${dims.lengthM} м`;
  }
  return title;
}
function findTariffRuleForOrder(o, fin){
  const base=normalizeFinance(fin||{});
  const dims=orderTariffDimensions(o);
  let matching=(base.tariffRules||[]).filter(r=>tariffRuleMatchesDims(r, dims));
  if(!matching.length){
    return {finance:base, missingRate:true, label:'Нет правила тарифа под заявку', ruleId:null};
  }
  matching.sort((a,b)=>tariffRuleSpecificity(a)-tariffRuleSpecificity(b));
  const pick=matching[0];
  const finMerged=financeFromTariffRule(base, pick);
  if(!(+finMerged.defaultRatePerHourWork>0)){
    return {finance:base, missingRate:true, label:tariffRuleDisplayTitle(pick), ruleId:pick.id};
  }
  return {finance:finMerged, missingRate:false, label:tariffRuleHumanLabel(pick, dims), ruleId:pick.id};
}
function financeForOrderType(o, fin){
  const m=findTariffRuleForOrder(o, fin);
  return m&&m.finance?m.finance:normalizeFinance(fin||{});
}
function tariffTypeSeparate(bodyTypeId, payloadTons){
  const id=String(bodyTypeId||'').trim();
  if(/^(shalanda|tral|lowbed|lowbed_platform|manipulator|crane_truck|oversize)$/.test(id)) return true;
  return (+payloadTons||0)>5;
}
function cabinetTariffTypes(companyId){
  const map=new Map();
  (state.vehicles||[]).forEach(v=>{
    if(!v||v.companyId!==companyId) return;
    const id=String(v.bodyTypeId||'').trim();
    if(!id) return;
    const g=mapVtypeToBodyType(id);
    if(!map.has(g)) map.set(g, (typeof bodyTypeInputLabel==='function'&&bodyTypeInputLabel(id))||id);
  });
  return [...map.entries()].map(([id,label])=>({id, label}));
}
