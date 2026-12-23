import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx={}; vm.createContext(ctx);
for(const f of ['route-points-state.js','route-points-driver-v.js']) vm.runInContext(fs.readFileSync(new URL('../core/order/'+f, import.meta.url),'utf8'), ctx);
const {routeDriverCloseAdvance, rpdCurrent, rpdKnd}=ctx;
const o={routePoints:[{id:'a',kind:'loading',address:'A'},{id:'b',kind:'unloading',address:'B'},{id:'c',kind:'loading',address:'C'},{id:'d',kind:'unloading',address:'D'}],
  departAt:'1',arrivedAt:'2',startOdometer:1,loadedAt:'3',loadedDepartAt:'4',closedAt:null};
const nxt=routeDriverCloseAdvance(o); // первая выгрузка
assert.equal(nxt&&nxt.id,'c'); assert.ok(o.routePoints[0].doneAt&&o.routePoints[1].doneAt);
assert.equal(o.closedAt,null); assert.equal(o.loadedAt,null);
o.loadedAt='5'; o.closedAt=null;
const last=routeDriverCloseAdvance(o);
assert.equal(last,null); assert.ok(o.routePoints[2].doneAt&&o.routePoints[3].doneAt);
console.log('✅ route-points-driver-v: /v закрывает только последнюю точку');
