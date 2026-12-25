// Скидка заказчику: рубли/% → «К оплате»; счёт/акт/«Итоги» считают одинаково; форма оплаты ↔ НДС.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP=path.join(path.dirname(new URL(import.meta.url).pathname),'..');
function load(files, extra={}){
  const sb={console,state:{orders:[],companies:[],shifts:[]},fmt:v=>Number(v).toLocaleString('ru-RU'),
    financeForOrder:()=>({}),findTariffRuleForOrder:()=>({missingRate:true}),...extra};
  vm.createContext(sb);
  files.forEach(f=>vm.runInContext(readFileSync(path.join(WP,f),'utf8'),sb,{filename:f}));
  return sb;
}
const norm=v=>String(v).replace(/\s/g,'');
const sandbox=load([
  'core/order/order-final-price.js',
  'core/customer-invoice/customer-inv-normalize-company-bank.js',
  'core/order-documents/odoc-doc-status-label.js',
  'core/order/order-money-check.js',
  'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-pricing.js',
  'core/app/app-normalize-all-phones.js',
]);
function order(extra={}){ return {id:'o1',priceForClient:15000,discountForClient:1500,...extra}; }
test('старые заказы: скидка в рублях; % считается от цены заказчику', () => {
  const old=order();
  assert.equal(sandbox.orderClientDiscountKind(old),'rub');
  assert.equal(sandbox.orderClientDiscountAmount(old),1500);
  assert.equal(sandbox.orderClientPayable(old),13500);
  const pct=order({discountForClient:null,discountKind:'pct',discountPercent:10});
  assert.equal(sandbox.orderClientDiscountKind(pct),'pct');
  assert.equal(sandbox.orderClientDiscountAmount(pct),1500);
  assert.equal(sandbox.orderClientPayable(pct),13500);
  assert.equal(sandbox.orderClientPayable(order({discountPercent:10,discountKind:'pct',priceForClient:0})),0);
  assert.equal(sandbox.orderClientDiscountAmount(order({discountKind:'pct',discountPercent:150})),15000);
});
test('скидка уменьшает сумму счёта и документа заказчику', () => {
  const o=order({discountKind:'pct',discountPercent:10});
  assert.equal(sandbox.invoiceAmountForOrder(o),13500);
  assert.equal(sandbox.orderDocCustomerAmount(o),13500);
  assert.equal(norm(sandbox.adminOrderDiscountSummaryText(o)),norm('Скидка 10% = 1 500 ₽ · К оплате: 13 500 ₽'));
});
test('форма оплаты влияет на НДС в счёте/акте (наличные/без НДС — без налога)', () => {
  const coVat={vatPayer:'vat'}, coNone={vatPayer:'none'};
  assert.equal(sandbox.orderVatPayerForDocs({paymentForm:'withVat'},coVat),'vat');
  assert.equal(sandbox.orderVatPayerForDocs({paymentForm:'withVat'},coNone),'none');
  assert.equal(sandbox.orderVatPayerForDocs({paymentForm:'cash'},coVat),'none');
  assert.equal(sandbox.orderVatPayerForDocs({paymentForm:'withoutVat'},coVat),'none');
  assert.equal(sandbox.orderVatPayerForDocs({},coVat),'vat');
});
test('«Итоги»: скидка отдельной строкой, прибыль от «К оплате»', () => {
  sandbox.metrics=()=>({cons:18,fuelLitersCalc:0,fuelCostCalc:0,cushion:750,driverPay:4500,netProfit:9750,
    fixedCosts:0,totalCost:5250,breakEvenRate:0,recommendedRate:null,markupPercent:80});
  const o=order({discountKind:'pct',discountPercent:10,cashForm:'x',paymentForm:'cash'});
  const withDisc=sandbox.orderMoneyCheck(o);
  const row=(k)=>withDisc.money.find(r=>norm(r.k)===norm(k));
  assert.equal(norm(row('Скидка 10%').v),norm('− 1 500 ₽'));
  assert.equal(norm(row('К оплате').v),norm('13 500 ₽'));
  const noDisc=sandbox.orderMoneyCheck(order({discountForClient:null}));
  const profit=r=>Number(String(r.v).replace(/[^\d,.-]/g,'').replace(',','.'));
  assert.equal(profit(row('Чистая прибыль')),profit(noDisc.money.find(r=>r.k==='Чистая прибыль'))-1500);
});
test('тарифный расчёт: без правила/режима/ставок — не готов; ставка появляется — готов', () => {
  const none={};
  assert.equal(sandbox.adminOrderTariffCalcReady(none),false);
  assert.equal(sandbox.adminOrderTariffCalcReady({ratePerHourWork:2000}),true);
  assert.equal(sandbox.adminOrderTariffCalcReady({orderPricingMode:'shift'}),true);
});

test('новая заявка: форма оплаты по умолчанию у заказчика важнее фирмы/перевозчика', () => {
  sandbox.findCompanyByName=(name)=>name==='ООО «АртДекор»'?({'clientPaymentForm':'withoutVat'}):null;
  sandbox.findCompanyByInn=()=>null;
  assert.equal(sandbox.customerDefaultPaymentForm('ООО «АртДекор»',''),'withoutVat');
  assert.equal(sandbox.orderDefaultPaymentForm({'clientPaymentForm':'withoutVat'},{vatPayer:'vat'}),'withoutVat');
  assert.equal(sandbox.orderDefaultPaymentForm({clientPaymentForm:''},{vatPayer:'vat'}),'withVat');
  assert.equal(sandbox.orderDefaultPaymentForm(null,{vatPayer:'none'}),'withoutVat');
});
