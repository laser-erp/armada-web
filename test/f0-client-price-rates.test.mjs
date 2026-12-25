// «4. Ставки и ЗП»: при цене заказчику и форме оплаты — производные от них, без дефолтного тарифа.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP=path.join(path.dirname(new URL(import.meta.url).pathname),'..');
const sb={console,VAT_MARKUP:0.22,CASH_DISCOUNT:0.08,round2:v=>Math.round(v*100)/100,
  state:{finance:{}},
  looksClosedOrder:()=>false,orderHasExplicitShiftPricing:()=>false,orderPricingModeLocal:()=> 'shift',
  selectedRate:o=>o.paymentForm==='withVat'?o.rateWithVat:(o.paymentForm==='withoutVat'?o.rateWithoutVat:o.rateCash)};
vm.createContext(sb);
['core/app/app-fill-rates-from.js','core/app/app-calculate-client-tariff.js'].forEach(f=>{
  vm.runInContext(readFileSync(path.join(WP,f),'utf8'),sb,{filename:f});
});
function order(paymentForm){
  return {priceForClient:15000,paymentForm,rateCash:8010,rateWithoutVat:8706.52,rateWithVat:10621.96};
}
test('Без НДС: без НДС = цена, с НДС = ×1,22, нал — справочно', () => {
  const o=order('withoutVat');
  assert.equal(sb.applyClientTariff(o),true);
  assert.equal(o.rateWithoutVat,15000);
  assert.equal(o.rateWithVat,18300);
  assert.equal(o.rateCash,8010);
  assert.equal(o.freight,15000);
});
test('С НДС: с НДС = цена, без НДС = /1,22, нал — справочно', () => {
  const o=order('withVat');
  assert.equal(sb.applyClientTariff(o),true);
  assert.equal(o.rateWithVat,15000);
  assert.equal(o.rateWithoutVat,12295.08);
  assert.equal(o.rateCash,8010);
  assert.equal(o.freight,15000);
});
test('Наличные: нал = цена, остальные производные', () => {
  const o=order('cash');
  assert.equal(sb.applyClientTariff(o),true);
  assert.equal(o.rateCash,15000);
  assert.equal(o.rateWithoutVat,16304.35);
  assert.equal(o.rateWithVat,19891.3);
  assert.equal(o.freight,15000);
});
