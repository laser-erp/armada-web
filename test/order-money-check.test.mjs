import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../core/order/order-money-check.js', import.meta.url),'utf8');
// Реальная функция «последняя цена по машине» из /v (цена в самом заказе пустая → берём с прошлой заправки)
const fuelCode=fs.readFileSync(new URL('../cabinets/driver-employee/blocks/driver-cabinet-part12-eto-fuel.js', import.meta.url),'utf8');
const order={id:'o32',sequentialNumber:32,date:'24.12.2026',customer:"ООО 'Артдекор'",vehiclePlate:'М277НО 198',driverName:'Наволоцкий Е.Н.',
  priceForClient:15000,paymentForm:'cash',startOdometer:286014,departOdometer:286014,endOdometer:286136,loadedKm:122,
  createdAt:'2026-12-24T11:34:00+03:00',acceptedAt:'2026-12-24T11:39:00+03:00',departAt:'2026-12-24T11:46:00+03:00',
  arrivedAt:'2026-12-24T12:03:00+03:00',loadedAt:'2026-12-24T12:51:00+03:00',loadedDepartAt:'2026-12-24T12:51:00+03:00',
  endAt:'2026-12-24T14:30:00+03:00',closedAt:'2026-12-24T17:48:00+03:00'};
const prevOrder={id:'o31',vehiclePlate:'М277НО 198',fuelPricePerLiter:62,closedAt:'2026-12-23T18:00:00+03:00'};
const ctx={state:{orders:[order,prevOrder],shifts:[{id:'s1',odometer:286007,parkingOdometer:286147,orders:[{id:'o32'}]}]},
  allOrders:()=>ctx.state.orders,
  metrics:()=>({cons:18,fuelLitersCalc:21.96,fuelCostCalc:null,cushion:750,driverPay:4500,netProfit:9750,fixedCosts:0,totalCost:5250,breakEvenRate:0,recommendedRate:null,markupPercent:80})};
vm.createContext(ctx); vm.runInContext(fuelCode, ctx); vm.runInContext(code, ctx);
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
// Цены литра в заказе нет → последняя заправка этой машины (62 ₽/л)
assert.equal(fuel.v.replace(/\s/g,''),'1562,4₽'); // 25,2 × 62
// Прибыль пересчитана с ГСМ: 15000 − 1562,4 − 750 − 4500 = 8187,6 (metrics без цены давал 9750)
assert.equal(res.money.find(r=>r.k==='Чистая прибыль').v.replace(/\s/g,''),'8187,6₽');
assert.equal(res.money.find(r=>r.k==='Чистая прибыль').tot,true);
// НДС и налоги — по компании-исполнителю (налог отдельно по каждой компании)
const mrow=(r,k)=>r.money.find(x=>x.k===k);
const mval=(r,k)=>{ const x=mrow(r,k); assert.ok(x, 'нет строки: '+k); return x.v.replace(/\s/g,''); };
ctx.state.companies=[
  {id:'co1',vatPayer:'vat',taxSystem:'osno',taxRate:25},
  {id:'co2',vatPayer:'none',taxSystem:'usn_income',taxRate:6},
  {id:'co3',vatPayer:'vat',taxSystem:'npd',taxRate:6},
  {id:'co4',vatPayer:'none',taxSystem:'',taxRate:null}
];
// 1) С НДС + ОСНО 25% (прибыль): 15 000 → НДС 2 704,92, без НДС 12 295,08
const rVat=ctx.orderMoneyCheck({...order,paymentForm:'withVat',ownCompanyId:'co1'});
assert.equal(mval(rVat,'в т.ч. НДС 22%'),'2704,92₽');
assert.equal(mval(rVat,'Ставка без НДС'),'12295,08₽');
assert.equal(mval(rVat,'Налог (ОСНО, 25%)'),'1370,67₽'); // (12 295,08 − 1 562,4 − 750 − 4 500) × 25%
assert.equal(mval(rVat,'Чистая прибыль'),'4112,01₽');
// 2) УСН доходы 6%, наличные: НДС не выделяется, база — ставка 15 000
const rUsn=ctx.orderMoneyCheck({...order,ownCompanyId:'co2'});
assert.equal(mrow(rUsn,'в т.ч. НДС 22%'),undefined);
assert.equal(mrow(rUsn,'Ставка без НДС'),undefined);
assert.equal(mval(rUsn,'Налог (УСН доходы, 6%)'),'900₽');
assert.equal(mval(rUsn,'Чистая прибыль'),'7287,6₽'); // 15 000 − 1 562,4 − 750 − 4 500 − 900
// 3) Партнёрский заказ: компания — carrierCompanyId (НПД 6%), НДС только для формы «с НДС»
const rPartner=ctx.orderMoneyCheck({...order,paymentForm:'withVat',executorType:'partner',ownCompanyId:'co1',carrierCompanyId:'co3'});
assert.equal(mval(rPartner,'Налог (НПД, 6%)'),'737,7₽');
assert.equal(mval(rPartner,'Чистая прибыль'),'4744,98₽');
// 4) Система не задана: налог не считан, прибыль как раньше, но с пометкой
const rNone=ctx.orderMoneyCheck({...order,ownCompanyId:'co4'});
const rowNone=rNone.money.find(x=>x.k.startsWith('Налог'));
assert.match(rowNone.k,/не задана система/);
assert.equal(rowNone.v,'—');
assert.equal(mval(rNone,'Чистая прибыль'),'8187,6₽');
// 5) Система и ставка заданы, но нет данных для базы (ЗП/подушка) — налог не считан, пометка другая
const keepMetrics=ctx.metrics;
ctx.metrics=()=>({cons:18,fuelLitersCalc:21.96,fuelCostCalc:null,cushion:null,driverPay:null,netProfit:8187.6,fixedCosts:0,totalCost:5250,breakEvenRate:0,recommendedRate:null,markupPercent:80});
const rNoBase=ctx.orderMoneyCheck({...order,ownCompanyId:'co1'});
ctx.metrics=keepMetrics;
const rowNoBase=rNoBase.money.find(x=>x.k.startsWith('Налог'));
assert.match(rowNoBase.k,/не рассчитан/);
assert.equal(mval(rNoBase,'Чистая прибыль'),'8187,6₽');
console.log('✅ order-money-check: пробеги/одометры/итог, ГСМ по последней заправке, прибыль с ГСМ, НДС и налог по компании');
