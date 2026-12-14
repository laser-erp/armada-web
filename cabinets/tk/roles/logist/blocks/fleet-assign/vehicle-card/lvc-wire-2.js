/* Карточка ТС логиста (openVehicleCard из logist-fleet-vehicle-card.js): кнопки, часть 2. Разделение 7.4, пачка 27 — код перенесён без изменений, локальные переменные переданы параметрами. */
function logistVehicleCardWire2(v){
  $('iv-add').onclick=()=>{
    const name=(($('iv-name')||{}).value||'').trim();
    if(!name){ alert('Укажите название интервала'); return; }
    const iv=normalizeServiceInterval({
      name,
      everyKm:numOrNull(($('iv-km')||{}).value),
      everyMonths:numOrNull(($('iv-mo')||{}).value)
    });
    if(!iv.everyKm && !iv.everyMonths){ alert('Укажите км и/или месяцы'); return; }
    v.serviceIntervals=v.serviceIntervals||[];
    v.serviceIntervals.push(iv);
    bumpDataEpoch('veh-iv-add');
    persist();
    openVehicleCard(v.id);
  };
  document.querySelectorAll('[data-del-iv]').forEach(b=>b.onclick=async ()=>{
    if(!await armadaConfirmFleet({ title:'Удалить интервал?', message:'Интервал ТО будет удалён из карточки.', okLabel:'Удалить', cancelLabel:'Отмена' })) return;
    v.serviceIntervals=(v.serviceIntervals||[]).filter(x=>x.id!==b.dataset.delIv);
    bumpDataEpoch('veh-iv-del');
    persist();
    openVehicleCard(v.id);
  });
  document.querySelectorAll('[data-del-log]').forEach(b=>b.onclick=async ()=>{
    if(!await armadaConfirmFleet({ title:'Удалить запись?', message:'Запись журнала обслуживания будет удалена.', okLabel:'Удалить', cancelLabel:'Отмена' })) return;
    v.maintenanceLogs=(v.maintenanceLogs||[]).filter(x=>x.id!==b.dataset.delLog);
    bumpDataEpoch('veh-log-del');
    persist();
    openVehicleCard(v.id);
  });
  const saveChecklistState=()=>{
    bumpDataEpoch('veh-check');
    persist();
  };
  document.querySelectorAll('[data-check-item]').forEach(inp=>{
    inp.onchange=()=>{
      const wrap=inp.closest('[data-check-log]');
      const logId=wrap&&wrap.dataset.checkLog;
      const log=(v.maintenanceLogs||[]).find(x=>x.id===logId);
      if(!log) return;
      const item=(log.checklist||[]).find(x=>x.id===inp.dataset.checkItem);
      if(!item) return;
      item.done=!!inp.checked;
      log.checklistDone=checklistProgress(log.checklist).all;
      applyIntervalProgressFromLog(v, log);
      saveChecklistState();
      openVehicleCard(v.id);
    };
  });
  document.querySelectorAll('[data-check-all]').forEach(b=>b.onclick=()=>{
    const log=(v.maintenanceLogs||[]).find(x=>x.id===b.dataset.checkAll);
    if(!log||!log.checklist) return;
    log.checklist.forEach(it=>it.done=true);
    log.checklistDone=true;
    applyIntervalProgressFromLog(v, log);
    saveChecklistState();
    openVehicleCard(v.id);
  });
  document.querySelectorAll('[data-check-none]').forEach(b=>b.onclick=()=>{
    const log=(v.maintenanceLogs||[]).find(x=>x.id===b.dataset.checkNone);
    if(!log||!log.checklist) return;
    log.checklist.forEach(it=>it.done=false);
    log.checklistDone=false;
    saveChecklistState();
    openVehicleCard(v.id);
  });
  $('log-add').onclick=()=>{
    const title=(($('log-title')||{}).value||'').trim();
    if(!title){ alert('Укажите, что сделали'); return; }
    const matsRaw=(($('log-mats')||{}).value||'').split(/\n/).map(s=>s.trim()).filter(Boolean);
    const materials=matsRaw.map(line=>{
      const parts=line.split(';').map(x=>x.trim());
      const name=parts[0]||'';
      const qty=+String(parts[1]||'1').replace(',','.')||1;
      const unitCost=+String(parts[2]||'0').replace(',','.')||0;
      return normalizeMaterialLine({name, qty, unitCost});
    }).filter(Boolean);
    const workCost=+String(($('log-work')||{}).value||'0').replace(',','.')||0;
    const odometer=numOrNull(($('log-odo')||{}).value);
    const intervalId=(($('log-iv')||{}).value||'')||null;
    const iv=intervalId?(v.serviceIntervals||[]).find(x=>x.id===intervalId):null;
    const checked=new Set();
    document.querySelectorAll('#log-check-new input[type=checkbox]').forEach(c=>{
      if(c.checked) checked.add(+c.dataset.newCheck);
    });
    const checklist=iv&&iv.works&&iv.works.length
      ? checklistFromWorks(iv.works, checked)
      : [];
    const log=normalizeMaintenanceLog({
      date:(($('log-date')||{}).value||'').trim()||new Date().toISOString().slice(0,10),
      odometer, kind:(($('log-kind')||{}).value||'repair'),
      title, materials, workCost, intervalId,
      note:(($('log-note')||{}).value||'').trim(),
      checklist
    });
    v.maintenanceLogs=v.maintenanceLogs||[];
    v.maintenanceLogs.unshift(log);
    if(odometer!=null) v.currentOdometer=odometer;
    applyIntervalProgressFromLog(v, log);
    bumpDataEpoch('veh-log-add');
    persist();
    openVehicleCard(v.id);
  };
}
