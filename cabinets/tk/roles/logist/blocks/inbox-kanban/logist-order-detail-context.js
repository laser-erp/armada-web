/* АРМАДА logist / inbox-kanban — контекст открытой заявки: reload/pull-to-refresh возвращает ту же карточку (27.12.2026). */
const ARMADA_DETAIL_ID_KEY='armada_detail_id_v1';
const ARMADA_DETAIL_ID_HASH_PREFIX='#order=';

/** id из hash URL (#order=<id>) — запасной источник после перезапуска PWA. */
function armadaDetailContextHashId(){
  try{
    const h=String((typeof location!=='undefined'&&location.hash)||'');
    if(h.indexOf(ARMADA_DETAIL_ID_HASH_PREFIX)!==0) return '';
    return decodeURIComponent(h.slice(ARMADA_DETAIL_ID_HASH_PREFIX.length));
  }catch(_){ return ''; }
}
/** Сохранённый id: sessionStorage → hash. */
function armadaDetailContextSavedId(){
  try{
    const s=String(sessionStorage.getItem(ARMADA_DETAIL_ID_KEY)||'').trim();
    if(s) return s;
  }catch(_){}
  return armadaDetailContextHashId();
}
function armadaDetailContextWriteHash(id){
  try{
    if(typeof history==='undefined'||typeof location==='undefined'||!history.replaceState) return;
    const cur=String(location.hash||'');
    if(!id&&cur&&cur.indexOf(ARMADA_DETAIL_ID_HASH_PREFIX)!==0) return; // чужой hash (не заявка) не трогаем
    const want=id?ARMADA_DETAIL_ID_HASH_PREFIX+encodeURIComponent(id):'';
    if(cur===want) return;
    history.replaceState(history.state,'',String(location.pathname||'')+String(location.search||'')+want);
  }catch(_){}
}
/** Открыли/сменили заявку — запоминаем id. */
function armadaDetailContextSave(id){
  const sid=String(id||'').trim();
  if(!sid){ armadaDetailContextClear(); return; }
  try{ sessionStorage.setItem(ARMADA_DETAIL_ID_KEY,sid); }catch(_){}
  armadaDetailContextWriteHash(sid);
}
/** Закрыли карточку / заявка стала недоступна — контекст очищаем. */
function armadaDetailContextClear(){
  try{ sessionStorage.removeItem(ARMADA_DETAIL_ID_KEY); }catch(_){}
  armadaDetailContextWriteHash('');
}
function armadaDetailContextCanRestore(o){
  if(!o||o.deletedAt) return false;
  if(typeof currentAdmin==='undefined'||!currentAdmin) return false;
  if(typeof canAdminSeeOrder==='function'&&!canAdminSeeOrder(o)) return false;
  return true;
}
/** Восстановление после загрузки state и рендера списка: та же заявка или тихо остаёмся в списке. */
function armadaDetailContextRestore(){
  try{
    if(typeof state==='undefined'||!state) return false;
    const id=armadaDetailContextSavedId();
    if(!id) return false;
    if(typeof currentAdmin==='undefined'||!currentAdmin) return false; // ждём вход/восстановление сессии
    if(typeof document!=='undefined'&&typeof document.querySelector==='function'&&document.querySelector('#admin-detail.show')) return false;
    if(typeof openDetail!=='function') return false;
    const o=(state.orders||[]).find(x=>x&&x.id===id);
    if(!o){
      // state ещё не пришёл с сервера: не теряем сохранённую заявку до завершения sync
      const orders=state.orders||[];
      const synced=typeof syncStatus!=='undefined'&&(syncStatus==='ok'||syncStatus==='error');
      if(orders.length||synced) armadaDetailContextClear();
      return false;
    }
    if(!armadaDetailContextCanRestore(o)){ armadaDetailContextClear(); return false; }
    openDetail(id);
    return true;
  }catch(_){ return false; }
}
if(typeof armadaCoreOn==='function'){
  armadaCoreOn('sync:pulled:admin', ()=>{ armadaDetailContextRestore(); });
}
