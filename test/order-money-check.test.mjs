import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../core/order/order-money-check.js', import.meta.url),'utf8');
const order={id:'o32',sequentialNumber:32,date:'24.12.2026',customer:"ООО 'Артдекор'",vehiclePlate:'М277НО 198',driverName:'Наволоцкий Е.Н.',
  priceForClient:15000,paymentForm:'cash',startOdometer:286014,departOdometer:286014,endOdometer:286136,loadedKm:122,
  createdAt:'2026-12-24T11:34:00+03:00',acceptedAt:'2026-12-24T11:39:00+03:00',departAt:'2026-12-24T11:46:00+03:00',
  arrivedAt:'2026-12-24T12:03:00+03:00',loadedAt:'2026-12-24T12:51:00+03:00',loadedDepartAt:'2026-12-24T12:51:00+03:00',
  endAt:'2026-12-24T14:30:00+03:00',closedAt:'2026-12-24T17:48:00+03:00'};
const ctx={state:{shifts:[{id:'s1',odometer:286007,parkingOdometer:286147,orders:[{id:'o32'}]}]},
  metrics:()=>({cons:18,fuelLitersCalc:21.96,fuelCostCalc:null,cushion:750,driverPay:4500,netProfit:9750,fixedCosts:0,totalCost:5250,breakEvenRate:0,recommendedRate:null,markupPercent:80})};
vm.createContext(ctx); vm.runInContext(code, ctx);
const res=ctx.orderMoneyCheck(order);
assert.equal(res.km.pickup,7);    // 286014 − 286007 (ЕТО смены)
assert.equal(res.km.order,122);   // loadedKm
assert.equal(res.km.park,11);     // 286147 − 286136 (стоянка смены − выгрузка)
assert.equal(res.km.total,140);
assert.equal(res.km.ok,true);
assert.deepEqual(Array.from(res.km.chain),[286007,286014,286136,286147]);
assert.equal(res.money.find(r=>r.k==='₽ за км').v.replace(/\s/g,''),'107,14');
assert.equal(res.money.find(r=>r.k==='Чистая прибыль').tot,true);
const fuel=res.money.find(r=>r.k.startsWith('ГСМ'));
assert.ok(fuel.k.includes('25,2 л'), fuel.k); // 140 км × 18 л/100, не 122 км (metrics дал 21,96)
assert.equal(fuel.v,'—'); // цены литра в заказе нет
console.log('✅ order-money-check: пробеги/одометры/итог');
