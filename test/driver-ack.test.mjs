import fs from 'node:fs'; import vm from 'node:vm'; import test from 'node:test'; import assert from 'node:assert';
const src=fs.readFileSync(new URL('../core/app/app-order-has-phantom-close-markers.js', import.meta.url),'utf8');
const ctx={looksClosedOrder:o=>!!(o&&o.closedAt)}; vm.createContext(ctx); vm.runInContext(src,ctx);
test('водитель подтверждает заказ; смена маршрута сбрасывает подтверждение',()=>{
  const o={id:'o1',driverId:'d1',driverName:'Иван',loadingAddress:'A',vehicleAt:new Date(Date.now()+86400000).toISOString(),routePoints:[{kind:'loading',address:'A'},{kind:'unloading',address:'B'}]};
  assert.equal(ctx.orderDriverAckState(o),'pending');
  o.driverAckAt='2026-12-21T10:00:00Z'; o.driverAckSig=ctx.orderDriverAckKey(o);
  assert.equal(ctx.orderDriverAckState(o),'confirmed');
  o.routePoints[1].address='C';
  assert.equal(ctx.orderDriverAckState(o),'pending');
  const old={...o,vehicleAt:'2020-01-01T10:00:00+03:00'}; assert.equal(ctx.orderDriverAckState(old),'');
  const started={...o,startOdometer:100}; assert.equal(ctx.orderDriverAckState(started),'');
});
