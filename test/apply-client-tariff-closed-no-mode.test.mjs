import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../core/app/app-calculate-client-tariff.js', import.meta.url),'utf8');
const ctx={ looksClosedOrder:()=>true, selectedRate:()=>0, orderHasExplicitShiftPricing:()=>false, orderPricingModeLocal:()=> 'shift' };
vm.createContext(ctx); vm.runInContext(code, ctx);
// БАГ 250: закрытый заказ без режима оплаты (orderPricingMode пуст) — ставку НЕ пересчитываем по дефолтам
const o={closedAt:'2026-12-24T17:48:00+03:00',rateCash:10000,rateWithoutVat:8196.72,rateWithVat:10000,paymentForm:'cash',discountAmount:800};
assert.equal(ctx.applyClientTariff(o),true);
assert.equal(o.rateCash,10000,'закрытый заказ без режима: rateCash не пересчитан (было бы 9200 по дефолтам)');
assert.equal(o.rateWithoutVat,8196.72,'ставка без НДС сохранена');
console.log('✅ apply-client-tariff: БАГ 250 — без режима у закрытого не пересчитываем');
