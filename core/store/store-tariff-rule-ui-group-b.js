/* Вторая половина core/store/store-tariff-rule-ui-group.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ store-tariff-rule-ui-group.js. */
function formatOrderCargoMassDisplay(o){
  const kg=orderDisplayCargoMassKg(o);
  if(kg>0) return formatCargoWeightKgRu(kg);
  return '';
}
/** Мин. грузоподъёмность ТС на карточке — не дублировать точную массу груза. */
function formatOrderVehiclePayloadMinDisplay(o){
  if(!o) return '';
  const tons=+o.reqPayloadTons;
  if(!(tons>0)) return '';
  const massKg=orderDisplayCargoMassKg(o);
  if(massKg>0 && Math.abs(tons*1000-massKg)<1) return '';
  const vtid=(Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds[0])||'';
  const def=ARMADA_SX_VTYPE_DEFAULT_REQS[vtid]||null;
  const defTons=def&&+def.reqPayloadTons||0;
  const isPortal=o.source==='armada_sx'||o.customerSubmitted;
  if(isPortal && defTons>0 && Math.abs(tons-defTons)<0.001) return formatCargoWeightTonsRu(tons, {fromMin:true});
  if(massKg>0) return '';
  return formatCargoWeightTonsRu(tons, {fromMin:true});
}
function capitalizeRu(s){
  const t=String(s||'').trim();
  if(!t) return '—';
  return t.charAt(0).toUpperCase()+t.slice(1);
}
/** Заголовок карточки тарифа (кабинет + подсказки). */
function tariffRuleDisplayTitle(rule){
  const r=rule||{};
  const body=capitalizeRu(typeof bodyTypeInputLabel==='function'?bodyTypeInputLabel(r.bodyTypeId):r.bodyTypeId);
  const l0=+(r.lengthFromM||0);
  const l1=+(r.lengthToM||0);
  let lenPart='';
  if(l0>0&&l1>0&&Math.abs(l0-l1)<0.001) lenPart=` д ${formatTariffDimRu(l0)}`;
  else if(l0>0||l1>0) lenPart=` д ${formatTariffDimRu(l0||0)}–${l1>0?formatTariffDimRu(l1):'∞'}`;
  const w=+(r.widthM||0);
  const h=+(r.heightM||0);
  const wPart=w>0?` ш ${formatTariffDimRu(w)}`:'';
  const hPart=h>0?` в ${formatTariffDimRu(h)}`:'';
  const t0=+(r.payloadFromTons||0);
  const t1=+(r.payloadToTons||0);
  const pay=` грузоподъемность от ${formatTariffDimRu(t0)} до ${t1>0?formatTariffDimRu(t1):'∞'} т`;
  return `тип ТС ${body}${lenPart}${wPart}${hPart}${pay}`;
}
function tariffBodyGroupMatches(ruleBody, dims){
  const rb=String(ruleBody||'').trim();
  if(!rb) return true;
  const g=String(dims.bodyGroup||'').trim();
  const id=String(dims.bodyTypeId||'').trim();
  if(rb===g||rb===id) return true;
  if(id&&mapVtypeToBodyType(id)===rb) return true;
  if(g&&mapVtypeToBodyType(g)===rb) return true;
  return false;
}
function tariffDimInRange(val, from, to){
  const v=+val;
  if(!(v>0)) return true;
  const f=+from;
  const t=+to;
  if(f>0&&v+1e-9<f) return false;
  if(t>0&&v>t+1e-9) return false;
  return true;
}
function tariffRuleMatchesDims(rule, dims){
  if(!rule) return false;
  if(!tariffBodyGroupMatches(rule.bodyTypeId, dims)) return false;
  if(!(tariffDimInRange(dims.payloadTons, rule.payloadFromTons, rule.payloadToTons)
    && tariffDimInRange(dims.lengthM, rule.lengthFromM, rule.lengthToM))) return false;
  const rw=+(rule.widthM||0);
  const rh=+(rule.heightM||0);
  if(rw>0&&+(dims.widthM||0)>0&&Math.abs(dims.widthM-rw)>0.05) return false;
  if(rh>0&&+(dims.heightM||0)>0&&Math.abs(dims.heightM-rh)>0.05) return false;
  return true;
}
function tariffRuleSpecificity(rule){
  const t0=+(rule.payloadFromTons||0);
  const t1=+(rule.payloadToTons||0);
  const l0=+(rule.lengthFromM||0);
  const l1=+(rule.lengthToM||0);
  const tw=(t1>0&&t0>=0)?Math.max(0.001,t1-t0):999;
  const lw=(l1>0&&l0>=0)?Math.max(0.001,l1-l0):999;
  const body=rule.bodyTypeId?0:1;
  return body*1e6+tw*100+lw;
}
function tariffLightRuleFromBase(base){
  return {
    id:'__light__',
    bodyTypeId:'',
    payloadFromTons:base.payloadFromTons||0,
    payloadToTons:base.payloadToTons>0?base.payloadToTons:5,
    lengthFromM:base.lengthFromM||0,
    lengthToM:base.lengthToM||0,
    ratePerHour:base.defaultRatePerHourWork,
    minWorkHours:base.minWorkHours,
    podachaHours:base.podachaHours,
    podachaEmptyKmLimit:base.podachaEmptyKmLimit,
    cityKmThreshold:base.cityKmThreshold,
    ratePerKm:base.defaultRatePerKmCash,
    ratePerKmKad:base.ratePerKmOutsideKad||0
  };
}
