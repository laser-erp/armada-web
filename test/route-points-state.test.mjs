import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../core/order/route-points-state.js', import.meta.url),'utf8');
const ctx={}; vm.createContext(ctx); vm.runInContext(code, ctx);
const {routePointsMove,routePointMarkDone,routePointUnmarkDone,routePointIsDone,routePointCurrent,routePointAfter,routePointCancel,routePointsProgress,routePointPlanned}=ctx;
const pts=[{id:'a',kind:'loading',address:'A'},{id:'b',kind:'unloading',address:'B'},{id:'c',kind:'loading',address:'C'},{id:'d',kind:'unloading',address:'D'}];
// любая перестановка: загрузка C перед выгрузкой B
assert.equal(routePointsMove(pts,'c',-1),true);
assert.deepEqual(pts.map(p=>p.id),['a','c','b','d']);
assert.equal(routePointsMove(pts,'d',-1),true); // выгрузка D перед выгрузкой B
assert.deepEqual(pts.map(p=>p.id),['a','c','d','b']);
assert.equal(routePointCurrent(pts).id,'a');
routePointMarkDone(pts,'a','2026-12-23T10:00:00+03:00');
assert.equal(routePointsMove(pts,'a',1),false); // пройденную не переставляем
assert.equal(routePointAfter(pts,'a').id,'c');
routePointCancel(pts,'c');
assert.equal(routePointCurrent(pts).id,'d');
assert.equal(routePointPlanned(pts.find(p=>p.id==='c')),false);
const pr=routePointsProgress(pts);
assert.deepEqual([pr.total,pr.done,pr.cancelled,pr.left],[4,1,1,2]);
routePointUnmarkDone(pts,'a'); // откат отметки логистом
assert.equal(routePointCurrent(pts).id,'a');
assert.equal(routePointIsDone(pts.find(p=>p.id==='a')),false);
console.log('✅ route-points-state: перестановка любых точек, done/cancel, текущая/следующая');
