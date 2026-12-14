import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src=readFileSync(new URL('../cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js',import.meta.url),'utf8');
const fn=src.slice(src.indexOf('function carrierOrderVehicles('),src.indexOf('function fillCarrierDriverVehicle('));
const company={id:'carrier-1',vehicles:[{id:'card-1',plate:'Карточка'},{id:'same',plate:'Старая копия'}]};
const state={vehicles:[
  {id:'fleet-1',companyId:'carrier-1',plate:'Парк'},
  {id:'same',companyId:'carrier-1',plate:'Парк, новая копия'},
  {id:'other',companyId:'carrier-2',plate:'Чужая машина'},
]};
const ctx={fleetVehiclesForCompany:(id)=>state.vehicles.filter(v=>v.companyId===id)};
vm.createContext(ctx);vm.runInContext(fn,ctx);
assert.deepEqual(JSON.parse(JSON.stringify(ctx.carrierOrderVehicles(company).map(v=>[v.id,v.plate]))),[
  ['fleet-1','Парк'],['same','Парк, новая копия'],['card-1','Карточка'],
]);
assert.deepEqual(Array.from(ctx.carrierOrderVehicles({id:'carrier-2'}),v=>v.id),['other']);
assert.equal(ctx.carrierOrderVehicles(null).length,0);
console.log('carrier-order-vehicles.test.mjs: passed');
