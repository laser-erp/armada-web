/* Хранилище (store.js): showAfterSplash, finishSplashOnce, isCancelledOrder … — перенесено из store.js без изменений, фаза 7.4. Грузится ДО store.js. */
function showAfterSplash(idOrFn){
  const wait=Math.max(0, MIN_SPLASH_MS-(Date.now()-SPLASH_STARTED_MS));
  const run=()=>{
    if(typeof idOrFn==='function') idOrFn();
    else show(idOrFn);
  };
  if(wait<=0){ run(); return; }
  setTimeout(run, wait);
}
/** Один переход splash → экран (boot-loader + app.js не дублируют). */
function finishSplashOnce(idOrFn){
  if(window.__armadaSplashDone){
    if(typeof idOrFn==='function') idOrFn();
    else if(idOrFn) show(idOrFn);
    return;
  }
  window.__armadaSplashDone=true;
  const run=()=>{
    if(typeof idOrFn==='function') idOrFn();
    else if(idOrFn) show(idOrFn);
  };
  if(document.querySelector('#splash.show')) showAfterSplash(run);
  else run();
}
function isCancelledOrder(o){
  return !!(o && (o.cancelledAt || (o.closedAt && o.cancelReason)));
}
function deletedOrderIdSet(){
  const s=new Set(state.deletedOrderIds||[]);
  RETIRED_ORDER_IDS.forEach(id=>s.add(id));
  return s;
}
function rememberDeletedOrderId(id){
  if(!id) return;
  const list=state.deletedOrderIds||(state.deletedOrderIds=[]);
  if(!list.includes(id)) list.push(id);
}
function unionDeletedOrderIds(extra){
  const list=state.deletedOrderIds||(state.deletedOrderIds=[]);
  RETIRED_ORDER_IDS.forEach(id=>{ if(!list.includes(id)) list.push(id); });
  (extra||[]).forEach(id=>{ if(id && !list.includes(id)) list.push(id); });
  return list;
}
/** Убрать из списка только tombstone (deletedOrderIds + RETIRED), не отменённые по cancelledAt. */
function stripTombstonedOrders(orders){
  const dead=deletedOrderIdSet();
  return (orders||[]).filter(o=>o && !dead.has(o.id));
}
function stripCancelledFromOrders(orders){
  return stripTombstonedOrders(orders);
}
/** Вычистить tombstone-дубли из orders и смен (отменённые по статусу остаются). */
function purgeDeadOrdersEverywhere(){
  unionDeletedOrderIds([]);
  const before=(state.orders||[]).length;
  state.orders=stripCancelledFromOrders(state.orders);
  (state.shifts||[]).forEach(s=>{
    if(Array.isArray(s.orders)) s.orders=stripCancelledFromOrders(s.orders);
  });
  return before!==(state.orders||[]).length;
}
/** Boot/heal: tombstone из списков (order-public / store без app.js). */
function purgeCancelledOrders(){
  return purgeDeadOrdersEverywhere();
}
function maxLiveOrderSequentialNumber(){
  let max=0;
  (state.orders||[]).forEach(o=>{
    if(!o||o.sequentialNumber==null) return;
    const n=Number(o.sequentialNumber);
    if(n>max) max=n;
  });
  return max;
}
/** Не перенумеровывает заказы: state.seq = max(счётчик, max № в списке). */
function repairDuplicateOrderSequentialNumbers(){
  const byNum=new Map();
  (state.orders||[]).forEach(o=>{
    if(!o||o.sequentialNumber==null) return;
    const n=Number(o.sequentialNumber);
    if(Number.isNaN(n)) return;
    if(!byNum.has(n)) byNum.set(n,[]);
    byNum.get(n).push(o);
  });
  let changed=false;
  byNum.forEach(list=>{
    if(list.length<2) return;
    list.sort((a,b)=>{
      if(a.cancelledAt&&!b.cancelledAt) return 1;
      if(b.cancelledAt&&!a.cancelledAt) return -1;
      const ea=Number(a.dataEpoch)||Date.parse(a.updatedAt||a.createdAt||0)||0;
      const eb=Number(b.dataEpoch)||Date.parse(b.updatedAt||b.createdAt||0)||0;
      return eb-ea;
    });
    for(let i=1;i<list.length;i++){
      const floor=maxLiveOrderSequentialNumber();
      const seq=Math.max(Number(state.seq)||0, floor)+1;
      state.seq=seq;
      list[i].sequentialNumber=seq;
      changed=true;
    }
  });
  return changed;
}
