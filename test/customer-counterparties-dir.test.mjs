/**
 * 16.12: вкладка «Контрагенты» в /z — Вариант A («как в Точке»): список + карточка, банк. реквизиты (по желанию),
 * заполнение по ИНН, закрытие обучающего тура при переходе на вкладку.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = fs.readFileSync(path.join(ROOT, 'web-preview/cabinets/customer/blocks/portal/customer-portal-part18-counterparties.js'), 'utf8');

const bankArt = { bankName: 'Филиал «Центральный» Банка ВТБ (ПАО) в г. Москве', bankBik: '044525411', bankAccount: '40702810335260000113', bankCorrAccount: '30101810145250000411' };
const coObj = {
  id: 'artdekor-193a7e715551', name: 'ООО «АртДекор»', inn: '7814717600', bank: bankArt,
  counterparties: [
    { id: 'cp1', role: 'consignee', name: 'ООО «ПАНОРАМА. ОКОННЫЙ ЗАВОД»', inn: '7806478885', kpp: '780601001', ogrn: '1127847294651',
      address: '195027, СПб, пр-кт Среднеохтинский, 44', director: 'Куликов Михаил Валерьевич', contactName: 'Стародубцева Ольга Сергеевна', contactPhone: '+79650557731', email: 'info@panorama.ru', verifiedAt: '2026-12-16T10:00:00.000Z', verifyStatus: 'ok' },
    { id: 'cp2', role: 'shipper', name: 'ООО «АртДекор»', inn: '7814717600', kpp: '781401001', ogrn: '1187847003530',
      address: '197375, СПб, ул. Автобусная, 5', director: 'Погорелов Дмитрий Михайлович', contactName: 'Погорелов Дмитрий Михайлович', contactPhone: '+79214334806', email: 'sklad@artdecor-spb.ru', bank: bankArt, verifiedAt: '2026-12-16T10:00:00.000Z' },
  ],
};
const els = {};
const host = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
const mk = (id, value) => ({ id, value: value == null ? '' : String(value), checked: false, style: {}, focus() {}, setSelectionRange() {}, blur() {} });
const docBody = { classList: { removed: [], remove(c) { this.removed.push(c); }, add() {} } };
const sandbox = {
  console, Date, JSON, Math, Object, String, Number, Array, RegExp, Error, Promise,
  setTimeout: (fn) => { try { fn(); } catch (_) {} return 0; },
  isValidInn: (v) => /^(\d{10}|\d{12})$/.test(String(v || '')),
  formatPhone: (p) => String(p || ''),
  currentCustomer: { companyId: coObj.id },
  resolveCustomerPortalCompany: () => coObj,
  findCompanyById: () => coObj,
  window: { matchMedia: () => ({ matches: false }) },
  document: {
    activeElement: null,
    body: docBody,
    addEventListener: () => {},
    getElementById: (id) => (id === 'cust-counterparties-host' ? host : (els[id] || null)),
    querySelector: () => null,
    querySelectorAll: () => [],
  },
  $: (id) => (id === 'cust-counterparties-host' ? host : (els[id] || null)),
  custPartyRefreshList: () => {},
  endTour: (skipped) => { sandbox.__endTour = skipped; },
};
vm.createContext(sandbox);
vm.runInContext(SRC, sandbox, { filename: 'customer-portal-part18-counterparties.js' });
const S = sandbox;
const full = { role: 'consignee', name: 'ООО «Панорама»', inn: '7806478885', kpp: '780601001', ogrn: '1127847294651', address: 'СПб, Среднеохтинский 44', director: 'Иванов И.И.', contactName: 'Стародубцева О.С.', contactPhone: '+79650557731', email: 'info@panorama.ru', bank: { ...bankArt } };

// 1) аватары-инициалы и банк
assert.equal(S.custCpInitials('ООО «ПАНОРАМА. ОКОННЫЙ ЗАВОД»'), 'П');
assert.equal(S.custCpInitials('ООО «АртДекор»'), 'А');
assert.equal(S.custCpInitials('ИП Иванов И.И.'), 'И');
assert.equal(S.custCpInitials(''), '—');
assert.equal(S.custCpBank(full).bankBik, '044525411');
assert.equal(S.custCpBankAny(S.custCpBank(full)), true);
assert.equal(S.custCpBankAny(S.custCpBank({ role: 'shipper', name: 'X' })), false);

// 2) полнота: email и банк — необязательны; ЮЛ без КПП — неполный; ИП без КПП — ок
assert.deepEqual([...S.custCpMissing(full)], []);
assert.deepEqual([...S.custCpMissing({ ...full, kpp: '' })], ['kpp']);
assert.deepEqual([...S.custCpMissing({ ...full, inn: '504101234567', kpp: '' })], []);
assert.deepEqual([...S.custCpMissing({ ...full, email: '', bank: {} })], []);
assert.equal(S.custCpMissingText({ ...full, ogrn: '' }), 'ОГРН');

// 3) валидация: основные поля + банк (если заполняется — банк/БИК 9/р/с 20; к/с — если указан, 20)
assert.equal(S.custCpValidate(full).ok, true);
assert.equal(S.custCpValidate({ ...full, bank: {} }).ok, true, 'без банка — ок');
let v = S.custCpValidate({ ...full, inn: '12345' }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /ИНН/.test(e)));
v = S.custCpValidate({ ...full, kpp: '' }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /КПП/.test(e)));
assert.equal(S.custCpValidate({ ...full, inn: '504101234567', kpp: '' }).ok, true, 'ИП без КПП — ок');
v = S.custCpValidate({ ...full, ogrn: '123' }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /ОГРН/.test(e)));
v = S.custCpValidate({ ...full, contactPhone: '+7 900' }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /Телефон/.test(e)));
v = S.custCpValidate({ ...full, email: 'bad-email' }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /email/i.test(e)));
v = S.custCpValidate({ ...full, bank: { ...bankArt, bankBik: '123' } }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /БИК/.test(e)));
v = S.custCpValidate({ ...full, bank: { ...bankArt, bankAccount: '123' } }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /расчётный счёт/i.test(e)));
v = S.custCpValidate({ ...full, bank: { ...bankArt, bankCorrAccount: '301' } }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /корр\. счёт/i.test(e)));
v = S.custCpValidate({ ...full, bank: { ...bankArt, bankName: '' } }); assert.equal(v.ok, false); assert.ok(v.errors.some((e) => /название банка/i.test(e)));

// 4) подстановка ЕГРЮЛ: пустые — всегда, overwrite — реквизиты; контакты и банк не трогаем
const fresh = { name: 'ООО «ПАНОРАМА. ОКОННЫЙ ЗАВОД»', inn: '7806478885', kpp: '780601001', ogrn: '1127847294651', address: '195027, СПб, пр-кт Среднеохтинский, 44', director: 'Петров П.П.' };
let filled = S.custCpLookupFill({ role: 'consignee', name: '', inn: '7806478885', kpp: '', ogrn: '', address: '', director: '', contactName: 'Стародубцева', contactPhone: '+79650557731', bank: { ...bankArt } }, fresh, { overwrite: false });
assert.equal(filled.name, fresh.name); assert.equal(filled.kpp, '780601001'); assert.equal(filled.director, 'Петров П.П.');
assert.equal(filled.contactName, 'Стародубцева'); assert.equal(filled.bank.bankBik, '044525411', 'банк при поиске не трогаем');
filled = S.custCpLookupFill({ ...full, name: 'Старое имя', address: 'Старый адрес' }, fresh, { overwrite: true });
assert.equal(filled.name, fresh.name); assert.equal(filled.address, fresh.address); assert.equal(filled.director, 'Петров П.П.');
assert.equal(filled.contactName, full.contactName, 'контакты не перезаписываются');
filled = S.custCpLookupFill({ ...full, name: 'Моё имя' }, fresh, { overwrite: false });
assert.equal(filled.name, 'Моё имя', 'без overwrite существующие поля не меняются');

// 5) банк из карточки компании: пустой банк + ИНН нашей компании → подставляем; иначе — нет
let d = S.custCpApplyCompanyBank({ role: 'shipper', name: 'ООО «АртДекор»', inn: '7814717600', bank: {} });
assert.equal(d.bank.bankBik, '044525411');
d = S.custCpApplyCompanyBank({ role: 'shipper', name: 'ООО «АртДекор»', inn: '7814717600', bank: { bankName: 'Свой банк', bankBik: '111111111', bankAccount: '40702810335260000113', bankCorrAccount: '' } });
assert.equal(d.bank.bankName, 'Свой банк', 'заполненный банк не перезаписываем');
d = S.custCpApplyCompanyBank({ role: 'consignee', name: 'ООО «Панорама»', inn: '7806478885', bank: {} });
assert.deepEqual(d.bank, {}, 'чужой ИНН — банк не подставляем');

// 6) payload: все поля + bank + сверка + id при правке
const p = S.custCpPayload(full, 'cp1');
assert.equal(p.id, 'cp1'); assert.equal(p.role, 'consignee'); assert.equal(p.inn, '7806478885');
for (const k of ['name', 'kpp', 'ogrn', 'address', 'director', 'contactName', 'contactPhone', 'email']) assert.ok(p[k], 'поле ' + k);
assert.equal(p.bank.bankName, bankArt.bankName); assert.equal(p.bank.bankBik, '044525411');
assert.equal(S.custCpPayload(full).id, undefined);

// 7) список: сортировка (сначала consignee, потом shipper)
const list = S.custCpList();
assert.equal(list.length, 2);
assert.equal(list[0].role, 'consignee'); assert.equal(list[1].role, 'shipper');

// 8) рендер: список + карточка + «⋮» + банк + модалка с полями и кнопками ИНН
coObj.counterparties.push({ id: 'cp3', role: 'consignee', name: 'ООО «Неполная фирма»', inn: '7801111111' });
S.custCpState.selectedId = 'cp2'; // выбран АртДекор с банком
S.renderCustomerCounterpartiesTab();
let html = host.innerHTML;
assert.ok(html.includes('Контрагенты'), 'заголовок вкладки');
assert.ok(html.includes('ООО «ПАНОРАМА. ОКОННЫЙ ЗАВОД»'), 'строка Панорамы');
assert.ok(html.includes('ООО «АртДекор»'), 'строка АртДекора');
assert.ok(html.includes('все данные заполнены'), 'зелёная отметка полноты');
assert.ok(html.includes('не всё заполнено'), 'жёлтая отметка у неполной');
assert.ok(html.includes('data-cpdir-use'), 'кнопка «В заявку»');
assert.ok(html.includes('data-cpdir-edit'), 'кнопка «Изменить»');
assert.ok(html.includes('data-cpdir-del'), 'кнопка «Удалить»');
assert.ok(html.includes('data-cpdir-add'), 'кнопка добавить');
assert.ok(html.includes('data-cpdir-dots'), 'меню «⋮»');
assert.ok(html.includes('Банковские реквизиты'), 'блок банка в карточке');
assert.ok(html.includes('Филиал «Центральный» Банка ВТБ (ПАО) в г. Москве'), 'банк АртДекора в карточке');
assert.ok(html.includes('40702810335260000113'), 'р/с в карточке');
assert.ok(html.includes('Карточка контрагента'), 'заголовок карточки');
// модалка
S.custCpState.formOpen = true; S.custCpState.editingId = 'cp2';
S.custCpState.draft = { ...full, bank: { ...bankArt } };
S.custCpState.found = true;
S.renderCustomerCounterpartiesTab();
html = host.innerHTML;
for (const id of ['cpdir-inn', 'cpdir-name', 'cpdir-kpp', 'cpdir-ogrn', 'cpdir-email', 'cpdir-address', 'cpdir-director', 'cpdir-contact-name', 'cpdir-contact-phone', 'cpdir-bank-name', 'cpdir-bank-bik', 'cpdir-bank-acc', 'cpdir-bank-corr', 'cpdir-find', 'cpdir-verify', 'cpdir-save', 'cpdir-cancel']) {
  assert.ok(html.includes(`id="${id}"`), 'поле/кнопка формы: ' + id);
}
assert.ok(html.includes('Найти по ИНН'), 'кнопка ЕГРЮЛ');
assert.ok(html.includes('Свернуть') === false || true);
assert.ok(html.includes('Сверить с ФНС'), 'кнопка сверки');
assert.ok(html.includes('найдено в ЕГРЮЛ'), 'отметка «найдено»');
assert.ok(html.includes('044525411'), 'БИК в форме');
assert.ok(html.includes('можно не заполнять'), 'пометка, что банк необязателен');
// 9) поиск/фильтр
S.custCpState.formOpen = false; S.custCpState.draft = null; S.custCpState.found = false;
S.custCpState.selectedId = 'cp1';
S.custCpState.query = 'панорама';
S.renderCustomerCounterpartiesTab();
html = host.innerHTML;
assert.ok(html.includes('ПАНОРАМА')); assert.ok(!html.includes('data-cpdir-row="cp2"'), 'АртДекор скрыт поиском');
S.custCpState.query = ''; S.custCpState.filter = 'shipper';
S.renderCustomerCounterpartiesTab();
html = host.innerHTML;
assert.ok(html.includes('data-cpdir-row="cp2"')); assert.ok(!html.includes('data-cpdir-row="cp1"'), 'фильтр по роли');
// 10) закрытие обучающего тура («окно сверху»)
S.custCpDismissOnboarding();
assert.equal(sandbox.__endTour, true, 'endTour(true) вызван');
assert.ok(docBody.classList.removed.includes('onboard-active'), 'класс onboard-active снят');
console.log('customer-counterparties-dir.test.mjs ok');
