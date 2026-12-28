/* Общий код приложения (app.js): hydrateOrdersFromMessages, isCreateFlowStep, isAssignedFlowStep … — перенесено из app.js без изменений, фаза 7.4. */
/* hydrateMsgAfterOrder → core/app/app-hydrate-msg-after-order.js (№214) */
function hydrateOrdersFromMessages(){
  let changed=false;
  const bySeq=new Map();
  (state.orders||[]).forEach(o=>{ if(o&&o.sequentialNumber!=null) bySeq.set(+o.sequentialNumber, o); });
  (state.shifts||[]).forEach(s=>{
    (s.orders||[]).forEach(o=>{
      if(!o||o.sequentialNumber==null) return;
      const cur=bySeq.get(+o.sequentialNumber);
      if(!cur){ bySeq.set(+o.sequentialNumber, o); return; }
      if(mergeOrderFields(cur, o)) changed=true;
      if(mergeOrderFields(o, cur)) changed=true;
    });
    const msgs=s.messages||[];
    for(let i=0;i<msgs.length;i++){
      const t=String(msgs[i].text||'');
      const departBot=t.match(/Выезд зафиксирован[\s\S]*?№\s*(\d+)[\s\S]*?Одометр выезда:\s*(\d+)/i);
      if(departBot){
        const o=bySeq.get(+departBot[1]);
        if(hydrateOrderCanTakeDepart(o)&&(o.departOdometer==null||o.departOdometer==='')&&hydrateMsgAfterOrder(o, msgs[i])){
          o.departOdometer=+departBot[2];
          if(!o.departAt) o.departAt=msgs[i].at||new Date().toISOString();
          changed=true;
        }
      }
      if(msgs[i].author==='driver'){
        const departDrv=String(msgs[i].text||'').match(/Выехал\s*[·•]?\s*заказ\s*№\s*(\d+)\s*[·•]?\s*(\d+)\s*км/i);
        if(departDrv){
          const o=bySeq.get(+departDrv[1]);
          if(hydrateOrderCanTakeDepart(o)&&(o.departOdometer==null||o.departOdometer==='')&&hydrateMsgAfterOrder(o, msgs[i])){
            o.departOdometer=+departDrv[2];
            if(!o.departAt) o.departAt=msgs[i].at||new Date().toISOString();
            changed=true;
          }
        }
      }
      const closed=t.match(/Заказ №\s*(\d+)\s*закрыт[\s\S]*?Одометр окончания:\s*(\d+)/i)
        || t.match(/Заказ №\s*(\d+)\s*закрыт/i);
      if(!closed) continue;
      const seq=+closed[1];
      const o=bySeq.get(seq);
      if(!o) continue;
      const at=msgs[i].at||null;
      if(!canHydrateCloseFromShiftMessage(o, s, at)) continue;
      let endOdo=closed[2]?+closed[2]:null;
      if(endOdo==null){
        const m=t.match(/Одометр окончания:\s*(\d+)/i);
        if(m) endOdo=+m[1];
      }
      if(endOdo!=null && o.endOdometer==null){ o.endOdometer=endOdo; changed=true; }
      if(endOdo!=null && o.startOdometer!=null && o.loadedKm==null){
        o.loadedKm=Math.max(0, endOdo-o.startOdometer); changed=true;
      }
      if(!o.closedAt){ o.closedAt=at||o.parkingAt||o.endAt||new Date().toISOString(); changed=true; }
      if(!o.endAt){ o.endAt=at||o.closedAt; changed=true; }
      // одометр стоянки — сообщение водителя перед «закрыт» или сразу после вопроса про стоянку
      if(o.emptyKmAfter==null && o.endOdometer!=null){
        for(let j=i-1;j>=Math.max(0,i-6);j--){
          if(msgs[j].author!=='driver') continue;
          const park=String(msgs[j].text||'').replace(/\D/g,'');
          if(park && +park>=o.endOdometer){
            o.emptyKmAfter=Math.max(0, +park-o.endOdometer);
            if(!o.parkingAt) o.parkingAt=msgs[j].at||o.closedAt;
            changed=true;
            break;
          }
        }
      } else if(o.emptyKmAfter!=null && !o.parkingAt){
        o.parkingAt=at||o.closedAt; changed=true;
      }
      ensureOrderTimeStamps(o);
    }
  });
  if(changed){
    (state.orders||[]).forEach(o=>ensureOrderTimeStamps(o));
    // выровнять копии в сменах
    const byId=new Map((state.orders||[]).map(o=>[o.id,o]));
    (state.shifts||[]).forEach(s=>{
      (s.orders||[]).forEach((o,idx)=>{
        const live=byId.get(o.id);
        if(live) s.orders[idx]=live;
      });
    });
  }
  return changed;
}
/** Шаги самосоздания / прибытия — не держать, если заказа уже нет. */
function isCreateFlowStep(os){
  return ['chooseVehicle','arrivalOdometer','dayNumber','loading','unloading','startAssignedOdometer'].includes(os||'');
}
function isAssignedFlowStep(os){
  return os==='arriveAssignedOdometer' || os==='departAssignedOdometer';
}
function draftHasCreateProgress(d){
  if(!d || typeof d!=='object') return false;
  return d.dayNumber!=null || !!(d.loading||d.load||d.loadingAddress)
    || !!(d.unloading||d.unload||d.unloadingAddress)
    || d.arrivalOdo!=null || d.startOdometer!=null || d.arrivalOdometer!=null;
}
/** Сброс залипшего orderStep после синка (закрытый заказ / пустой draft). */
function healStuckOrderSteps(){
  let changed=false;
  (state.shifts||[]).forEach(s=>{
    if(!s || s.endedAt) return;
    const step=s.orderStep||'idle';
    if(!step || step==='idle') return;
    if(step==='closingEmptyAfter' || step==='askRefuel' || step==='closingOdometer' || step==='closingSignT4'
      || step==='fuelPrice' || step==='fuelAmount' || /^postClose|^closeShift|^closePrev/.test(step)) return;
    const open=(state.orders||[]).find(o=>!looksClosedOrder(o) && !o.cancelledAt && o.startOdometer!=null && orderBelongsToShiftDriver(o,s));
    const enRoute=(state.orders||[]).find(o=>orderEnRouteToLoading(o)&&orderBelongsToShiftDriver(o,s));
    if(isAssignedFlowStep(step)){
      if(typeof healStaleDriverShiftStep==='function'&&healStaleDriverShiftStep(s)){ changed=true; return; }
      if(enRoute) return;
      if(step==='departAssignedOdometer'){
        const pending=(state.orders||[]).some(o=>!looksClosedOrder(o) && !o.cancelledAt && o.startOdometer==null && o.departOdometer==null && !o.onExchange && orderBelongsToShiftDriver(o,s));
        if(pending) return;
      }
      s.orderStep='idle'; s.draft={}; changed=true;
      return;
    }
    if(!isCreateFlowStep(step)) return;
    if(open || enRoute) return;
    if(draftHasCreateProgress(s.draft)) return;
    // Пустой/почти пустой draft + нет открытого заказа: смотрим, не перебил ли sync закрытым заказом
    const msgs=s.messages||[];
    let sawCreate=false, sawClosedAfter=false;
    for(const m of msgs){
      const t=String(m.text||'');
      if(/Заказ на авто|одометр по прибытию на загрузку|Укажите номер заказа за день|адрес загрузки/i.test(t)) sawCreate=true;
      if(sawCreate && (/закрыт \(восстановлен|Заказ №\d+: закрыт/i.test(t) || (m.author==='bot' && /восстановлен в смене/i.test(t)))){
        sawClosedAfter=true;
      }
    }
    if(sawClosedAfter || step==='arrivalOdometer'){
      // arrivalOdometer без прогресса и без живого заказа — безопасно сбросить (можно снова «Создать заказ»)
      s.orderStep='idle';
      s.draft={};
      changed=true;
    }
  });
  return changed;
}
/** Дожать зависшее закрытие: есть closeOdo в draft смены, заказ ещё «в работе». */
function healStuckClosing(){
  let changed=false;
  (state.shifts||[]).forEach(s=>{
    if(!s||s.endedAt) return;
    const d=s.draft||{};
    const step=s.orderStep||'';
    // Только зависший шаг «после заправки / до стоянки» — не трогаем активный ввод одометра/заправки
    if(step!=='closingEmptyAfter') return;
    if(d.closeOdo==null) return;
    const id=d.closingOrderId;
    let o=id?(state.orders||[]).find(x=>x.id===id):null;
    if(!o){
      o=(state.orders||[])
        .filter(x=>!looksClosedOrder(x) && !x.cancelledAt && x.startOdometer!=null && orderBelongsToShiftDriver(x,s))
        .sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0))[0];
    }
    if(!o || looksClosedOrder(o)){
      if(step==='closingEmptyAfter'||step==='askRefuel'){
        s.orderStep='idle'; s.draft={}; changed=true;
      }
      return;
    }
    const end=+d.closeOdo;
    if(!(end>=o.startOdometer)) return;
    const now=d.endAt||d.parkingAt||new Date().toISOString();
    o.endOdometer=end;
    o.loadedKm=end-o.startOdometer;
    o.closedAt=now;
    o.endAt=d.endAt||now;
    o.parkingAt=d.parkingAt||now;
    o.emptyKmAfter=(d.parkingAfterOdo!=null && d.parkingAfterOdo>=end)?Math.max(0,d.parkingAfterOdo-end):0;
    o.refueled=!!d.closeRefueled;
    if(!o.refueled){
      o.fuelLiters=null;
      o.fuelPricePerLiter=(d.fuelPrice!=null && d.fuelPrice>0)?d.fuelPrice:resolveFuelPriceWithoutRefuel(o.vehiclePlate, o.id);
    }
    ensureOrderTimeStamps(o);
    applyClientTariff(o);
    if(typeof onOrderClosedBilling==='function') onOrderClosedBilling(o);
    s.orderStep='idle';
    s.draft={};
    s.lastOdometerPoint=end;
    changed=true;
  });
  if(changed){
    const byId=new Map((state.orders||[]).map(o=>[o.id,o]));
    (state.shifts||[]).forEach(s=>{
      (s.orders||[]).forEach((o,idx)=>{ const live=byId.get(o.id); if(live) s.orders[idx]=live; });
    });
  }
  return changed;
}
