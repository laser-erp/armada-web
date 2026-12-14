/* Вторая половина cabinets/owner-driver/blocks/owner-driver-cabinet-part09.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ owner-driver-cabinet-part09.js. */

function ownerDriverAddMaintenanceLog(vi){
  if(vi<0) return;
  const v=state.vehicles[vi];
  if(!v) return;
  const title=String(($('od-log-title')||{}).value||'').trim();
  if(!title){ alert('Укажите, что сделали'); return; }
  const matsRaw=String(($('od-log-mats')||{}).value||'').split(/\n/).map(s=>s.trim()).filter(Boolean);
  const materials=matsRaw.map(line=>{
    const parts=line.split(';').map(x=>x.trim());
    const name=parts[0]||'';
    const qty=+String(parts[1]||'1').replace(',','.')||1;
    const unitCost=+String(parts[2]||'0').replace(',','.')||0;
    return typeof normalizeMaterialLine==='function'?normalizeMaterialLine({name, qty, unitCost}):{name, qty, unitCost, sum:qty*unitCost};
  }).filter(Boolean);
  const workCost=+String(($('od-log-work')||{}).value||'0').replace(',','.')||0;
  const odometer=typeof numOrNull==='function'?numOrNull(($('od-log-odo')||{}).value):null;
  const log=typeof normalizeMaintenanceLog==='function'?normalizeMaintenanceLog({
    date:String(($('od-log-date')||{}).value||'').trim()||new Date().toISOString().slice(0,10),
    odometer,
    kind:String(($('od-log-kind')||{}).value||'repair'),
    title,
    materials,
    workCost,
    note:String(($('od-log-note')||{}).value||'').trim()
  }):{id:String(Date.now()), date:new Date().toISOString().slice(0,10), title, workCost, materials, total:workCost};
  v.maintenanceLogs=v.maintenanceLogs||[];
  v.maintenanceLogs.unshift(log);
  if(odometer!=null) v.currentOdometer=odometer;
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-driver-maint');
  if(typeof persist==='function') persist();
  renderOwnerDriverVehicle();
}

async function ownerDriverDeleteMaintenanceLog(vi, logId){
  if(vi<0||!logId) return;
  const v=state.vehicles[vi];
  if(!v||!(await armadaAsk('Удалить запись?'))) return;
  v.maintenanceLogs=(v.maintenanceLogs||[]).filter(x=>x.id!==logId);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-driver-maint-del');
  if(typeof persist==='function') persist();
  renderOwnerDriverVehicle();
}

function patchHideDriverPanelsForOwner(){
  if(typeof hideDriverPanels!=='function'||hideDriverPanels.__ownerPatch) return;
  const prev=hideDriverPanels;
  hideDriverPanels=function(){
    prev();
    const p=$('owner-driver-panel');
    if(p) p.classList.remove('show');
  };
  hideDriverPanels.__ownerPatch=true;
}

/** Идемпотентно: кабинет собственника на экране #driver.show (не в handoff к наёмному UI). */
function ownerDriverMaybeActivateCabinetUi(){
  if(ownerDriverHandoffToClassicUi) return;
  if(typeof isOwnerDriverCabinetActive==='function'&&!isOwnerDriverCabinetActive()) return;
  if(typeof DRIVER==='undefined'||!DRIVER) return;
  if(!document.querySelector('#driver.show')) return;
  ensureOwnerDriverShellDom();
  ownerDriverActivateUi();
}

function syncOwnerDriverChrome(){
  if(!isOwnerDriverCabinetActive()) return;
  if(ownerDriverHandoffToClassicUi) return;
  const onDriver=!!(typeof DRIVER!=='undefined'&&DRIVER&&document.querySelector('#driver.show'));
  if(onDriver) ownerDriverMaybeActivateCabinetUi();
}

function patchShowForOwnerDriverCabinet(){
  if(typeof show!=='function'||show.__ownerDriverShowPatch) return;
  const prev=show;
  show=function(id){
    prev(id);
    if(id==='driver') ownerDriverMaybeActivateCabinetUi();
  };
  show.__ownerDriverShowPatch=true;
}

function wrapEnterAsDriverForOwnerCabinet(){
  if(typeof enterAsDriver!=='function'||enterAsDriver.__ownerDriverWrap) return;
  const prev=enterAsDriver;
  const wrapped=async function(rec){
    await prev(rec);
    if(
      (rec&&String(rec.accountKind||'')==='owner_driver')||
      (typeof isOwnerDriverCabinetActive==='function'&&isOwnerDriverCabinetActive())
    ){
      if(typeof fetchServerState==='function'){
        try{ await fetchServerState(20000); }catch(_){}
      }
      ownerDriverMaybeActivateCabinetUi();
    }
  };
  wrapped.__ownerDriverWrap=true;
  enterAsDriver=wrapped;
}

