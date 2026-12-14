import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// БАГИ №139: заказчик-контрагент в кабинете перевозчика не получает КПП/ОГРН/адрес кабинета
vm.runInContext(`state.spaces=[{id:'sp1',name:'ООО «Армада»',inn:'7802655283',kpp:'781001001',ogrn:'1187847037608',address:'СПб',ownCompanyId:'own1'}];
state.companies=[{id:'own1',spaceId:'sp1',name:'ООО «Армада»',inn:'7802655283',roles:['own']},{id:'cu1',spaceId:'sp1',name:'ООО «QA Заказчик»',inn:'9963516830',roles:['customer']}];`, sb);
const cu = sb.resolveParty('cu1', '', 'sp1');
assert.equal(cu.inn, '9963516830');
assert.equal(cu.kpp, '', 'КПП кабинета заказчику не подставляется');
assert.equal(cu.ogrn, '');
assert.equal(cu.address, '');
const own = sb.resolveParty('own1', '', 'sp1');
assert.equal(own.kpp, '781001001', 'своей фирме кабинета — реквизиты кабинета');
const none = sb.resolveParty(null, 'Без карточки', 'sp1');
assert.equal(none.kpp, '781001001', 'нет карточки — как раньше');
console.log('doc-party-requisites.test.mjs passed');
process.exit(0);
