import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// Евгений 28.10: заказчик правит свои реквизиты; у логиста — отметка и журнал; документы не меняются задним числом
const c = sb.normalizeCompany({ id: 'cu1', name: 'ООО «QA»', inn: '9963516830', roles: ['customer'], postalAddress: 'а/я 1', docEmail: 'b@x.ru',
  requisitesChangedByCustomerAt: '2026-10-28T08:00:00Z', requisitesAudit: [{ at: '2026-10-28T08:00:00Z', by: 'customer', who: '+7912', changes: [{ field: 'kpp', from: '', to: '996301001' }] }],
  contacts: [{ id: 'k1', name: 'Иван', phones: ['+79123456789'], email: 'i@x.ru' }] });
assert.equal(c.postalAddress, 'а/я 1');
assert.equal(c.docEmail, 'b@x.ru');
assert.equal(c.requisitesAudit.length, 1, 'журнал не теряется');
assert.equal(c.contacts[0].email, 'i@x.ru', 'e‑mail контакта не теряется');
const html = sb.companyRequisitesChangeHtml(c);
assert.match(html, /Заказчик изменил реквизиты/);
assert.match(html, /КПП: «—» → «996301001»/);
assert.doesNotMatch(sb.companyRequisitesChangeHtml({ ...c, requisitesSeenAt: '2026-10-28T09:00:00Z' }), /Заказчик изменил/, 'просмотрено — без плашки');

// выставленный счёт хранит реквизиты на момент выставления
vm.runInContext(`state.spaces=[{id:'sp1',ownCompanyId:'own1'}];
state.companies=[{id:'own1',spaceId:'sp1',name:'ООО «Армада»',inn:'7802655283',kpp:'781001001',roles:['own']},{id:'cu1',spaceId:'sp1',name:'ООО «QA»',inn:'9963516830',kpp:'111111111',roles:['customer']}];
state.orders=[{id:'o1',sequentialNumber:5,spaceId:'sp1',ownCompanyId:'own1',customerId:'cu1',priceForClient:1000}];
drawInvoiceQrCanvas=()=>null;`, sb);
const inv = sb.createCustomerInvoiceForOrder(sb.state.orders[0], sb.state.companies[1], sb.state.companies[0]);
assert.equal(inv.parties.buyer.kpp, '111111111');
sb.state.companies[1].kpp = '222222222';
assert.match(sb.customerInvoiceHtml(inv), /КПП 111111111/, 'счёт — со старым КПП');
console.log('customer-requisites-ui.test.mjs passed');
process.exit(0);
