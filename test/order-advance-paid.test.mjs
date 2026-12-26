// Карточка заказа: «Оплачено авансом» и «К оплате» с учётом зачёта аванса.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP=path.join(path.dirname(new URL(import.meta.url).pathname),'..');
const norm=v=>String(v).replace(/\s/g,'');
const KOP=rub=>Math.round(rub*100);
const pricing=readFileSync(path.join(WP,'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-detail-pricing.js'),'utf8');

function loadPricing(advanceKop){
  const sb={console,fmt:v=>Number(v).toLocaleString('ru-RU'),
    orderClientDiscountAmount:()=>0,orderClientDiscountKind:()=>'rub',
    orderAdvancePaidKop:()=>advanceKop};
  vm.createContext(sb); vm.runInContext(pricing,sb,{filename:'pricing'});
  return sb;
}

test('К оплате уменьшается на сумму, зачтённую с аванса', () => {
  const o30=loadPricing(KOP(10000));
  assert.equal(norm(o30.adminOrderDiscountSummaryText({priceForClient:10000})),norm('Оплачено авансом: 10 000 ₽ · К оплате: 0 ₽'));
  const o32=loadPricing(KOP(5000));
  assert.equal(norm(o32.adminOrderDiscountSummaryText({priceForClient:15000})),norm('Оплачено авансом: 5 000 ₽ · К оплате: 10 000 ₽'));
  const none=loadPricing(0);
  assert.equal(norm(none.adminOrderDiscountSummaryText({priceForClient:15000})),norm('К оплате: 15 000 ₽'));
});

test('скидка и аванс складываются в «К оплате», цена заказчику не меняется', () => {
  const sb={console,fmt:v=>Number(v).toLocaleString('ru-RU'),
    orderClientDiscountAmount:()=>1500,orderClientDiscountKind:()=>'rub',
    orderAdvancePaidKop:()=>KOP(5000)};
  vm.createContext(sb); vm.runInContext(pricing,sb,{filename:'pricing'});
  assert.equal(norm(sb.adminOrderDiscountSummaryText({priceForClient:15000})),norm('Скидка 1 500 ₽ · Оплачено авансом: 5 000 ₽ · К оплате: 8 500 ₽'));
});

test('orderAdvancePaidKop: суммы активных зачётов заказа, отменённые и чужие не считаются', async () => {
  const src=readFileSync(path.join(WP,'core/order/order-advance-paid.js'),'utf8');
  const sb={console,
    armadaApiJsonHeaders:()=>({}),
    fetchArmadaApi:async(url)=>{
      const m=String(url).match(/spaceId=([^&]+)/);
      const sid=m?decodeURIComponent(m[1]):'';
      const all=[
        {spaceId:'sp1',allocations:[
          {orderId:'o30',amountKop:KOP(10000)},
          {orderId:'o30',amountKop:KOP(2000),cancelledAt:'2026-12-22'},
          {orderId:'o31',amountKop:KOP(15000)},
          {orderId:'o32',amountKop:KOP(5000),auto:true},
        ]},
        {spaceId:'sp2',allocations:[{orderId:'o30',amountKop:KOP(7000)}]},
      ];
      return {ok:true,json:async()=>({advances:all.filter(a=>a.spaceId===sid)})};
    }};
  vm.createContext(sb); vm.runInContext(src,sb,{filename:'order-advance-paid'});
  await sb.orderAdvancePrefetch('sp1');
  assert.equal(sb.orderAdvancePaidKop({spaceId:'sp1',id:'o30'}),KOP(10000));
  assert.equal(sb.orderAdvancePaidKop({spaceId:'sp1',id:'o31'}),KOP(15000));
  assert.equal(sb.orderAdvancePaidKop({spaceId:'sp1',id:'o32'}),KOP(5000));
  assert.equal(sb.orderAdvancePaidKop({spaceId:'sp1',id:'o99'}),0);
  await sb.orderAdvancePrefetch('sp2');
  assert.equal(sb.orderAdvancePaidKop({spaceId:'sp2',id:'o30'}),KOP(7000));
});
