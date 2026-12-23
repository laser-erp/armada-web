/* /v: шаги водителя по точкам кругорейса (23.12.2026). Порядок routePoints — истина; флаги заказа — для текущей точки. */
function rpdPoints(o){ return (o&&Array.isArray(o.routePoints))?o.routePoints:[]; }
function rpdIsRound(o){ return rpdPoints(o).length>2; }
function rpdCurrent(o){ return (typeof routePointCurrent==='function')?routePointCurrent(rpdPoints(o)):null; }
function rpdKindLabel(p){ return (p&&p.kind==='unloading')?'выгрузка':'загрузка'; }
function rpdMark(o,p,at){ if(p&&typeof routePointMarkDone==='function') routePointMarkDone(rpdPoints(o), p.id, at||new Date().toISOString()); }
function rpdResetTrip(o, keepLoaded){
  // 23.12: «выезд» переносим на следующую точку — водитель не жмёт «Выехал» заново
  ['arrivedAt','endOdometer','endAt','unloadCargoCondition','unloadRemarks','closedAt'].forEach(k=>{ if(k in o) o[k]=null; });
  if(keepLoaded){ if(!o.loadedDepartAt) o.loadedDepartAt=new Date().toISOString(); } // следующая — выгрузка: «выехал с погрузки» уже есть
  else ['startOdometer','loadedAt','loadedDepartAt'].forEach(k=>{ if(k in o) o[k]=null; });
}
/** Перед закрытием: отметить пройденные точки; если остались — вернуть следующую (закрывать нельзя). */
function routeDriverCloseAdvance(o){
  if(!rpdIsRound(o)) return null;
  let p=rpdCurrent(o);
  if(!p) return null;
  const now=new Date().toISOString();
  while(p && p.kind==='loading'){ rpdMark(o,p,now); p=rpdCurrent(o); }   // загрузки уже пройдены (loadedAt/loadedDepartAt)
  if(!p) return null;
  if(p.kind==='unloading'){ rpdMark(o,p,now); p=rpdCurrent(o); }
  if(p){ rpdResetTrip(o, p.kind==='unloading'); return p; }
  return null;
}
/** После «Выехал с погрузки»: догруз (следующая точка тоже загрузка) — отметить текущую и перейти к ней. */
function routeDriverAfterLoaded(o){
  if(!rpdIsRound(o)) return null;
  const p=rpdCurrent(o);
  if(!p || p.kind!=='loading') return null;
  rpdMark(o, p);
  const nxt=rpdCurrent(o);
  if(!nxt) return null;
  if(nxt.kind==='loading'){ rpdResetTrip(o, false); return nxt; }
  return null;
}
