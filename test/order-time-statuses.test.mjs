import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../core/order/order-time-statuses.js', import.meta.url),'utf8');
const ctx={}; vm.createContext(ctx); vm.runInContext(code, ctx);
const {orderTimeChronology,orderTimeTotals,otsDur}=ctx;
const order={
  createdAt:'2026-12-24T11:34:00+03:00', acceptedAt:'2026-12-24T11:39:00+03:00', departAt:'2026-12-24T11:46:00+03:00', arrivedAt:'2026-12-24T12:03:00+03:00',
  loadedAt:'2026-12-24T12:51:00+03:00', loadedDepartAt:'2026-12-24T12:51:00+03:00', endAt:'2026-12-24T14:30:00+03:00',
  closedAt:null,
  routePoints:[
    {kind:'loading',address:'A',doneAt:'2026-12-24T12:51:00+03:00',status:'done'},
    {kind:'unloading',address:'B',doneAt:'2026-12-24T14:40:00+03:00',status:'done'},
    {kind:'loading',address:'B',doneAt:'2026-12-24T15:17:00+03:00',status:'done'},
    {kind:'unloading',address:'A'}
  ]
};
const ch=orderTimeChronology(order);
const pt=ch.filter(r=>r.point);
assert.equal(pt.length,4);
assert.equal(pt[0].state,'done'); assert.equal(pt[2].state,'done');
assert.equal(pt[3].state,'next');            // первая непройденная — «следующий шаг»
assert.equal(pt[0].sub.includes('1 ч 49 мин')&&pt[0].sub.includes('точки 2'),true); // 12:51 → 14:40
assert.equal(pt[1].sub.includes('37 мин'),true); // 14:40 → 15:17
const tot=orderTimeTotals(order);
assert.equal(tot.find(t=>t.label.startsWith('Между точками')).minutes, 146); // 12:51 → 15:17
assert.equal(tot.find(t=>t.label==='До загрузки').minutes, 17);              // 11:46 → 12:03
assert.equal(tot.find(t=>t.label==='Принял → Выехал').minutes, 7);          // 11:39 → 11:46
assert.equal(ch.some(r=>r.key==='accepted'&&r.label==='Принял заказ'&&r.state==='done'),true);
assert.equal(tot.find(t=>t.label==='Всего').minutes, null);                 // закрыт ещё нет
assert.equal(otsDur(109),'1 ч 49 мин'); assert.equal(otsDur(37),'37 мин');
console.log('✅ order-time-statuses: хронология точек, интервалы, итоги');
