/* Хранилище (store.js): armadaAutoEpochResetGuard, armadaAutoEpochAllowed, bumpDataEpochAuto … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function armadaAutoEpochResetGuard(){
  armadaAutoEpochLog=[];
  armadaAutoEpochHalted=false;
}
/** Лимит автоматических dataEpoch (reconcile, документы) — защита от пинг-понга. */
function armadaAutoEpochAllowed(reason, orderId){
  if(armadaAutoEpochHalted) return false;
  const tag=String(reason||'auto');
  const oid=orderId!=null?String(orderId):'';
  const now=Date.now();
  while(armadaAutoEpochLog.length&&now-armadaAutoEpochLog[0].at>60000) armadaAutoEpochLog.shift();
  const last=armadaAutoEpochLog[armadaAutoEpochLog.length-1];
  if(last&&last.tag===tag&&last.orderId===oid&&now-last.at<ARMADA_AUTO_EPOCH_REPEAT_MS){
    armadaAutoEpochHalted=true;
    console.warn('автозапись остановлена: цикл', tag);
    return false;
  }
  if(armadaAutoEpochLog.length>=ARMADA_AUTO_EPOCH_MAX_PER_MIN){
    armadaAutoEpochHalted=true;
    console.warn('автозапись остановлена: цикл', tag);
    return false;
  }
  return true;
}
function bumpDataEpochAuto(reason, orderId){
  if(!armadaAutoEpochAllowed(reason, orderId)) return false;
  bumpDataEpoch(reason);
  armadaAutoEpochLog.push({at:Date.now(), tag:String(reason||'auto'), orderId:orderId!=null?String(orderId):''});
  return true;
}
function bumpDataEpoch(reason){
  state.dataEpoch=(Number(state.dataEpoch)||0)+1;
  if(typeof invalidateAllOrdersCache==='function') invalidateAllOrdersCache();
  console.info('dataEpoch →', state.dataEpoch, reason||'');
}
/** S3-2.6: журнал ops для супер-админа (ЭТрН, API). */
function logOpsEvent(kind, detail, meta){
  if(!state.opsLog) state.opsLog=[];
  state.opsLog.unshift({
    id:uuid(),
    at:new Date().toISOString(),
    kind:String(kind||'info'),
    detail:String(detail||''),
    meta:meta&&typeof meta==='object'?meta:null
  });
  if(state.opsLog.length>60) state.opsLog.length=60;
}
function normalizeEpdSpaceRecord(rec, spaceId){
  const sp=spaceId?findSpaceById(spaceId):null;
  const co=spaceId&&typeof ownCompanyForSpaceId==='function'?ownCompanyForSpaceId(spaceId):null;
  const boxId=String(rec&&rec.boxId||'').trim();
  let status=rec&&rec.status;
  if(!['pending','connected','error'].includes(status)) status=boxId?'connected':'pending';
  return {
    operator:String(rec&&rec.operator||'kontur').trim()||'kontur',
    sandbox:rec&&rec.sandbox!=null?!!rec.sandbox:true,
    orgInn:normalizeLoginInn(rec&&rec.orgInn||(co&&co.inn)||(sp&&sp.inn)||''),
    boxId,
    status,
    connectedAt:rec&&rec.connectedAt||null,
    lastError:rec&&rec.lastError?String(rec.lastError):''
  };
}
function epdSpaceForSpaceId(spaceId){
  if(!spaceId) return normalizeEpdSpaceRecord(null, null);
  if(!state.epdBySpace||typeof state.epdBySpace!=='object') state.epdBySpace={};
  return normalizeEpdSpaceRecord(state.epdBySpace[spaceId], spaceId);
}
function setEpdSpaceRecord(spaceId, patch){
  if(!spaceId) return null;
  if(!state.epdBySpace||typeof state.epdBySpace!=='object') state.epdBySpace={};
  const prev=state.epdBySpace[spaceId]||{};
  const next=normalizeEpdSpaceRecord(Object.assign({}, prev, patch||{}), spaceId);
  if(patch&&patch.boxId!==undefined && next.boxId && !next.connectedAt) next.connectedAt=new Date().toISOString();
  state.epdBySpace[spaceId]=next;
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('epd-space');
  return next;
}
function epdBySpaceSnapshotSlice(){
  const out={};
  Object.keys(state.epdBySpace||{}).forEach(sid=>{
    out[sid]=normalizeEpdSpaceRecord(state.epdBySpace[sid], sid);
  });
  return out;
}
function applyEpdBySpacePayload(raw){
  if(!raw||typeof raw!=='object') return;
  if(!state.epdBySpace||typeof state.epdBySpace!=='object') state.epdBySpace={};
  Object.keys(raw).forEach(sid=>{
    state.epdBySpace[sid]=normalizeEpdSpaceRecord(raw[sid], sid);
  });
}
function epdSpaceStatusLabel(st){
  if(st==='connected') return 'подключено';
  if(st==='error') return 'ошибка';
  return 'ждём boxId';
}
async function fetchEpdSpaceFromApi(spaceId){
  if(!API_BASE||!spaceId) return null;
  try{
    const headers=typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{Accept:'application/json'};
    const res=await fetch(`${API_BASE}/epd/space/${encodeURIComponent(spaceId)}`, { headers });
    if(!res.ok) return null;
    const data=await res.json().catch(()=>({}));
    return data&&data.epd?normalizeEpdSpaceRecord(data.epd, spaceId):null;
  }catch(_){ return null; }
}
async function saveEpdSpaceToApi(spaceId, patch){
  if(!API_BASE||!spaceId) return null;
  try{
    const headers=typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{Accept:'application/json','Content-Type':'application/json'};
    if(typeof armadaAdminDocumentsApiActive==='function'&&armadaAdminDocumentsApiActive()){
      const res=await fetchArmadaApi(`/spaces/${encodeURIComponent(spaceId)}/epd-connection`, {
        method:'PATCH', headers, body:JSON.stringify({ epd:patch||{} })
      }, PATCH_TIMEOUT_MS, true);
      if(res.ok) return await res.json().catch(()=>null);
    }
    const res=await fetch(`${API_BASE}/epd/space/${encodeURIComponent(spaceId)}`, {
      method:'PUT', headers, body:JSON.stringify(patch||{})
    });
    if(!res.ok) return null;
    return await res.json().catch(()=>null);
  }catch(_){ return null; }
}
async function syncEpdSpaceFromServer(spaceId){
  const remote=await fetchEpdSpaceFromApi(spaceId);
  if(!remote) return false;
  setEpdSpaceRecord(spaceId, remote);
  if(typeof persist==='function') persist();
  return true;
}
async function syncAllEpdSpacesFromServer(){
  if(!API_BASE) return 0;
  const ids=(state.spaces||[]).map(s=>s&&s.id).filter(Boolean);
  let n=0;
  for(const sid of ids){
    if(await syncEpdSpaceFromServer(sid)) n++;
  }
  return n;
}
function armadaDriverCompanyIdForStorage(){
  try{
    const g=typeof globalThis!=='undefined'?globalThis:(typeof window!=='undefined'?window:null);
    const fromGlobal=g&&g.DRIVER_COMPANY_ID;
    if(fromGlobal) return fromGlobal;
    if(typeof DRIVER_COMPANY_ID!=='undefined'&&DRIVER_COMPANY_ID) return DRIVER_COMPANY_ID;
  }catch(_){}
  return null;
}
function armadaDriverSessionId(){
  try{
    const raw=JSON.parse(localStorage.getItem('armada_driver_session_v1')||'null');
    if(raw&&raw.id) return String(raw.id);
  }catch(_){}
  return '';
}
function openShiftIdForLocalCompact(){
  if(state.shift&&!state.shift.endedAt) return state.shift.id;
  const sessId=armadaDriverSessionId();
  if(sessId){
    const open=(state.shifts||[]).find(s=>s&&!s.endedAt&&s.driverId&&String(s.driverId)===sessId);
    if(open) return open.id;
  }
  const name=armadaDriverSessionName();
  if(!name) return null;
  return null;
}
