/**
 * 16.12: ГО/ГП заказчика — сравнение/сверка с ФНС, подстановка пустых полей, справочник (список на компании),
 * чтение ГП из формы. Чистые функции из customer-portal-part16-parties.js (без браузера).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = fs.readFileSync(path.join(ROOT, 'web-preview/cabinets/customer/blocks/portal/customer-portal-part16-parties.js'), 'utf8');

// мини- DOM: только поля ввода, которые читает/пишет модуль
const els = {};
function makeEl(id) { return { id, value: '', checked: false, hidden: true, textContent: '', innerHTML: '', className: '', disabled: false, readOnly: false, dataset: {}, options: [], addEventListener() {} }; }
function setEl(id, value) { els[id] = els[id] || makeEl(id); els[id].value = value == null ? '' : String(value); }
const $ = (id) => els[id] || null;
const coObj = { id: 'co1', name: 'ООО "Заказчик"', inn: '7802655283', kpp: '781001001', ogrn: '1187847037608', address: 'СПб, Цветочная, 6', counterparties: [] };
const sandbox = {
  $,
  console,
  Date,
  JSON,
  Math,
  Object,
  String,
  Number,
  Array,
  RegExp,
  Error,
  custPartyMeta: undefined,
  currentCustomer: { companyId: 'co1', name: 'Заказчик', phone: '+79007654321', spaceId: 'sp1' },
  resolveCustomerPortalCompany: () => coObj,
  formatPhone: (p) => p,
  isValidInn: (v) => /^(\d{10}|\d{12})$/.test(String(v || '')),
  findCompanyById: () => null,
};
vm.createContext(sandbox);
vm.runInContext(SRC, sandbox, { filename: 'customer-portal-part16-parties.js' });
const g = sandbox;

// ── имена: кавычки/орг. форма не считаются расхождением ──
assert.equal(g.custPartyNameEq('ООО "Ромашка"', 'ООО «Ромашка»'), true);
assert.equal(g.custPartyNameEq('ООО «Ромашка»', 'ромашка'), true);
assert.equal(g.custPartyNameEq('ООО "Ромашка"', 'ООО "Ромашка-СПб"'), false);
assert.equal(g.custPartyNameEq('ИП Иванов Иван Иванович', 'Иванов Иван Иванович'), true);
assert.equal(g.custPartyNameEq('', 'ООО "Ромашка"'), false);

// ── адрес: регион из ЕГРЮЛ (без ключа ФНС) не затирает адрес выгрузки ──
const unload = 'СПб, пос. Металлострой, д. 5, к. 48';
assert.equal(g.custPartyAddressChanged(unload, 'Г.Санкт-Петербург', { unloadAddress: unload }), false, 'регион ≠ расхождение');
assert.equal(g.custPartyAddressChanged('Г.Санкт-Петербург', 'Г.Санкт-Петербург'), false);
assert.equal(g.custPartyAddressChanged('СПб, ул. Старая, 1', 'СПб, ул. Новая, 1'), true, 'полный адрес отличается');
assert.equal(g.custPartyAddressChanged(unload, 'СПб, ул. Новая, 1', { unloadAddress: unload }), true, 'полный адрес ФНС при адресе выгрузки → расхождение');
assert.equal(g.custPartyAddressChanged('', 'Г.Санкт-Петербург'), false, 'пустое поле — не «изменение» (подставится)');

// ── diff: «было → стало» только для заполненных полей; пустые — в fills ──
const fresh = {
  name: 'ООО «Ромашка-СПб»', inn: '7801234567', kpp: '780101002', ogrn: '1234567890123',
  address: 'Г.Санкт-Петербург', director: 'Петров Пётр Петрович',
};
const cur = { name: 'ООО "Ромашка"', inn: '7801234567', kpp: '780101001', ogrn: '', address: unload, director: '' };
const d = g.custPartyDiff(cur, fresh, { unloadAddress: unload });
const byKey = Object.fromEntries(d.changes.map((c) => [c.key, c]));
assert.equal(byKey.name.was, 'ООО "Ромашка"'); assert.equal(byKey.name.now, 'ООО «Ромашка-СПб»');
assert.equal(byKey.kpp.was, '780101001'); assert.equal(byKey.kpp.now, '780101002');
assert.equal(byKey.inn, undefined, 'ИНН совпал — не изменение');
assert.equal(byKey.address, undefined, 'адрес выгрузки и регион ФНС — не расхождение');
assert.equal(d.fills.ogrn, '1234567890123', 'пустой ОГРН подставляется без было→стало');
assert.equal(d.fills.director, 'Петров Пётр Петрович');
assert.equal(d.fills.address, undefined, 'адрес не пустой (адрес выгрузки) — в fills не идёт');

// всё совпадает → изменений нет
const same = g.custPartyDiff({ name: 'ООО «Ромашка»', inn: '7801234567', kpp: '780101002', ogrn: '1234567890123', address: 'СПб, ул. Новая, 1', director: 'Петров Пётр Петрович' },
  { name: 'ООО "Ромашка"', inn: '7801234567', kpp: '780101002', ogrn: '1234567890123', address: 'СПб, ул. Новая, 1', director: 'Петров Пётр Петрович' });
assert.equal(same.changes.length, 0);

// дата сверки
assert.match(g.custPartyDateLabel('2026-12-16T00:30:00.000Z'), /^\d{2}\.\d{2}\.2026$/);
assert.equal(g.custPartyDateLabel(''), '');

// ── справочник: список с компании заказчика фильтруется по роли и сортируется ──
const co = coObj;
co.counterparties = [
  { id: 'a', role: 'consignee', name: 'ООО "Старый"', inn: '7801111111', updatedAt: '2026-12-01T00:00:00Z' },
  { id: 'b', role: 'consignee', name: 'ООО "Новый"', inn: '7802222222', updatedAt: '2026-12-15T00:00:00Z' },
  { id: 'c', role: 'shipper', name: 'ООО "ГО"', inn: '7803333333', updatedAt: '2026-12-10T00:00:00Z' },
];
const listC = g.custPartyListFromCompany('consignee');
assert.deepEqual(listC.map((x) => x.id), ['b', 'a']);
assert.deepEqual(g.custPartyListFromCompany('shipper').map((x) => x.id), ['c']);

// ── чтение ГП из формы: адрес по умолчанию = адрес выгрузки, контакт — из контакта выгрузки ──
setEl('cust-unload', 'СПб, Металлострой, 5к48');
setEl('cust-unloading-contact-name', 'Иван');
setEl('cust-unloading-contact-phone', '+79001112233');
setEl('cust-consignee-name', 'ООО "Склад"');
setEl('cust-consignee-inn', '780 765 43 21');
setEl('cust-consignee-kpp', '780701001');
setEl('cust-consignee-ogrn', '1234567890987');
setEl('cust-consignee-address', '');
setEl('cust-consignee-same', '');
els['cust-consignee-same'].checked = false;
const c1 = g.readCustomerConsigneeFields();
assert.equal(c1.consigneeSameAsCustomer, false);
assert.equal(c1.consigneeInn, '7807654321', 'ИНН чистится от пробелов');
assert.equal(c1.consigneeKpp, '780701001');
assert.equal(c1.consigneeOgrn, '1234567890987');
assert.equal(c1.consigneeAddress, 'СПб, Металлострой, 5к48', 'адрес по умолчанию — адрес выгрузки');
assert.equal(c1.consigneeContactName, 'Иван');
assert.equal(c1.consigneePhone, '+79001112233');

// «получатель — я»: берём реквизиты из карточки заказчика
els['cust-consignee-same'].checked = true;
setEl('cust-consignee-address', 'СПб, Цветочная, 6');
const c2 = g.readCustomerConsigneeFields();
assert.equal(c2.consigneeSameAsCustomer, true);

// ── сохранение в справочник: список обновляется из ответа сервера ──
g.custPartyApplyServerList([
  { id: 'n1', role: 'consignee', name: 'ООО "Склад"', inn: '7807654321' },
  { id: 'n2', role: 'shipper', name: 'ООО "ГО"', inn: '7801234567' },
]);
assert.equal(co.counterparties.length, 2);
assert.deepEqual(g.custPartyListFromCompany('consignee').map((x) => x.id), ['n1']);

console.log('customer-parties.test.mjs ok');
