/* Общий код приложения (app.js): mergeShiftOrders, mergeShiftMessages, detachOrderFromOtherDriverShifts … — перенесено из app.js без изменений, фаза 7.4. */
function mergeShiftOrders(cur, ls){
  if(!cur||!ls) return false;
  let changed=false;
  if(!Array.isArray(cur.orders)) cur.orders=[];
  const byId=new Map(cur.orders.map(o=>[o.id,o]));
  (ls.orders||[]).forEach(lo=>{
    if(!lo||!lo.id) return;
    const existing=byId.get(lo.id);
    if(!existing){
      cur.orders.push(lo);
      byId.set(lo.id, lo);
      changed=true;
      return;
    }
    if(mergeTwoOrderCopies(existing, lo)) changed=true;
  });
  return changed;
}
/** Слить чат смены: не терять пузыри при sync. */
function mergeShiftMessages(cur, ls){
  if(!cur||!ls) return false;
  const a=Array.isArray(cur.messages)?cur.messages.slice():[];
  const b=Array.isArray(ls.messages)?ls.messages.slice():[];
  if(!b.length) return false;
  if(!a.length){ cur.messages=b; return true; }
  const key=m=>`${m&&m.author}|${String(m&&m.text||'').slice(0,120)}`;
  const base=a.length>=b.length?a:b;
  const other=a.length>=b.length?b:a;
  const seen=new Set(base.map(key));
  const out=base.slice();
  let added=false;
  other.forEach(m=>{
    if(!m) return;
    const k=key(m);
    if(seen.has(k)) return;
    out.push(m);
    seen.add(k);
    added=true;
  });
  const prevLen=(cur.messages||[]).length;
  if(added || out.length!==prevLen){
    cur.messages=out;
    return true;
  }
  return false;
}
/** До выезда: снять заказ из смен других водителей (замена водителя). */
function detachOrderFromOtherDriverShifts(orderId, newDriverName, newDriverId){
  const oid=String(orderId||'').trim();
  if(!oid) return false;
  let changed=false;
  const dropFrom=(list)=>{
    if(!Array.isArray(list)) return;
    const next=list.filter(o=>!o||o.id!==oid);
    if(next.length!==list.length) changed=true;
    return next;
  };
  (state.shifts||[]).forEach(s=>{
    if(!s||!Array.isArray(s.orders)||!s.orders.some(o=>o&&o.id===oid)) return;
    const keepId=newDriverId&&s.driverId&&String(s.driverId)===String(newDriverId);
    if(keepId) return;
    s.orders=dropFrom(s.orders);
  });
  if(state.shift&&Array.isArray(state.shift.orders)&&state.shift.orders.some(o=>o&&o.id===oid)){
    const keepId=newDriverId&&state.shift.driverId&&String(state.shift.driverId)===String(newDriverId);
    if(!keepId) state.shift.orders=dropFrom(state.shift.orders);
  }
  if(changed&&typeof relinkShiftOrderRefs==='function') relinkShiftOrderRefs();
  return changed;
}
/** Подобрать смену для заказа: тот же водитель/авто/день. */
function findShiftForOrder(order){
  if(!order) return null;
  const orderDay=localDayKey(order.createdAt||order.arrivedAt||order.closedAt||order.endAt);
  const list=(state.shifts||[]).filter(s=>{
    if(!s||s.abandoned) return false;
    if(!orderSameDriverAsShift(order,s) && (orderAssignedDriverId(order)||shiftAssignedDriverId(s))) return false;
    if(order.vehiclePlate && s.vehiclePlate && !sameVehiclePlate(order.vehiclePlate, s.vehiclePlate)) return false;
    const sDay=localDayKey(s.startedAt);
    if(orderDay && sDay && orderDay===sDay) return true;
    if(!s.endedAt && sDay && orderDay && sDay<=orderDay) return true;
    return false;
  }).sort((a,b)=>{
    const aExact=(localDayKey(a.startedAt)===orderDay)?1:0;
    const bExact=(localDayKey(b.startedAt)===orderDay)?1:0;
    if(bExact!==aExact) return bExact-aExact;
    const aOpen=a.endedAt?0:1, bOpen=b.endedAt?0:1;
    if(bOpen!==aOpen) return bOpen-aOpen;
    return new Date(b.startedAt)-new Date(a.startedAt);
  });
  return list[0]||null;
}
/**
 * Заказы, которые есть в общем списке, но выпали из смены —
 * вернуть в смену и отметить в чате (чтобы карточка и чат не расходились).
 */
function healOrphanOrdersIntoShifts(){
  let changed=false;
  const linked=new Set();
  (state.shifts||[]).forEach(s=>{
    (s.orders||[]).forEach(o=>{ if(o&&o.id) linked.add(o.id); });
  });
  const dead=deletedOrderIdSet();
  (state.orders||[]).forEach(o=>{
    if(!o||!o.id||o.cancelledAt||dead.has(o.id)||linked.has(o.id)) return;
    const host=findShiftForOrder(o);
    if(!host) return;
    host.orders=host.orders||[];
    host.orders.push(o);
    linked.add(o.id);
    changed=true;
    const msgs=host.messages||[];
    const n=o.sequentialNumber;
    const noted=msgs.some(m=>{
      const t=String(m.text||'');
      return (n!=null && (t.includes(`порядковый номер - ${n}`) || t.includes(`Заказ №${n}`) || t.includes(`№${n} `)))
        || t.includes('восстановлен в смене');
    });
    if(!noted){
      const route=(typeof routeText==='function')?routeText(o):((o.loading||'')+' → '+(o.unloading||''));
      const status=o.closedAt
        ? `закрыт ${typeof dateTime==='function'?dateTime(o.closedAt):o.closedAt}`
        : `в смене с ${typeof dateTime==='function'?dateTime(o.createdAt):o.createdAt}`;
      host.messages=msgs.concat([{
        author:'bot',
        text:`Заказ №${n||'—'}: ${status} (восстановлен в смене после синка).\nМаршрут: ${route||'—'}`
      }]);
    }
  });
  if(relinkShiftOrderRefs()) changed=true;
  return changed;
}
/** shift.orders → те же объекты, что в state.orders (отмена/синк не оставляют устаревшую копию в смене). */
function relinkShiftOrderRefs(){
  let changed=false;
  const byId=new Map((state.orders||[]).map(o=>[o.id,o]));
  const dead=deletedOrderIdSet();
  (state.shifts||[]).forEach(s=>{
    if(!Array.isArray(s.orders)||!s.orders.length) return;
    const next=s.orders.map(o=>{
      if(!o||!o.id||dead.has(o.id)) return null;
      return byId.get(o.id)||o;
    }).filter(Boolean);
    if(next.length!==s.orders.length || next.some((o,i)=>o!==s.orders[i])){
      s.orders=next;
      changed=true;
    }
  });
  if(state.shift&&Array.isArray(state.shift.orders)&&state.shift.orders.length){
    const next=state.shift.orders.map(o=>{
      if(!o||!o.id||dead.has(o.id)) return null;
      return byId.get(o.id)||o;
    }).filter(Boolean);
    if(next.length!==state.shift.orders.length || next.some((o,i)=>o!==state.shift.orders[i])){
      state.shift.orders=next;
      changed=true;
    }
  }
  return changed;
}
