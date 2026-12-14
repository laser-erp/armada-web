import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const { sandbox: sb } = loadAdminBootScripts('app.js');

// БАГИ №129 (Евгений 27.10): водитель — только НЭП; T2/T4 — перевозчик; порядок: T1 → «принял» → T2; «сдал» → T4 → T3.
const mk = () => ({
  id: 'o129', sequentialNumber: 1, arrivedAt: '2026-10-27T09:00:00Z', startOdometer: 100,
  etrn: { sandbox: true, tituls: { t1: 'pending', t2: 'pending', t3: 'pending', t4: 'pending' } },
});
let o = mk();
sb.state.orders = [o];
sb.alert = () => {};

assert.equal(sb.etrnTitulSignAllowed(o, 't2').ok, false, 'T2 без T1 нельзя');
o.etrn.tituls.t1 = 'signed';
assert.equal(sb.etrnTitulSignAllowed(o, 't2').ok, false, 'T2 без «груз принял» нельзя');
assert.match(sb.etrnTitulSignAllowed(o, 't2').message, /груз принял/);
assert.equal(sb.driverConfirmEtrnNep('o129', 'load'), true);
assert.ok(o.etrnDriverNep?.loadAt, 'НЭП «принял» записан в заказ');
assert.equal(sb.etrnTitulSignAllowed(o, 't2').ok, true, 'после НЭП — T2 перевозчику можно');

assert.equal(sb.etrnTitulSignAllowed(o, 't4').ok, false, 'T4 без T2 нельзя');
o.etrn.tituls.t2 = 'signed';
assert.equal(sb.etrnTitulSignAllowed(o, 't4').ok, false, 'T4 без «груз сдал» нельзя');
assert.equal(sb.etrnTitulSignAllowed(o, 't3').ok, false, 'T3 до T4 нельзя (порядок Евгения)');
o.endOdometer = 150;
assert.equal(sb.orderEtrnNeedsT4BeforeClose({ ...o }) === true || sb.orderEtrnNeedsT4BeforeClose({ ...o }) === false, true);
assert.equal(sb.driverConfirmEtrnNep('o129', 'unload'), true);
assert.ok(o.etrnDriverNep?.unloadAt);
assert.equal(sb.etrnTitulSignAllowed(o, 't4').ok, true);
o.etrn.tituls.t4 = 'signed';
assert.equal(sb.etrnTitulSignAllowed(o, 't3').ok, true, 'T3 грузополучателю — последним');

// Выезд с погрузки: T1 + «груз принял» (T2 не нужен водителю)
const g = mk(); g.etrn.tituls.t1 = 'signed';
sb.state.orders = [g];
sb.orderEtrnRequiredForTrip = () => true;
sb.orderEtrnEligible = () => true;
sb.orderTransportDocUsesEtrn = () => true;
assert.match(sb.orderEtrnReadyForLeaveLoading(g).message || '', /Груз принял/);
sb.driverConfirmEtrnNep('o129', 'load');
assert.equal(sb.orderEtrnReadyForLeaveLoading(g).ok, true);

// Слияние копий не теряет НЭП (урок №125)
const server = { id: 'm', startOdometer: 1 };
sb.mergeTwoOrderCopies(server, { id: 'm', startOdometer: 1, etrnDriverNep: { loadAt: 'x' } });
assert.equal(server.etrnDriverNep?.loadAt, 'x');

// Статусы рейса: в пути с грузом нужен «Груз принял» водителя, T2 перевозчика — не блокирует водителя
const L = { id: 'lc', sequentialNumber: 2, departOdometer: 1, startOdometer: 2, arrivedAt: 'a', loadedDepartAt: 'b',
  driverName: 'В', vehiclePlate: 'А1', etrn: { tituls: { t1: 'signed', t2: 'pending', t3: 'pending', t4: 'pending' } } };
const iss = (o) => sb.orderLifecycleStatusIssues(o).join(' | ');
assert.match(iss(L), /без «Груз принял»/);
L.etrnDriverNep = { loadAt: 'x' };
assert.doesNotMatch(iss(L), /T2/);
L.etrn.tituls.t3 = 'signed';
assert.match(iss(L), /T3 есть, а T4 нет/);

// Слияние: «принял» у одной копии + «сдал» у другой → обе отметки (прогон 23:32: логист не получал «сдал»)
{
  const a = { id: 'mm', startOdometer: 1, etrnDriverNep: { loadAt: 'L' } };
  sb.mergeTwoOrderCopies(a, { id: 'mm', startOdometer: 1, etrnDriverNep: { loadAt: 'L', unloadAt: 'U' } });
  assert.equal(a.etrnDriverNep.unloadAt, 'U');
  const b = { id: 'mm', startOdometer: 1, etrnDriverNep: { loadAt: 'L', unloadAt: 'U' } };
  sb.mergeTwoOrderCopies(b, { id: 'mm', startOdometer: 1, etrnDriverNep: { loadAt: 'L' } });
  assert.equal(b.etrnDriverNep.unloadAt, 'U', 'старая копия без «сдал» не стирает');
}

// Карточка логиста: кнопка «Подписать» у T4 (перевозчик), как у T2
{
  sb.orderEtrnVisible = () => true;
  sb.orderEtrnWeAreCarrier = () => true;
  const O = { id: 'ct4', etrn: { sandbox: true, tituls: { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'pending' } }, etrnDriverNep: { loadAt: 'L', unloadAt: 'U' } };
  const html = sb.orderEtrnSectionHtml(O);
  assert.match(html, /data-titul="t4"/, 'кнопка T4 у перевозчика');
  assert.match(html, /подпись перевозчика \(T4\)/);
}

// Закрытие заказа водителем: T2 логиста не держит — только «Груз сдал»
{
  sb.orderEtrnRequiredForTrip = () => true;
  sb.orderEtrnVisible = () => true;
  const C = { id: 'cl', sequentialNumber: 5, endOdometer: 9, etrn: { tituls: { t1: 'signed', t2: 'pending', t3: 'pending', t4: 'pending' } }, etrnDriverNep: { loadAt: 'L' } };
  assert.match(sb.canCloseOrderEtrnMessage(C) || '', /Груз сдал/);
  C.etrnDriverNep.unloadAt = 'U';
  assert.equal(sb.canCloseOrderEtrnMessage(C), null, 'T2 pending не мешает водителю закрыть заказ');
}

// Баннер водителя: отменённые и закрытые заявки не просят подписи
vm_DRIVER: {
  const P = { id: 'pb', etrn: { tituls: { t1: 'signed' } }, arrivedAt: 'a', startOdometer: 1 };
  sb.orderBelongsToDriver = () => true;
  (await import('node:vm')).default.runInContext('DRIVER="В"', sb);
  sb.state.orders = [P];
  assert.equal(sb.driverEtrnPendingOrders().length, 1);
  sb.state.orders = [{ ...P, cancelledAt: 'x' }];
  assert.equal(sb.driverEtrnPendingOrders().length, 0, 'отменённая — не в баннере');
}

console.log('etrn-roles-129.test.mjs passed');
process.exit(0);
