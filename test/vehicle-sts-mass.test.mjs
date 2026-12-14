/** Масса по СТС → грузоподъёмность ТС (БАГИ №149, задание Евгения 01.11):
 *  F.1 «разрешённая максимальная масса» − G «масса без нагрузки» = грузоподъёмность. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = readFileSync(path.join(root, 'cabinets/shared/vehicle-sts-mass.js'), 'utf8');
const sb = loadTariffSandbox({});
vm.runInContext(code, sb, { filename: 'vehicle-sts-mass.js' });

// —— расчёт ——
assert.equal(sb.vehicleStsMassCalc('3500', '2000').tons, 1.5, '3500 − 2000 = 1,5 т');
assert.equal(sb.vehicleStsMassCalc('7400', '4100').tons, 3.3, 'ГАЗ 33104: 7400 − 4100 = 3,3 т');
assert.equal(sb.vehicleStsMassCalc('3 500', '2 000').tons, 1.5, 'пробелы в числах');
assert.equal(sb.vehicleStsMassCalc('3500,5', '2000').tons, 1.501, 'запятая; округление до кг');
assert.equal(sb.vehicleStsMassCalc('', '').state, 'none', 'пусто — ручной тоннаж как раньше');
assert.equal(sb.vehicleStsMassCalc('2000', '2000').error, 'Масса без нагрузки (в снаряжённом состоянии) должна быть меньше разрешённой максимальной массы', 'G = F.1');
assert.equal(sb.vehicleStsMassCalc('2000', '3500').error, 'Масса без нагрузки (в снаряжённом состоянии) должна быть меньше разрешённой максимальной массы', 'G > F.1');
assert.equal(sb.vehicleStsMassCalc('3500', '').error, 'Укажите обе массы: разрешённую максимальную и без нагрузки (в снаряжённом состоянии)', 'только одно поле');
assert.equal(sb.vehicleStsMassCalc('', '2000').state, 'error');
assert.equal(sb.vehicleStsMassCalc('0', '0').error, 'Масса должна быть больше нуля');
assert.equal(sb.vehicleStsMassCalc('-5', '2').error, 'Масса должна быть больше нуля');
assert.equal(sb.vehicleStsMassCalc('abc', '2').error, 'Масса должна быть больше нуля');

// —— поля формы (фейковые элементы) ——
function el(value = '') {
  const cls = new Set();
  return { value, hidden: true, textContent: '', readOnly: false, listeners: {}, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), has: (c) => cls.has(c) },
    addEventListener(t, f) { this.listeners[t] = f; } };
}
{ // ошибка G ≥ F.1: под полем дословный текст, сохранять нельзя, тоннаж не меняется
  const max = el('2000'), curb = el('2000'), pay = el('5'), err = el();
  const r = sb.vehicleStsMassRead(max, curb, pay, err);
  assert.equal(r.ok, false);
  assert.equal(err.textContent, 'Масса без нагрузки (в снаряжённом состоянии) должна быть меньше разрешённой максимальной массы');
  assert.equal(err.hidden, false);
  assert.ok(max.classList.has('field-invalid'));
  assert.equal(pay.value, '5', 'ручной тоннаж не тронут');
}
{ // обе массы: тоннаж подставляется и пишется в машину
  const max = el('7400'), curb = el('4100'), pay = el(''), err = el();
  const r = sb.vehicleStsMassRead(max, curb, pay, err);
  assert.equal(r.ok, true);
  assert.equal(pay.value, '3.3');
  const veh = {};
  sb.vehicleStsMassApplyToVehicle(veh, r);
  assert.deepEqual(JSON.parse(JSON.stringify(veh)), { stsMaxMassKg: 7400, stsCurbMassKg: 4100, payloadTons: 3.3 });
  assert.equal(err.hidden, true);
}
{ // полей нет: ручной payloadTons как раньше, машина без масс
  const max = el(''), curb = el(''), pay = el('5'), err = el();
  const r = sb.vehicleStsMassRead(max, curb, pay, err);
  assert.equal(r.ok, true);
  const veh = { payloadTons: 5 };
  sb.vehicleStsMassApplyToVehicle(veh, r);
  assert.equal(veh.payloadTons, 5);
  assert.equal(veh.stsMaxMassKg, null);
  assert.equal(pay.value, '5');
}
{ // подписка на ввод: при обеих массах тоннаж считается сам и не правится руками; при очистке — снова ручной
  const max = el(''), curb = el(''), pay = el('9'), err = el();
  sb.vehicleStsMassBind(max, curb, pay, err);
  max.value = '3500'; curb.value = '2000';
  max.listeners.input(); 
  assert.equal(pay.value, '1.5');
  assert.equal(pay.readOnly, true);
  curb.value = '';
  curb.listeners.input();
  assert.equal(pay.readOnly, false, 'без обоих полей ручной ввод разрешён');
}

// —— нормализация машины (store.js): масса задаёт тоннаж, без масс — ручной ——
{
  const v1 = sb.normalizeFleetVehicle({ plate: 'А111АА77', payloadTons: 9, stsMaxMassKg: 3500, stsCurbMassKg: 2000 });
  assert.equal(v1.payloadTons, 1.5, 'тоннаж из масс по СТС');
  assert.equal(v1.stsMaxMassKg, 3500);
  assert.equal(v1.stsCurbMassKg, 2000);
  const v2 = sb.normalizeFleetVehicle({ plate: 'А111АА77', payloadTons: 5 });
  assert.equal(v2.payloadTons, 5, 'без масс — ручной тоннаж');
  assert.equal(v2.stsMaxMassKg, null);
  const v3 = sb.normalizeFleetVehicle({ plate: 'А111АА77', payloadTons: 5, stsMaxMassKg: 2000, stsCurbMassKg: 2500 });
  assert.equal(v3.payloadTons, 5, 'некорректные массы тоннаж не меняют (ошибка показывается в форме)');
}
console.log('vehicle-sts-mass.test.mjs passed');
process.exit(0);
