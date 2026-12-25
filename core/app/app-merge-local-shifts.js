/* Общий код приложения (app.js): mergeLocalShifts, etrnTitulSignedScore, mergeOrderEtrn … — перенесено из app.js без изменений, фаза 7.4. */
function mergeLocalShifts(localShifts){
  if(!Array.isArray(localShifts)||!localShifts.length) return false;
  let changed=false;
  const byId=new Map((state.shifts||[]).map(s=>[s.id,s]));
  localShifts.forEach(ls=>{
    if(!ls||!ls.id) return;
    const cur=byId.get(ls.id);
    if(!cur){
      if(typeof shiftLocalMergeAllowed==='function'&&!shiftLocalMergeAllowed(ls)) return;
      state.shifts=(state.shifts||[]);
      state.shifts.unshift(ls);
      byId.set(ls.id, ls);
      changed=true;
      return;
    }
    // Никогда не откатываем пройденный ЕТО локальной «дырявой» копией
    const localWeakerEto=isEtoDone(cur) && !isEtoDone(ls);
    const localWeakerFields=etoFieldsComplete(cur) && !etoFieldsComplete(ls);
    // Локально закрытая смена важнее «открытой» копии с сервера
    if(ls.endedAt && !cur.endedAt){
      const keepOrders=cur.orders, keepMsgs=cur.messages;
      Object.assign(cur, ls);
      cur.orders=keepOrders||[];
      cur.messages=keepMsgs||[];
      if(mergeShiftOrders(cur, ls)) {}
      if(mergeShiftMessages(cur, ls)) {}
      changed=true;
      return;
    }
    // Не открывать снова уже закрытую смену локальной открытой копией
    if(cur.endedAt && !ls.endedAt){
      if(cur.abandoned && (isEtoDone(ls) || etoProgressScore(ls)>etoProgressScore(cur))){
        const keepOrders=cur.orders, keepMsgs=cur.messages;
        Object.assign(cur, ls);
        cur.abandoned=false;
        cur.endedAt=null;
        cur.orders=keepOrders||[];
        cur.messages=keepMsgs||[];
        mergeShiftOrders(cur, ls);
        mergeShiftMessages(cur, ls);
        changed=true;
      } else {
        // даже если не открываем — забрать заказы/чат с локальной копии
        if(mergeShiftOrders(cur, ls)) changed=true;
        if(mergeShiftMessages(cur, ls)) changed=true;
      }
      return;
    }
    // Поля ЕТО с более полной стороны (без слепого Object.assign — он сносил orders/messages)
    if(!localWeakerEto && !localWeakerFields){
      if(etoProgressScore(ls)>etoProgressScore(cur) || (!!ls.completedAt && !cur.completedAt)){
        ['vehiclePlate','odometer','fuelLiters','fuelPricePerLiter','fuelType','refuelFull','etoRefueled','gur','coolant','oil','light','completedAt',
          'powerSteeringLevel','coolantLevel','engineOilLevel','fuelRemainingLiters',
          'lastOdometerPoint','parkingOdometer','driverName','ownCompanyId','ownCompanyName',
          'ownerAdminId','ownerAdminName','spaceId','lockEto'].forEach(k=>{
          if(ls[k]!=null && ls[k]!=='') cur[k]=ls[k];
        });
        changed=true;
      } else {
        ['lastOdometerPoint','parkingOdometer','vehiclePlate'].forEach(k=>{
          if((cur[k]==null||cur[k]==='') && ls[k]!=null && ls[k]!==''){ cur[k]=ls[k]; changed=true; }
        });
      }
    }
    // Заказы и чат — всегда в обе стороны, ничего не отваливается
    if(mergeShiftOrders(cur, ls)) changed=true;
    if(mergeShiftMessages(cur, ls)) changed=true;
  });
  if(healOrphanOrdersIntoShifts()) changed=true;
  return changed;
}
/* orderProgressScore → core/order/order-guards.js */
function etrnTitulSignedScore(et){
  if(!et||!et.tituls) return 0;
  return ['t1','t2','t3','t4'].reduce((n,k)=>n+(et.tituls[k]==='signed'?1:0),0);
}
/** ЭТрН с сервера не терять при merge localStorage ↔ state (важно для портала заказчика). */
function mergeOrderEtrn(cur, lo){
  if(!cur||!lo||!lo.etrn) return false;
  const a=cur.etrn, b=lo.etrn;
  if(!a){ cur.etrn=structuredClone(b); return true; }
  const sa=etrnTitulSignedScore(a), sb=etrnTitulSignedScore(b);
  if(sb>sa){ cur.etrn=structuredClone(b); return true; }
  let changed=false;
  cur.etrn.tituls=cur.etrn.tituls||{};
  const bt=b.tituls||{};
  ['t1','t2','t3','t4'].forEach(k=>{
    if(bt[k]==='signed'&&cur.etrn.tituls[k]!=='signed'){ cur.etrn.tituls[k]='signed'; changed=true; }
    else if(!cur.etrn.tituls[k]&&bt[k]){ cur.etrn.tituls[k]=bt[k]; changed=true; }
  });
  if(!cur.etrn.shipperSignToken&&b.shipperSignToken){ cur.etrn.shipperSignToken=b.shipperSignToken; changed=true; }
  if(!cur.etrn.externalId&&b.externalId){ cur.etrn.externalId=b.externalId; changed=true; }
  if((!cur.etrn.status||cur.etrn.status==='draft')&&b.status&&b.status!=='draft'){ cur.etrn.status=b.status; changed=true; }
  return changed;
}
/** Слить поля: не затирать заполненное пустым; время/закрытие — от более полной копии. */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** В ответе GET /state есть явный массив orders (не entity-режим без списка). */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
function customerPortalPendingOrderIds(){
  if(typeof loadCustomerPortalSyncQueue!=='function') return new Set();
  const ids=loadCustomerPortalSyncQueue().map(x=>x&&x.orderId).filter(Boolean);
  return new Set(ids);
}
/** Локальный заказ, который ещё не на сервере — не удалять при prune после pull. */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** После полного pull: убрать «призраков», которых сервер не отдаёт для этой роли/space. */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** Не потерять локальные открытые/в-пути заказы при remote_ahead. */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** Подтянуть назначения с сервера, если локальная копия устарела (эпоха выше, но без водителя). */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** После sync: канон state.orders, назначение и снятие ложного «закрыт». */
/* order-guards: merge/prune/reconcile → core/order/order-guards.js */
/** Восстановить поля ЕТО из истории чата (если sync затёр поля, но сообщения остались). */
function hydrateEtoFromMessages(shift){
  if(!shift || !Array.isArray(shift.messages) || !shift.messages.length) return false;
  let changed=false;
  const msgs=shift.messages;
  const fluidRe=new RegExp('^(ГУР|ОЖ|Масло ДВС):\\s*(' + FLUIDS.join('|') + ')\\s*$');
  const setIf=(key, val)=>{
    if(val==null || val==='') return;
    if(shift[key]==null || shift[key]===''){ shift[key]=val; changed=true; }
  };
  // Авто из ответа бота / пузыря водителя
  if(!shift.vehiclePlate){
    for(const m of msgs){
      const t=String(m.text||'');
      const bot=t.match(/госномером\s+([A-ZА-ЯЁ0-9\s]+)/i) || t.match(/гос\.?\s*номером\s+([A-ZА-ЯЁ0-9\s]+)/i);
      if(bot){ setIf('vehiclePlate', bot[1].replace(/\s+/g,' ').trim()); break; }
    }
  }
  // Одометр / топливо / жидкости из ответов водителя по порядку шагов
  let expect='vehicle';
  for(const m of msgs){
    const t=String(m.text||'').trim();
    if(m.author==='bot'){
      if(/одометр/i.test(t) && /стоянк/i.test(t)) expect='odometer';
      else if(/остаток топлива/i.test(t)) expect='fuel';
      else if(/уровен[ья].*ГУР|жидкост[иь] ГУР/i.test(t)) expect='gur';
      else if(/уровен[ья].*ОЖ|укажите уровень ОЖ/i.test(t)) expect='coolant';
      else if(/осветительн/i.test(t)) expect='lights';
      else if(/масла в ДВС|уровень масла/i.test(t)) expect='oil';
      else if(/Спасибо за прохождение ЕТО/i.test(t)){
        if(!shift.completedAt && (shift.oil||shift.engineOilLevel)){
          shift.completedAt=shift.startedAt||new Date().toISOString();
          changed=true;
        }
      }
      continue;
    }
    if(m.author!=='driver') continue;
    const fluid=t.match(fluidRe);
    if(fluid){
      const kind=fluid[1], level=fluid[2];
      if(kind==='ГУР'){ setIf('gur', level); setIf('powerSteeringLevel', level); }
      else if(kind==='ОЖ'){ setIf('coolant', level); setIf('coolantLevel', level); }
      else if(kind==='Масло ДВС'){ setIf('oil', level); setIf('engineOilLevel', level); }
      continue;
    }
    if(/^Ближний свет:/i.test(t)){
      const low=(t.match(/Ближний свет:\s*(Да|Нет)/i)||[])[1];
      const brake=(t.match(/Стоп-сигналы:\s*(Да|Нет)/i)||[])[1];
      const turn=(t.match(/Указатели поворотов:\s*(Да|Нет)/i)||[])[1];
      if(low&&brake&&turn){
        shift.light=Object.assign({}, shift.light||{}, {lowBeam:low, brake, turn});
        changed=true;
      }
      continue;
    }
    if(expect==='odometer' && /^\d{4,7}$/.test(t) && shift.odometer==null){
      shift.odometer=+t; shift.lastOdometerPoint=+t; changed=true; expect='fuel';
    } else if(expect==='fuel'){
      const fl=t.match(/^(\d+(?:[.,]\d+)?)\s*л?$/i);
      if(fl && shift.fuelLiters==null){
        shift.fuelLiters=+String(fl[1]).replace(',','.');
        if(shift.fuelRemainingLiters==null) shift.fuelRemainingLiters=shift.fuelLiters;
        changed=true; expect='gur';
      }
    } else if(expect==='vehicle' && !shift.vehiclePlate && /[A-ZА-ЯЁ]\s*\d{3}\s*[A-ZА-ЯЁ]{2}\s*\d{2,3}/i.test(t)){
      setIf('vehiclePlate', t.replace(/\s+/g,' ').trim());
    }
  }
  // Если все пункты есть в сообщениях, но completedAt нет — выставим
  if(!shift.completedAt && shift.vehiclePlate && shift.odometer!=null && shift.fuelLiters!=null
    && (shift.gur||shift.powerSteeringLevel) && (shift.coolant||shift.coolantLevel)
    && (shift.oil||shift.engineOilLevel)){
    const L=shift.light||{};
    if(L.lowBeam&&L.brake&&L.turn){
      shift.completedAt=shift.startedAt||new Date().toISOString();
      changed=true;
    }
  }
  return changed;
}
