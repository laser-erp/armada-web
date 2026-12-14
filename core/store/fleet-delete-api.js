/**
 * Удаление машины / водителя / фирмы на сервере (Евгений 16.11: удалённые копии «Наволоцкий» возвращались).
 * Сервер помечает запись в отдельной таблице как удалённую, иначе при следующей загрузке она вернётся.
 * kind: 'vehicles' | 'drivers' | 'companies'. Без API (локальный режим) — сразу ok.
 */
async function armadaDeleteFleetItem(kind, id){
  if(!id || typeof API_BASE==='undefined' || !API_BASE || typeof fetchArmadaApi!=='function') return { ok:true };
  const h=armadaApiJsonHeadersForWrite();
  delete h['Content-Type'];
  try{
    const res=await fetchArmadaApi(`/${kind}/${encodeURIComponent(id)}`, { method:'DELETE', headers:h }, 15000);
    if(res.ok || res.status===404) return { ok:true };
    let j={};
    try{ j=await res.json(); }catch(_){}
    return { ok:false, message:j.message||(res.status===403?'Нет прав на удаление':'Сервер не удалил запись (код '+res.status+')') };
  }catch(e){
    return { ok:false, message:'Нет связи с сервером — попробуйте ещё раз' };
  }
}
/** Удалить на сервере; при ошибке — сообщение и false. */
async function armadaDeleteFleetItemOrAlert(kind, id){
  const r=await armadaDeleteFleetItem(kind, id);
  if(!r.ok){ if(typeof armadaAlertFleet==='function') await armadaAlertFleet({ title:'Не удалено', message:r.message }); else alert(r.message); }
  return r.ok;
}
