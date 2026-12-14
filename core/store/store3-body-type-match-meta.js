/* Функции из store.js (bodyTypeMatchMeta, bodyTypeOrderMatch, vehicleBodyTypeMatchesOrder, vehicleMissingRequiredParams …) — перенесено без изменений, фаза 7.4. Грузится ДО store.js. */
/** Группа (tent/board/reefer/dump) и точный id типа кузова для матчинга. */
function bodyTypeMatchMeta(id){
  const x=String(id||'').trim();
  if(!x) return null;
  const ati=ATI_BODY_TYPES.find(t=>t.id===x);
  if(ati) return { id:ati.id, group:ati.mapTo||'board' };
  const coarse=BODY_TYPES.find(t=>t.id===x);
  if(coarse) return { id:coarse.id, group:coarse.id };
  return { id:x, group:mapVtypeToBodyType(x) };
}
function bodyTypeOrderMatch(a, b){
  if(!a||!b) return false;
  if(a===b) return true;
  const ma=bodyTypeMatchMeta(a);
  const mb=bodyTypeMatchMeta(b);
  if(!ma||!mb) return false;
  if(ma.id===mb.id) return true;
  if(ma.group===mb.group) return true;
  return false;
}
/** ТС подходит по типу кузова: vehicleTypeIds или reqBodyType (точный id или группа tent/board/reefer/dump). */
function vehicleBodyTypeMatchesOrder(v, o){
  if(!v||!o) return false;
  const vtypes=Array.isArray(o.vehicleTypeIds)?o.vehicleTypeIds.filter(Boolean):[];
  const req=String(o.reqBodyType||'').trim();
  if(!vtypes.length && !req) return true;
  const vid=String(v.bodyTypeId||'').trim();
  if(!vid) return false;
  if(vtypes.length) return vtypes.some(tid=>bodyTypeOrderMatch(tid, vid));
  return bodyTypeOrderMatch(req, vid);
}
/** Незаполненные обязательные параметры ТС (справочник «Авто», полный список). */
function vehicleMissingRequiredParams(v){
  if(!v) return VEHICLE_ASSIGN_BLOCK_PARAM_KEYS.concat(VEHICLE_DIMENSION_PARAM_KEYS);
  const bh=typeof armadaFleetBodyHeight!=='undefined'?armadaFleetBodyHeight:null;
  // 14.12 БАГИ №234: проверяем только явные поля ТС, benchmark НЕ подставляем.
  // Иначе у открытого кузова без loadingFloorHeightM клиент считает поле заполненным
  // (applyBenchmarkLoadingFloor подставлял типовую высоту) → UI «Назначен», а сервер 400 vehicle_params_required.
  const spec=v;
  const miss=[];
  if(!String(spec.plate||'').trim()) miss.push('госномер');
  if(!String(spec.bodyTypeId||'').trim()) miss.push('тип кузова');
  if(!(+spec.payloadTons>0)) miss.push('грузоподъёмность');
  if(!(+spec.bodyLengthM>0)) miss.push('длина кузова');
  if(!(+spec.bodyWidthM>0)) miss.push('ширина кузова');
  if(bh&&bh.vehicleMissingHeightFieldKeys){
    bh.vehicleMissingHeightFieldKeys(spec).forEach(key=>{
      if(key==='loadingFloorHeightM') miss.push('погрузочная высота');
      else if(key==='bodyHeightM'){
        const mode=bh.fleetBodyHeightMode(spec.bodyTypeId);
        miss.push(mode==='open'?'высота бортов':'внутренняя высота кузова');
      }
    });
  }else if(!(+spec.bodyHeightM>0)) miss.push('высота кузова');
  return miss;
}
/** Подбор и назначение — только явные поля ТС (catalogBenchmark не подставляется). */
function vehicleFleetMatchSpec(v){
  if(!v) return v;
  return Object.assign({}, v);
}
/** Без полного комплекта параметров назначать и подбирать нельзя. */
function vehicleMissingAssignBlockParams(v){
  return vehicleMissingRequiredParams(v);
}
function vehicleHasMissingDimensions(v){
  if(!v) return true;
  const miss=typeof vehicleMissingRequiredParams==='function'?vehicleMissingRequiredParams(v):[];
  const dimKeys=['длина кузова','ширина кузова','высота кузова','длина кузова внутри','ширина кузова внутри','внутренняя высота кузова','высота бортов','высота пола от земли','погрузочная высота'];
  return dimKeys.some(k=>miss.includes(k));
}
function vehicleAssignDimensionWarnHint(v){
  return vehicleHasMissingDimensions(v)?'габариты ТС не указаны':'';
}
/** «нет типа кузова, …» — из vehicleMissingRequiredParams. */
function vehicleMissingRequiredPhrases(v){
  return vehicleMissingRequiredParams(v).map(k=>VEHICLE_REQUIRED_PARAM_PHRASE[k]||('нет '+k));
}
/** Пометка для назначения / подбора ТС. */
function vehicleAssignBlockHint(v){
  const parts=vehicleMissingAssignBlockParams(v).map(k=>VEHICLE_REQUIRED_PARAM_PHRASE[k]||('нет '+k));
  return parts.length?('Нельзя назначить: '+parts.join(', ')):'';
}
function vehicleRequiredParamsMessage(missing){
  const m=Array.isArray(missing)?missing.filter(Boolean):vehicleMissingRequiredParams(missing);
  return m.length?`Заполните: ${m.join(', ')}`:'';
}
function vehicleFleetParamsIncomplete(v){
  return !!(v&&typeof vehicleMissingRequiredParams==='function'&&vehicleMissingRequiredParams(v).length);
}
function orderHasVehicleRequirements(o){
  if(!o) return false;
  if(+(o.reqPayloadTons)>0) return true;
  if(+(o.reqLengthM)>0||+(o.reqWidthM)>0||+(o.reqHeightM)>0) return true;
  if(String(o.reqBodyType||'').trim()) return true;
  if(Array.isArray(o.vehicleTypeIds)&&o.vehicleTypeIds.some(Boolean)) return true;
  if((Array.isArray(o.loadingMethods)&&o.loadingMethods.some(Boolean))||(Array.isArray(o.unloadingMethods)&&o.unloadingMethods.some(Boolean))) return true;
  return false;
}
function cargoKindLabel(id){
  return (CARGO_KINDS.find(x=>x.id===id)||{}).label||'';
}
function tripModeLabel(id){
  if(id==='intercity') return 'Межгород';
  if(id==='suburb') return 'Пригород';
  return 'Город';
}
function haversineKm(a, b){
  if(!a||!b) return null;
  const R=6371;
  const dLat=(b.lat-a.lat)*Math.PI/180;
  const dLon=(b.lon-a.lon)*Math.PI/180;
  const x=Math.sin(dLat/2)**2 + Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dLon/2)**2;
  const km=2*R*Math.asin(Math.min(1, Math.sqrt(x)));
  return km>0?km:null;
}
function formatNominatimAddress(hit){
  const a=hit&&hit.address||{};
  const city=a.city||a.town||a.village||a.municipality||a.state||'';
  const road=a.road||a.pedestrian||a.street||a.footway||'';
  const house=a.house_number||'';
  const parts=[];
  if(city) parts.push(city);
  if(road) parts.push(road);
  if(house) parts.push(house);
  if(parts.length>=2) return parts.join(', ');
  const dn=String(hit&&hit.display_name||'').trim();
  if(!dn) return '';
  return dn.replace(/, Россия$/,'').replace(/, \d{6}$/,'').trim();
}
function loadInitialLocalPayload(){
  try{
    const cacheRaw=localStorage.getItem(LOCAL_CACHE_KEY);
    if(cacheRaw){
      const p=JSON.parse(cacheRaw);
      if(p&&p.cacheVersion===1) return p;
    }
  }catch(_){}
  try{
    return JSON.parse(localStorage.getItem(KEY)||localStorage.getItem(OLD_KEY)||"{}");
  }catch(_){ return {}; }
}
function clampMult(v, fallback){
  const n=+v;
  if(!(n>0) || Number.isNaN(n)) return fallback;
  return Math.min(2.5, Math.max(1, n));
}
