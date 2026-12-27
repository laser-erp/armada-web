import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../core/order/order-driver-docs-status.js', import.meta.url),'utf8');
function run(ctx){
  const c={...ctx}; vm.createContext(c); vm.runInContext(code, c); return c;
}
const driver={id:'d1',name:'Наволоцкий Е.Н.'};
// закрытый заказ: поле формы пустое (pick без rec) → ищем по заказу
let c=run({
  adminDetailDriverPickFromField:()=>({name:'',rec:null}),
  fleetDriversForCompany:()=>[driver],
  findDriverRecord:()=>null,
  driverDocsMissingItems:()=>[],
});
assert.equal(c.orderDriverDocsStatus({ownCompanyId:'co1',ownFleetDriverId:'d1',driverName:'Наволоцкий Е.Н.'}),'полные');
c=run({
  adminDetailDriverPickFromField:()=>({name:'',rec:null}),
  fleetDriversForCompany:()=>[driver],
  findDriverRecord:()=>null,
  driverDocsMissingItems:()=>['снимок паспорта (разворот)'],
});
assert.equal(c.orderDriverDocsStatus({ownCompanyId:'co1',ownFleetDriverId:'d1'}),'неполные');
c=run({
  adminDetailDriverPickFromField:()=>({name:'',rec:null}),
  fleetDriversForCompany:()=>[],
  findDriverRecord:()=>null,
  driverDocsMissingItems:()=>[],
});
// 27.12: водитель не назначен вовсе — «неполные» не показываем (пусто → «—» в карточке)
assert.equal(c.orderDriverDocsStatus({ownCompanyId:'co1'}),'');
console.log('✅ order-driver-docs-status: статус по заказу (не по DOM-полю)');
