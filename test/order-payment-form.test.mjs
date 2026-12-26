/** Форма оплаты заказа: существующее значение не сбрасывается в cash; пусто — clientPaymentForm заказчика. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP=path.join(path.dirname(new URL(import.meta.url).pathname),'..');
const companies=[
  {id:'art',name:"ООО 'Артдекор'",inn:'7814717600',clientPaymentForm:''},
  {id:'nov',name:'ООО «Нова»',inn:'7800000001',clientPaymentForm:'withoutVat'},
];
const sb={console,state:{orders:[],companies,drivers:[]},formatPhone:v=>String(v||''),
  findCompanyById:id=>companies.find(c=>c.id===id)||null,
  findCompanyByName:name=>companies.find(c=>c.name===name)||null,
  findCompanyByInn:inn=>companies.find(c=>c.inn===inn)||null,
  esc:v=>String(v==null?'':v),financeForOrder:()=>({}),findTariffRuleForOrder:()=>null,
  financeForOrderType:()=>({minWorkHours:1,podachaHours:1,cityKmThreshold:1,defaultRatePerKmCash:0,ratePerKmOutsideKad:0})};
vm.createContext(sb);
vm.runInContext(readFileSync(path.join(WP,'core/app/app-normalize-all-phones.js'),'utf8'),sb,{filename:'app-normalize-all-phones.js'});
vm.runInContext(readFileSync(path.join(WP,'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-form-c.js'),'utf8'),sb,{filename:'lod-form-c.js'});
const base={id:'bot-z-20261224-113446-638',customerId:'art',customer:"ООО 'Артдекор'",customerInn:'7814717600'};
const el=(value,touched=false)=>({value,dataset:touched?{touched:'1'}:{}});

test('заказ 32: существующий withoutVat не сбрасывается, если селект остался cash и его не трогали', () => {
  const order={...base,paymentForm:'withoutVat'};
  assert.equal(sb.orderPaymentFormSelected(order),'withoutVat');
  assert.equal(sb.orderPaymentFormForSave(order,el('cash')),'withoutVat');
});
test('явный выбор пользователя сохраняется', () => {
  assert.equal(sb.orderPaymentFormForSave({...base,paymentForm:'withoutVat'},el('cash',true)),'cash');
  assert.equal(sb.orderPaymentFormForSave({...base,paymentForm:'withoutVat'},el('withVat',true)),'withVat');
});
test('пустой paymentForm берёт clientPaymentForm заказчика', () => {
  const ar={...base,paymentForm:''};
  assert.equal(sb.orderPaymentFormForSave(ar,el('cash')),'cash');
  const nov={...base,customerId:'nov',paymentForm:''};
  assert.equal(sb.orderPaymentFormSelected(nov),'withoutVat');
  assert.equal(sb.orderPaymentFormForSave(nov,el('cash')),'withoutVat');
});
test('новый заказ без формы у заказчика — cash как раньше', () => {
  const o={...base,customerId:'art',paymentForm:''};
  assert.equal(sb.orderPaymentFormSelected(o),'cash');
  assert.equal(sb.orderPaymentFormForSave(o,el('cash')),'cash');
});
test('существующее неизвестное значение не меняется, пока селект не тронут', () => {
  const o={...base,paymentForm:'withvat'};
  assert.equal(sb.orderPaymentFormSelected(o),'withvat');
  assert.equal(sb.orderPaymentFormForSave(o,el('cash')),'withvat');
});

test('форма заказа 32: без ratePerKmCash-ловушки выбран withoutVat', () => {
  const ctx={portalOpen:false,tariffWrapOpen:'',m:'',tariffWrapClose:'',detailAsideHtml:''};
  const html=sb.logistOrderDetailFormHtmlC({...base,paymentForm:'withoutVat',ratePerKmCash:123},'d',ctx);
  assert.match(html,/<option value="withoutVat" selected>/);
  assert.doesNotMatch(html,/<option value="cash" selected>/);
});
test('форма: пустой paymentForm и clientPaymentForm withoutVat — выбран withoutVat; без него — cash как раньше', () => {
  const ctx={portalOpen:false,tariffWrapOpen:'',m:'',tariffWrapClose:'',detailAsideHtml:''};
  const htmlNov=sb.logistOrderDetailFormHtmlC({...base,customerId:'nov',paymentForm:''},'d',ctx);
  assert.match(htmlNov,/<option value="withoutVat" selected>/);
  const htmlArt=sb.logistOrderDetailFormHtmlC({...base,paymentForm:''},'d',ctx);
  assert.match(htmlArt,/<option value="cash" selected>/);
});
test('сохранение заказа вызывает helper, а изменение селекта помечает touched', () => {
  const save=readFileSync(path.join(WP,'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-save.js'),'utf8');
  assert.ok(save.includes("orderPaymentFormForSave(order,$('d-form'))"), 'save должен использовать helper');
  const wire=readFileSync(path.join(WP,'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-wire-2.js'),'utf8');
  assert.ok(wire.includes("formEl.dataset.touched='1'"), 'change селекта должен ставить touched');
});
test('wirePerKmInputs не подменяет форму оплаты на cash (причина сброса у 32)', () => {
  const els={};
  for(const id of ['d-form','d-perkm','d-perhour','d-estimate-km','d-estimate-hours','d-work-hours','d-empty-after','d-overnight-rate','d-overnight-nights','d-cash','d-novat','d-vat']) els[id]={value:'',oninput:null};
  els['d-form'].value='withoutVat';
  const s={console,document:{addEventListener(){},querySelector(){return null;}},window:{},globalThis:{},$:id=>els[id]||null,
    draftTariffFromDom:()=>({}),adminOrderTariffCalcReady:()=>true,calculateClientTariff:()=>({totalCash:10000}),financeForOrder:()=>({}),updatePerKmPreview:()=>{},
    fillRatesFrom:(f,t)=>({cash:t,withoutVat:t,withVat:Math.round(t*1.22)}),billableKm:()=>0,round2:v=>v};
  vm.createContext(s);
  vm.runInContext(readFileSync(path.join(WP,'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js'),'utf8'),s,{filename:'logist-order-form-helpers.js'});
  s.wirePerKmInputs({});
  assert.equal(els['d-form'].value,'withoutVat','после wire форма не должна становиться cash');
  els['d-perkm'].oninput&&els['d-perkm'].oninput();
  assert.equal(els['d-form'].value,'withoutVat','правка ₽/км не должна подменять форму оплаты');
});
