import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// Евгений 28.10: счёт и акт — как в 1С. Сумма прописью:
assert.equal(sb.form1cRubWords(12000), 'Двенадцать тысяч рублей 00 копеек');
assert.equal(sb.form1cRubWords(1), 'Один рубль 00 копеек');
assert.equal(sb.form1cRubWords(21522.5), 'Двадцать одна тысяча пятьсот двадцать два рубля 50 копеек');
assert.equal(sb.form1cRubWords(2000000), 'Два миллиона рублей 00 копеек');
assert.equal(sb.form1cMoney(12000), '12 000,00');
vm.runInContext(`state.spaces=[{id:'sp1',ownCompanyId:'own1'}];
state.companies=[
 {id:'own1',spaceId:'sp1',name:'ООО «Армада»',inn:'7802655283',kpp:'781001001',address:'СПб, ул. Цветочная, 6',roles:['own'],vatPayer:'none',bank:{bankAccount:'40702810000000000001',bankBik:'044525225',bankName:'ПАО Сбербанк',bankCorrAccount:'30101810400000000225'}},
 {id:'cu1',spaceId:'sp1',name:'ООО «QA Заказчик»',inn:'9963516830',kpp:'996301001',address:'Москва',roles:['customer']}];
state.orders=[{id:'o1',sequentialNumber:777,spaceId:'sp1',ownCompanyId:'own1',customerId:'cu1',priceForClient:12000,closedAt:'2026-10-28T03:58:00Z',driverName:'Иванов',vehiclePlate:'А001АА77'}];
drawInvoiceQrCanvas=()=>null;`, sb);
const inv = sb.customerInvoiceHtml({ id: 'i1', orderId: 'o1', number: '777', amount: 12000, createdAt: '2026-10-28T02:15:00Z' });
for (const re of [/Счёт на оплату № 777 от 28\.10\.2026/, /Банк получателя/, /БИК/, /044525225/, /Поставщик/, /ИНН 7802655283, КПП 781001001/, /Покупатель/, /ИНН 9963516830, КПП 996301001/, /Товары \(работы, услуги\)/, /Без налога \(НДС\)/, /Всего к оплате/, /Двенадцать тысяч рублей 00 копеек/, /Руководитель/, /Бухгалтер/]) {
  assert.match(inv, re, `счёт: ${re}`);
}
const act = sb.buildOrderDocBody('act', sb.state.orders[0]);
for (const re of [/Акт № 777 от 28\.10\.2026/, /Исполнитель:/, /Заказчик:/, /ИНН 9963516830, КПП 996301001, Москва/, /р\/с 40702810000000000001 в банке ПАО Сбербанк/, /Транспортные услуги по заявке № 777/, /Всего оказано услуг 1, на сумму 12 000,00 руб\./, /Двенадцать тысяч рублей 00 копеек/, /претензий по объёму, качеству и срокам/, /ИСПОЛНИТЕЛЬ/, /ЗАКАЗЧИК/]) {
  assert.match(act, re, `акт: ${re}`);
}
console.log('doc-forms-1c.test.mjs passed');
process.exit(0);
