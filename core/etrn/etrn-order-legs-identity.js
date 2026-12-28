/* Идентичность ЭТрН по плечам: externalId, иначе содержимое; blocked-заглушка — не ЭТрН. */
function etrnIdTrim(v){ return String(v==null?'':v).trim(); }
/** Заглушка «ЭТрН не создана»: есть blockedReason и нет внешнего ID. */
function etrnBlockedLocal(et){ return !!et&&etrnIdTrim(et.blockedReason)!==''&&!etrnIdTrim(et.externalId); }
function etrnIdLeg(v){ const n=Number(v); return n>0?n:''; }
function etrnContentKeyLocal(et){
  return [
    etrnIdTrim(et.blockedReason),
    etrnIdTrim(et.lastError),
    etrnIdLeg(et.leg),
    etrnIdTrim(et.from),
    etrnIdTrim(et.to),
    etrnIdTrim(et.source),
    etrnIdTrim(et.status),
    etrnIdTrim(et.operatorId),
    etrnIdTrim(et.createdAt),
    etrnIdTrim(et.updatedAt),
    et.legUnassigned===true?'1':''
  ].join('|');
}
function etrnSameLocal(a,b){
  if(!a||!b) return false;
  const ae=etrnIdTrim(a.externalId), be=etrnIdTrim(b.externalId);
  if(ae||be) return !!(ae&&be&&ae===be);
  return etrnContentKeyLocal(a)===etrnContentKeyLocal(b);
}
/** Реальные ЭТрН без blocked-заглушек. */
function etrnRealListLocal(list){ return (list||[]).filter(e=>!etrnBlockedLocal(e)); }
/** Причины блокировки (для одной строки «ЭТрН не создана: …»). */
function etrnBlockedReasonLocal(list){
  const reasons=[...new Set((list||[]).filter(etrnBlockedLocal).map(e=>etrnIdTrim(e.blockedReason)).filter(Boolean))];
  return reasons.join('; ');
}
/** Схлопнуть записи одного плеча/одной ЭТрН: заглушки и дубли legacy+etrns → одна запись. */
function etrnDedupeListLocal(list){
  const out=[];
  for(const raw of (list||[])){
    if(!raw||typeof raw!=='object') continue;
    const e={...raw};
    const i=out.findIndex(x=>etrnSameLocal(x,e));
    if(i<0){ out.push(e); continue; }
    out[i]=typeof etrnMergeEntryLocal==='function'?etrnMergeEntryLocal(out[i],e):{...out[i],...e};
  }
  return out;
}
