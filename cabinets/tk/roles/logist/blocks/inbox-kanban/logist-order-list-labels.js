/* Список заявок: статус, номер, подписи — перенесено из admin.js без изменений, фаза 7.4. */
function orderStatusClass(o){
  if(looksClosedOrder(o)) return 'closed';
  if(typeof isLogistInboxOrder==='function' && isLogistInboxOrder(o)) return 'inbox';
  if(o.onExchange && o.startOdometer==null) return 'exchange';
  if(o.startOdometer!=null||o.arrivedAt) return 'progress';
  if(o.departOdometer!=null) return 'progress';
  return '';
}
function adminOrderNumberTitle(o){
  if(!o) return 'Новая заявка';
  const n=o.sequentialNumber;
  if(n!=null&&n!=='') return `№${n}`;
  if(o.cancelledAt) return 'Отменена';
  const closed=typeof looksClosedOrder==='function'?looksClosedOrder(o):!!(o.closedAt||o.finishedAt);
  if(closed) return 'Закрыта';
  return o.id?'Черновик':'Новая заявка';
}
function adminOrderSeqNo(o){
  const t=adminOrderNumberTitle(o);
  return t.startsWith('№')?t.slice(1):t;
}
function adminOrderHasSeq(o){
  const n=o&&o.sequentialNumber;
  return n!=null&&n!=='';
}
/** Номер в компактном списке парка: без дубля «Черновик» (статус — в чипе). */
function adminParkListNumLabel(o){
  if(!o) return '—';
  if(adminOrderHasSeq(o)) return `№ ${o.sequentialNumber}`;
  const closed=typeof looksClosedOrder==='function'?looksClosedOrder(o):!!(o.closedAt||o.finishedAt||o.cancelledAt);
  return closed?'б/н':(o.id?'Новая':'—');
}
function adminDayKeyLabel(dayKey, iso){
  if(dayKey==='без-даты') return 'Без даты';
  const d=typeof dayOnly==='function'?dayOnly(iso):'';
  return d||dayKey||'';
}
function adminOrderOwnCompanySelectedId(o, list){
  const rows=Array.isArray(list)?list:[];
  if(o&&o.ownCompanyId&&rows.some(c=>c.id===o.ownCompanyId)) return o.ownCompanyId;
  const my=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  if(my&&rows.some(c=>c.id===my.id)) return my.id;
  return rows[0]?rows[0].id:'';
}
function adminParkListUsesCompact(){
  if(!armadaDocHtmlAttr('data-armada-theme')) return false;
  if(armadaDocHtmlHasClass('adm-park-list-shot-legacy')) return false;
  return true;
}
function adminParkListCompactActive(){
  const f=state.adminFilter||'all';
  return adminParkListUsesCompact() && adminOrdersView()==='list' && f!=='eto' && f!=='exchange';
}
