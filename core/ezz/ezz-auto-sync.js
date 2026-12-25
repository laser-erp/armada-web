/* Автосинк входящих ЭЗЗ из Контура (Диадок) → заказы во «Входящих».
   Кабинет логиста (/a): раз в ~2 минуты при открытой вкладке + при возврате на вкладку.
   Если синк создал/обновил заказы — подтягиваем свежее состояние и перерисовываем.
   Отправка титулов (Т1/Т2) здесь НЕ выполняется — только чтение входящих. */
let __ezzAutoSyncBusy=false;
let __ezzAutoSyncLast=0;
let __ezzAutoSyncTimer=null;
function armadaEzzUnrefTimer(t){ try{ if(t&&typeof t.unref==='function') t.unref(); }catch(_){} return t; }

function armadaEzzAutoSyncAllowed(){
  if(typeof API_BASE==='undefined'||!API_BASE) return false;
  if(typeof document!=='undefined'&&document.hidden) return false;
  if(typeof armadaApiTokenRole==='function'){ const r=armadaApiTokenRole(); if(r&&r!=='admin') return false; }
  if(typeof armadaCustomerPortalActive==='function'&&armadaCustomerPortalActive()) return false;
  if(typeof currentAdmin==='undefined'||!currentAdmin) return false;
  if(typeof currentSpaceId!=='function'||!currentSpaceId()) return false;
  return true;
}
async function armadaEzzSyncOnce(reason){
  if(__ezzAutoSyncBusy||!armadaEzzAutoSyncAllowed()) return {ok:false,skipped:true};
  const now=Date.now();
  if(reason==='timer'&&now-__ezzAutoSyncLast<110000) return {ok:true,throttled:true};
  __ezzAutoSyncLast=now;
  __ezzAutoSyncBusy=true;
  try{
    const headers=typeof armadaApiJsonHeaders==='function'?armadaApiJsonHeaders():{'Content-Type':'application/json',Accept:'application/json'};
    const spaceId=typeof currentSpaceId==='function'?(currentSpaceId()||''):'';
    const res=await fetch(`${API_BASE}/epd/ezz/sync`,{method:'POST',headers,body:JSON.stringify({spaceId,limit:10})});
    const data=await res.json().catch(()=>({}));
    if(res.ok&&data&&((data.created||0)+(data.updated||0))>0){
      if(typeof pullRemoteUpdates==='function'){ try{ await pullRemoteUpdates('ezz-sync'); }catch(_){} }
      if(typeof renderAdmin==='function'){ try{ renderAdmin(); }catch(_){} }
      if(typeof logOpsEvent==='function'){ try{ logOpsEvent('ezz','Синк ЭЗЗ: новых '+(data.created||0)+', обновлено '+(data.updated||0), {items:(data.items||[]).slice(0,5)}); }catch(_){} }
    }
    return data;
  }catch(_){
    return {ok:false,error:'network'};
  }finally{
    __ezzAutoSyncBusy=false;
  }
}
function armadaEzzAutoSyncTick(){
  if(!armadaEzzAutoSyncAllowed()) return;
  if(Date.now()-__ezzAutoSyncLast<110000) return;
  armadaEzzSyncOnce('timer');
}
function armadaEzzAutoSyncInit(){
  if(typeof window==='undefined'||window.__ezzAutoSyncInited) return;
  window.__ezzAutoSyncInited=true;
  armadaEzzUnrefTimer(setTimeout(armadaEzzAutoSyncTick, 6000));
  if(__ezzAutoSyncTimer) clearInterval(__ezzAutoSyncTimer);
  __ezzAutoSyncTimer=armadaEzzUnrefTimer(setInterval(armadaEzzAutoSyncTick, 30000));
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) armadaEzzUnrefTimer(setTimeout(armadaEzzAutoSyncTick, 2000)); });
}
/* В node/jsdom-тестах (userAgent = 'node' / jsdom) таймеры не запускаем — иначе процесс тестов не завершается. */
function armadaEzzAutoSyncEnvOk(){
  if(typeof window==='undefined'||typeof document==='undefined'||typeof navigator==='undefined') return false;
  const ua=String((navigator&&navigator.userAgent)||'');
  if(/jsdom|node/i.test(ua)) return false;
  if(window.__ARMADA_EZZ_AUTO_SYNC_DISABLED__) return false;
  return true;
}
if(armadaEzzAutoSyncEnvOk()) armadaEzzAutoSyncInit();
