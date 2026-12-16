/**
 * 16.12: новая заявка заказчика — адреса и контакты загрузки/выгрузки из прошлой заявки этого же заказчика
 * (Евгений: «контакты на выгрузке — почему не подставляются в свежую такую же заявку?»).
 * Чистые функции из customer-portal-part17-autofill.js (без браузера).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = fs.readFileSync(path.join(ROOT, 'web-preview/cabinets/customer/blocks/portal/customer-portal-part17-autofill.js'), 'utf8');
const els = {};
function mk(id) {
  return { id, value: '', hidden: true, dataset: {}, _ev: 0, dispatchEvent() { this._ev++; } };
}
const $ = (id) => els[id] || null;
const hint = mk('cust-autofill-hint'); hint.hidden = true; els['cust-autofill-hint'] = hint;
for (const id of ['cust-load', 'cust-load-note', 'cust-loading-contact-name', 'cust-loading-contact-phone',
  'cust-unload', 'cust-unload-note', 'cust-unloading-contact-name', 'cust-unloading-contact-phone']) els[id] = mk(id);
const order = {
  id: 'o1', customerId: 'co1', sequentialNumber: 16, createdAt: '2026-12-15T09:24:00Z', status: 'assigned',
  loadingAddress: 'Юнтолово, Автобусная, д 5, литера Б', loadingAddressNote: 'въезд со двора',
  loadingContactName: 'Андрей', loadingContactPhone: '+79817732186',
  unloadingAddress: 'Металлострой, д 5, к 48, литера К', unloadingAddressNote: 'пропуск на вахте',
  unloadingContactName: 'Пётр', unloadingContactPhone: '+79001234567',
};
const sandbox = {
  $, console, Date, JSON, Math, Object, String, Number, Array, RegExp, Error,
  state: { orders: [order,
    { id: 'o0', customerId: 'co1', sequentialNumber: 15, createdAt: '2026-12-14T09:00:00Z', status: 'closed', loadingAddress: 'Старый адрес', unloadingAddress: 'Старый выгруз', unloadingContactName: 'Старый' },
    { id: 'ox', customerId: 'co2', sequentialNumber: 99, createdAt: '2026-12-16T09:00:00Z', loadingAddress: 'Чужой адрес', unloadingContactName: 'Чужой' },
    { id: 'oc', customerId: 'co1', sequentialNumber: 17, createdAt: '2026-12-16T10:00:00Z', status: 'cancelled', loadingAddress: 'Отменённый', unloadingContactName: 'Отменённый' }] },
  resolveCustomerPortalCompany: () => ({ id: 'co1', name: 'АртДекор' }),
  loadCustomerOrderDraftRaw: () => null,
  customerOrderDraftHasContent: () => false,
  refreshCustomerRouteKm: () => { sandbox.__routeRefreshed = true; },
  paintCustomerFormChecklist: () => {},
  scheduleCustomerOrderDraftSave: () => {},
  Event: class { constructor(t) { this.type = t; } },
  document: { addEventListener() {} },
};
vm.createContext(sandbox);
vm.runInContext(SRC, sandbox, { filename: 'customer-portal-part17-autofill.js' });
const g = sandbox;

// 1) свежая заявка того же заказчика; отменённые и чужие не берём
const list = g.customerOrdersForAutofill();
assert.deepEqual(list.map((o) => o.id), ['o1', 'o0']);
assert.equal(g.customerAutofillSource().id, 'o1');

// 2) пустые поля заполняются, заполненные не затираются
els['cust-load'].value = 'Мой адрес загрузки';
const used = g.customerPrefillRouteFromLastOrder();
assert.equal(used.id, 'o1');
assert.equal(els['cust-load'].value, 'Мой адрес загрузки');            // не затёрли
assert.equal(els['cust-unload'].value, 'Металлострой, д 5, к 48, литера К');
assert.equal(els['cust-unloading-contact-name'].value, 'Пётр');
assert.equal(els['cust-unloading-contact-phone'].value, '+79001234567');
assert.equal(els['cust-loading-contact-name'].value, 'Андрей');
assert.equal(els['cust-load-note'].value, 'въезд со двора');
assert.equal(hint.hidden, false);                                        // подсказка показана
assert.ok(sandbox.__routeRefreshed === true);                            // маршрут пересчитан
assert.ok(els['cust-unload']._ev >= 1);                                  // события input/change

// 3) повторный вызов (тот же render) — не перезаписывает (даже если пользователь стёр поле)
els['cust-unload'].value = '';
assert.equal(g.customerPrefillRouteFromLastOrder(), null);
assert.equal(els['cust-unload'].value, '');

// 4) «Очистить» — чистит адреса/контакты и больше не подставляет; после reset — снова подставляет
g.customerAutofillClear();
assert.equal(els['cust-load'].value, ''); assert.equal(els['cust-loading-contact-name'].value, '');
assert.equal(hint.hidden, true);
assert.equal(g.customerPrefillRouteFromLastOrder(), null);
assert.equal(hint.hidden, true);
assert.equal(g.customerPrefillRouteFromLastOrder({ reset: true }).id, 'o1');
assert.equal(els['cust-load'].value, 'Юнтолово, Автобусная, д 5, литера Б');
assert.equal(hint.hidden, false);

// 5) черновик важнее: при черновике не подставляем; ignoreDraft — подставляем
g.customerAutofillReset();
els['cust-unload'].value = '';
sandbox.loadCustomerOrderDraftRaw = () => ({ savedAt: 1, fields: { 'cust-load': 'Из черновика' } });
sandbox.customerOrderDraftHasContent = () => true;
assert.equal(g.customerPrefillRouteFromLastOrder(), null);
assert.equal(els['cust-unload'].value, '');
assert.equal(g.customerPrefillRouteFromLastOrder({ ignoreDraft: true }).id, 'o1');
assert.equal(els['cust-unload'].value, 'Металлострой, д 5, к 48, литера К');

// 6) заявок нет — ничего не делаем
sandbox.state.orders = [];
g.customerAutofillReset();
assert.equal(g.customerPrefillRouteFromLastOrder(), null);
assert.equal(hint.hidden, true);
console.log('ok: /z — адреса и контакты из прошлой заявки заказчика; черновик/заполненное/чужие не ломаем');
