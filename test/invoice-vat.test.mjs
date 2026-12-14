import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// Ф1 28.10: в счёте должна быть строка НДС — «в т.ч. НДС 22%» или «НДС не облагается» (762‑П)
assert.equal(sb.invoiceVatText({ vatPayer: 'none' }, 12000), 'НДС не облагается');
assert.equal(sb.invoiceVatText({ vatPayer: 'vat' }, 12200), 'в т.ч. НДС 22% — 2200,00 ₽');
assert.equal(sb.invoiceSbpPurpose({ sequentialNumber: 5 }, null, { vatPayer: 'none' }, 100), 'Оплата перевозки №5, НДС не облагается');
assert.equal(sb.invoiceSbpPurpose({ sequentialNumber: 5 }, null), 'Оплата перевозки №5', 'без перевозчика — как раньше');
vm.runInContext(`state.companies=[{id:'c1',name:'Перевозчик',inn:'7800000000',vatPayer:'vat'},{id:'c2',name:'Заказчик',inn:'9900000000'}];
state.orders=[{id:'o1',sequentialNumber:7,ownCompanyId:'c1',customerId:'c2',priceForClient:12200}];`, sb);
sb.drawInvoiceQrCanvas = () => null;
const html = sb.customerInvoiceHtml({ id: 'i1', orderId: 'o1', number: '7', amount: 12200, createdAt: new Date().toISOString() });
assert.match(html, /В том числе НДС \(22%\):/); assert.match(html, /2\u00a0200,00/);
console.log('invoice-vat.test.mjs passed');
process.exit(0);
