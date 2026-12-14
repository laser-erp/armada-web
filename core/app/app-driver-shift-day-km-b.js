/* Вторая половина core/app/app-driver-shift-day-km.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-driver-shift-day-km.js. */
/** Подставить регламент ТО ГАЗ-33104 для известных Валдаев, если интервалов ещё нет. */
function ensureManufacturerServiceIntervals(){
  let changed=false;
  (state.vehicles||[]).forEach(v=>{
    if(!v||!v.plate) return;
    if(!isGaz33104Valdai(v)) return;
    if(!v.makeModel){ v.makeModel='ГАЗ 33104 Валдай'; changed=true; }
    v.serviceIntervals=v.serviceIntervals||[];
    const byName=new Map(v.serviceIntervals.map(x=>[(x.name||'').toLowerCase(), x]));
    GAZ_33104_SERVICE_INTERVALS.forEach(def=>{
      const key=(def.name||'').toLowerCase();
      const existing=byName.get(key);
      if(!existing){
        const iv=normalizeServiceInterval(Object.assign({id:uuid()}, def));
        if(iv){ v.serviceIntervals.push(iv); changed=true; }
        return;
      }
      if(def.note && existing.note!==def.note && !(existing.works&&existing.works.length>3 && existing.note && existing.note.includes('руководству'))){
        if(!existing.note || /ГАЗ 33104|руководству/.test(existing.note||'')){
          existing.note=def.note;
          changed=true;
        }
      }
      // обновить перечень работ регламента (масла, инструкции «как делать»)
      if(def.works && def.works.length){
        const cur=existing.works||[];
        const same=worksEqual(cur, def.works);
        const missingHow=cur.some(w=>!workHow(w));
        const manufacturerList=!cur.length
          || cur.some(w=>/по таблице смазки/i.test(workText(w)))
          || missingHow
          || /ГАЗ 33104|руководству/.test(existing.note||'')
          || /ГАЗ 33104/.test(existing.name||'');
        if(!same && manufacturerList){
          existing.works=def.works.map(normalizeWorkItem).filter(Boolean);
          changed=true;
        }
      }
    });
  });
  return changed;
}
function addMonthsIso(dateStr, months){
  if(!dateStr || !(months>0)) return null;
  const d=new Date(dateStr+'T12:00:00');
  if(Number.isNaN(d.getTime())) return null;
  d.setMonth(d.getMonth()+months);
  return d.toISOString().slice(0,10);
}
/** Статус интервала: ok | soon | overdue */
function serviceIntervalStatus(v, iv){
  const odo=v.currentOdometer;
  let kmLeft=null, daysLeft=null;
  if(iv.everyKm>0 && iv.lastOdometer!=null && odo!=null){
    kmLeft=(iv.lastOdometer+iv.everyKm)-odo;
  }
  if(iv.everyMonths>0 && iv.lastDate){
    const due=addMonthsIso(iv.lastDate, iv.everyMonths);
    if(due){
      daysLeft=Math.round((new Date(due+'T12:00:00')-new Date())/(24*3600*1000));
    }
  }
  const over=(kmLeft!=null && kmLeft<0) || (daysLeft!=null && daysLeft<0);
  const soon=!over && ((kmLeft!=null && kmLeft<=1000) || (daysLeft!=null && daysLeft<=30));
  let label='нет базы';
  if(iv.lastOdometer==null && !iv.lastDate) label='не обслуживалось';
  else if(over) label='просрочено';
  else if(soon) label='скоро';
  else if(kmLeft!=null || daysLeft!=null) label='норма';
  const bits=[];
  if(kmLeft!=null) bits.push(kmLeft>=0?`ещё ${fmt(kmLeft)} км`:`просрочка ${fmt(-kmLeft)} км`);
  if(daysLeft!=null) bits.push(daysLeft>=0?`ещё ${daysLeft} дн.`:`просрочка ${-daysLeft} дн.`);
  return {level:over?'over':soon?'soon':(label==='норма'?'ok':'soon'), label, detail:bits.join(' · ')};
}
function kindLabel(k){
  if(k==='service') return 'ТО';
  if(k==='parts') return 'Материалы';
  return 'Ремонт';
}
function driverPercent(name, companyId){
  const list=state.drivers||[];
  if(companyId){
    const hit=list.find(d=>samePersonName(d.name,name) && d.companyId===companyId);
    if(hit) return hit.salaryPercent??30;
  }
  return (list.find(d=>samePersonName(d.name,name))||{salaryPercent:30}).salaryPercent;
}
function findDriverRecordById(id, companyId){
  const sid=String(id||'').trim();
  if(!sid) return null;
  const d=(state.drivers||[]).find(x=>x&&String(x.id)===sid);
  if(!d) return null;
  if(companyId&&d.companyId&&d.companyId!==companyId) return null;
  return d;
}
function normDriverPhoneDigits(p){
  const d=String(p||'').replace(/\D/g,'');
  return d.length>=10?d.slice(-10):d;
}
/** Список водителей с тем же ФИО в парке (для миграции, не для доступа). */
function driversMatchingLegacyName(name, companyId, spaceId){
  const nm=String(name||'').trim();
  if(!nm||waitingLogistDriver(nm)) return [];
  return (state.drivers||[]).filter(d=>{
    if(!d||!d.id) return false;
    if(!samePersonName(d.name,nm)) return false;
    if(companyId&&d.companyId&&d.companyId!==companyId) return false;
    if(spaceId&&d.spaceId&&d.spaceId!==spaceId) return false;
    return true;
  });
}
