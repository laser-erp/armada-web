/* Функции из core/sync/sync-entity.js (applyShiftApiResponse, persistDriverShiftImmediate, persistDriverShiftImmediateNow) — перенесено без изменений, фаза 7.4. Грузится ДО core/sync/sync-entity.js. */
async function applyShiftApiResponse(data){
  if(data&&data.dataEpoch!=null){
    const epoch=Number(data.dataEpoch)||0;
    if(epoch>(Number(state.dataEpoch)||0)) state.dataEpoch=epoch;
  }
  if(data&&data.shift&&data.shift.id){
    const rev=Number(data.rev);
    const srv=data.shift;
    const sid=srv.id;
    const withRev={...srv};
    if(rev) withRev._entityRev=rev;
    // БАГИ №144: ответ на сохранение, отправленное ДО выбора машины/шага ЕТО, затирал их пустыми значениями
    // (водитель выбрал машину, пока летел PATCH → смена снова без машины, кнопок выбора нет). Пустое с сервера
    // не стирает заполненное локально (машина и поля ЕТО не очищаются штатно).
    const keepLocal=(loc, next)=>{
      if(!loc) return next;
      SHIFT_KEEP_LOCAL_IF_SERVER_EMPTY.forEach(k=>{
        if((next[k]==null||next[k]==='')&&loc[k]!=null&&loc[k]!=='') next[k]=loc[k];
      });
      // «ждёт медосмотр» из устаревшего ответа не откатывает итог осмотра (допущен/не допущен/отменена)
      if(next.medStatus==='pending'&&loc.medStatus&&loc.medStatus!=='pending') next.medStatus=loc.medStatus;
      // Закрытие смены (S5 12:57): ответ на более раннее сохранение (без endedAt) не стирает закрытие, выставленное пока он летел
      if(loc.endedAt&&!next.endedAt){
        next.endedAt=loc.endedAt;
        if(next.parkingOdometer==null&&loc.parkingOdometer!=null) next.parkingOdometer=loc.parkingOdometer;
      }
      return next;
    };
    const i=(state.shifts||[]).findIndex(s=>s&&s.id===sid);
    if(i>=0) state.shifts[i]=keepLocal(state.shifts[i], {...state.shifts[i], ...withRev});
    else state.shifts.unshift(withRev);
    if(state.shift&&state.shift.id===sid) state.shift=keepLocal(state.shift, {...state.shift, ...withRev});
    if(Array.isArray(srv.orders)){
      srv.orders.forEach(o=>{
        if(!o||!o.id) return;
        const oi=(state.orders||[]).findIndex(x=>x&&x.id===o.id);
        if(oi>=0) state.orders[oi]={...state.orders[oi], ...o};
        else state.orders.push(o);
      });
    }
    persistLocalOnly();
  }
  try{
    if(data&&data.payload&&typeof mergeFullRemotePreservingLocal==='function'){
      mergeFullRemotePreservingLocal(data.payload);
      persistLocalOnly();
    }
  }catch(err){
    console.warn('shift api payload merge', err);
  }
  touchSyncServerOk();
}
function persistDriverShiftImmediate(opts={}){
  const run=driverShiftPushChain.catch(()=>{}).then(()=>persistDriverShiftImmediateNow(opts));
  driverShiftPushChain=run;
  return run;
}
async function persistDriverShiftImmediateNow(opts={}){
  persistLocalOnly();
  if(navigator.onLine===false){
    syncStatus='local';
    if(typeof updateDriverNetHint==='function') updateDriverNetHint();
    return { ok:false, offline:true };
  }
  // opts.shift — отправить именно эту смену (отмена «ждёт медосмотр»: синхронизация могла подменить state.shift копией без endedAt)
  let shift=opts.shift&&opts.shift.id?opts.shift:state.shift;
  if((!shift||!shift.id)&&typeof findOpenShift==='function') shift=findOpenShift();
  if(!shift||!shift.id) return { ok:true, skipped:true };
  if(opts.shift){
    // копия могла отстать по версии от предыдущего сохранения в очереди
    const canon=(state.shifts||[]).find(x=>x&&x.id===shift.id);
    const cr=canon&&canon._entityRev!=null?Number(canon._entityRev):null;
    if(cr!=null&&!(Number(shift._entityRev)>=cr)) shift._entityRev=cr;
  }
  if(typeof stampShiftOwner==='function') stampShiftOwner(shift, shift.driverName||DRIVER, shift.vehiclePlate);
  if(!shift.spaceId) return { ok:false, err:'no_space_id', message:'Нет кабинета (spaceId) у смены' };
  abortQueuedStatePush();
  // В режиме таблиц общая отправка водителя (pushServerState) сама вызывает это сохранение — ждать её нельзя (ждали бы себя);
  // параллельность и так исключает очередь driverShiftPushChain. В старом режиме — как было.
  const entityDriver=typeof armadaDriverMustNotPatchState==='function'&&armadaDriverMustNotPatchState();
  if(syncPushInFlight&&!entityDriver){
    try{ await syncPushInFlight; }catch(_){}
  }
  abortQueuedStatePush();
  syncStatus='syncing';
  if(typeof updateDriverNetHint==='function') updateDriverNetHint();
  let lastErr=null;
  let revConflictRefresh=false;
  for(let attempt=0; attempt<4; attempt++){
    if(attempt>0) await new Promise(r=>setTimeout(r, 400*attempt));
    try{
      await ensureArmadaApiToken({});
      const shiftRole=armadaApiTokenRole();
      if(shiftRole!=='driver'&&shiftRole!=='owner_driver'){
        return { ok:false, err:'not_driver_role', message:'Нужен вход водителя или частного перевозчика' };
      }
      const expectedRev=shift._entityRev!=null?Number(shift._entityRev):null;
      const sentSig=shiftResendSig(shift);
      const hasRev=expectedRev!=null&&!Number.isNaN(expectedRev);
      let res, data;
      if(hasRev){
        ({ res, data }=await patchShiftPayload(shift, expectedRev));
        if(res.status===404) ({ res, data }=await postShiftPayload(shift, null));
      }else{
        ({ res, data }=await postShiftPayload(shift, null));
        if(res.status===409&&data&&data.error==='shift_already_exists'){
          const rev=data.rev!=null?Number(data.rev):null;
          ({ res, data }=await patchShiftPayload(shift, rev));
        }
      }
      if(res.status===409&&data&&data.error==='rev_conflict'&&data.rev!=null){
        shift._entityRev=Number(data.rev);
        if(state.shift&&state.shift.id===shift.id) state.shift._entityRev=shift._entityRev;
        if(!revConflictRefresh){
          revConflictRefresh=true;
          const fresh=await driverRefreshShiftAfterRevConflict(shift.id);
          if(fresh&&fresh.endedAt){
            if(state.shift&&state.shift.id===shift.id) state.shift=null;
            abortQueuedStatePush();
            applySyncPushSuccess();
            return { ok:true, skipped:true, closedOnServer:true };
          }
          if(fresh){
            // Не подменять смену серверной копией: потеряем закрытие/одометр (26.10: 409 по кругу, смена не закрывалась). Берём только номер версии.
            const fr=fresh._entityRev!=null?Number(fresh._entityRev):null;
            const cur=Number(shift._entityRev);
            shift._entityRev=fr!=null&&!Number.isNaN(fr)&&fr>cur?fr:cur;
            // refresh мог положить в state.shift серверную копию — вернуть свою (с закрытием)
            if(state.shift&&state.shift.id===shift.id) state.shift=shift;
            continue;
          }
        }
        return { ok:false, err:'rev_conflict', message:'Смена уже изменена на сервере. Обновите страницу.' };
      }
      if(res.status===503&&data&&data.error==='shifts_entity_disabled'){
        return pushServerState(opts.prevPlainPins, { forceLegacyState:true });
      }
      if(res.status===409&&data&&data.error==='vehicle_in_open_shift'&&typeof driverShiftVehicleBusy==='function'){
        return driverShiftVehicleBusy(shift, data); // №183
      }
      if(!res.ok){
        const msg=data.message||data.error||(`HTTP ${res.status}`);
        return { ok:false, err:data.error||'shift_failed', message:String(msg) };
      }
      await applyShiftApiResponse(data);
      abortQueuedStatePush();
      applySyncPushSuccess();
      // БАГИ №144: пока летело это сохранение, водитель выбрал машину/прошёл ЕТО — их отправка в очереди отменялась
      // (abortQueuedStatePush), на сервере смена оставалась без машины. Изменилось после отправки — отправляем ещё раз.
      const live=state.shift&&state.shift.id===shift.id?state.shift:null;
      if(live&&!opts.shift&&shiftResendSig(live)!==sentSig){
        setTimeout(()=>{ persistDriverShiftImmediate({ resend:true }).catch(()=>{}); }, 0);
      }
      return { ok:true, rev:data.rev, dataEpoch:data.dataEpoch, serverEndedAt:data&&data.shift?(data.shift.endedAt||null):undefined };
    }catch(err){
      lastErr=err;
      console.warn('driver shift push attempt', attempt+1, err);
    }
  }
  applySyncPushFailure(lastErr, 'driver shift push');
  return { ok:false, offline:false, err:lastErr, message:lastErr&&lastErr.message?String(lastErr.message):'Не удалось сохранить смену на сервере' };
}
