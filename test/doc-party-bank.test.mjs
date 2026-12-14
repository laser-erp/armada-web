import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// Евгений 28.10: в акте реквизиты обеих сторон — ИНН, КПП, адрес, банк; чего нет в карточке — подсказка (не печатается)
vm.runInContext(`state.spaces=[{id:'sp1',ownCompanyId:'own1'}];
state.companies=[
 {id:'own1',spaceId:'sp1',name:'ООО «Армада»',inn:'7802655283',kpp:'781001001',address:'СПб',roles:['own'],bank:{bankAccount:'40702810000000000001',bankBik:'044525225',bankName:'ПАО Сбербанк',bankCorrAccount:'30101810400000000225'}},
 {id:'cu1',spaceId:'sp1',name:'ООО «QA Заказчик»',inn:'9963516830',roles:['customer']}];`, sb);
const own = sb.partyLinesHtml(sb.resolveParty('own1', '', 'sp1'));
assert.match(own, /р\/с 40702810000000000001/);
assert.match(own, /БИК 044525225/);
assert.doesNotMatch(own, /Нет в карточке/);
const cu = sb.partyLinesHtml(sb.resolveParty('cu1', '', 'sp1'));
assert.match(cu, /Нет в карточке фирмы: КПП, адрес, банк/);
assert.match(cu, /print-toolbar/, 'подсказка не печатается');
console.log('doc-party-bank.test.mjs passed');
process.exit(0);
