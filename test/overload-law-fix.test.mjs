/** Сверка норм 02.11 (legal/notes/2026-11-02_перегруз_и_путевой_лист_сверка.md): (а) 5+ осей = 38 т; (б) уровень 1 без АПВГК/прим.2;
 *  (в) таблица уровня 2 по 12.21.1 в ред. 209-ФЗ; (г) процент превышения и часть статьи в окне уровня 2; подпись поля «масса без нагрузки». */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadTariffSandbox } from '../../scripts/qa-tariff-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => movedFullSource(rel); // фаза 7.4: для разделённых файлов — части + остаток
const sb = loadTariffSandbox({});
vm.runInContext(read('cabinets/shared/vehicle-sts-mass.js'), sb);
vm.runInContext(read('vehicle-podbor.js'), sb);
vm.runInContext(read('cabinets/shared/overload-warning.js'), sb);
const veh = (axles, curbKg, maxKg) => sb.normalizeFleetVehicle({ id: `v${axles}${curbKg}`, plate: 'А111АА77', bodyTypeId: 'board', stsMaxMassKg: maxKg, stsCurbMassKg: curbKg, axles });

// (а) допустимая масса одиночных: 2/3/4 оси — 18/25/32, 5 и более — 38
for (const [axles, want] of [[2, 18], [3, 25], [4, 32], [5, 38], [6, 38], [9, 38]]) {
  assert.equal(sb.orderOverloadCheck({ reqPayloadTons: 30 }, veh(axles, 10000, 20000)).maxMassTons, want, `${axles} осей → ${want} т`);
}
assert.equal(sb.orderOverloadCheck({ reqPayloadTons: 30 }, veh(1, 10000, 20000)).maxMassTons, null, '1 ось — значения нет');

// (б) окно уровня 1: «КоАП ст.12.21 ч.1: предупреждение или 500 ₽», без АПВГК / прим.2 / ДПС
{
  const info = sb.orderOverloadCheck({ reqPayloadTons: 5 }, veh(2, 4000, 7500)); // 3,5 т → перегруз, 4 + 5 = 9 ≤ 18
  assert.equal(info.level, 1);
  const html = sb.overloadWarningHtml(info, { open: true });
  assert.ok(html.includes('КоАП ст.12.21 ч.1') && html.includes('предупреждение или 500 ₽'));
  assert.ok(!/АПВГК|автофиксац|автоматическ|ДПС|прим\.\s*2/i.test(html), 'нет утверждений про АПВГК/ДПС/прим.2');
  assert.ok(!html.includes('300 000'));
}

// (в) таблица уровня 2 по тексту 12.21.1 (209-ФЗ)
{
  const info = sb.orderOverloadCheck({ reqPayloadTons: 17 }, veh(2, 4000, 7500)); // 4 + 17 = 21 > 18 (+16,7 % → ч.4)
  assert.equal(info.level, 2);
  const html = sb.overloadWarningHtml(info, { open: true });
  for (const part of ['300 000 / 450 000 / 600 000 ₽', 'ч.4 / ч.5 / ч.6', '&gt;10–20% / &gt;20–50% / &gt;50%', '7 500 ₽', '600 000 / 600 000 ₽', 'ч.11', 'ч.12', 'ч.13']) assert.ok(html.includes(part), `уровень 2: ${part}`);
  assert.match(html, /ч\.2-3 утратили силу \(209-ФЗ\)/);
  assert.match(html, /Прим\.2: при автофиксации не наступает ответственность по ч\.1 ст\.12\.21\.1 \(габариты до 10 см\)/, 'прим.2 — к ч.1 ст.12.21.1 (габариты)');
  assert.ok(!/Прим\.2: ч\.1 не применяется при автофиксации/.test(html), 'старая неверная формулировка убрана');
  assert.ok(html.includes('f727c535f35518ba16c7d51b782a5f6ed67b76a3'), 'ссылка на 12.21.1');
}

// (г) процент превышения и часть статьи: допустимая 18 т (2 оси), G = 4 т. До 10 % включительно — уровень 1 (решение Евгения 02.11), больше — уровень 2
for (const [cargo, pct, level, clause] of [
  [14.5, 2.8, 1, /до 10 % включительно.*утратили силу/],   // 18,5 → +2,8 %
  [15.8, 10, 1, /до 10 % включительно.*утратили силу/],     // 19,8 → ровно +10,0 %
  [15.9, 10.6, 2, /ч\.4 — 300 000/],                        // 19,9 → +10,6 %
  [17.5, 19.4, 2, /ч\.4 — 300 000/],                        // 21,5 → +19,4 %
  [18.5, 25, 2, /ч\.5 — 450 000/],                          // 22,5 → +25 %
  [23, 50, 2, /ч\.5 — 450 000/],                            // 27 → +50 % ровно: ч.5 (>20 %, ≤50 %)
  [23.5, 52.8, 2, /ч\.6 — 600 000/],                        // 27,5 → +52,8 %
]) {
  const info = sb.orderOverloadCheck({ reqPayloadTons: cargo }, veh(2, 4000, 7500));
  assert.equal(info.level, level, `груз ${cargo}: уровень`);
  assert.equal(Math.round(info.exceedPct * 10) / 10, pct, `процент для груза ${cargo}`);
  assert.match(info.fineClause, clause, `часть статьи для ${pct} %`);
  const html = sb.overloadWarningHtml(info, { open: true });
  if (level === 1) {
    assert.ok(html.includes(`Превышение допустимой массы на ${String(pct).replace('.', ',')} % — тяжеловесное ТС; штрафа по ст.12.21.1 нет (ч.2–3 утратили силу).`), `в окне уровня 1: ${pct} %`);
    assert.ok(!html.includes('300 000'), 'до 10 %: без таблицы 300–600 тыс.');
  } else {
    assert.ok(html.includes(`Превышение допустимой массы на ${String(pct).replace('.', ',')} %`), `в окне: ${pct} %`);
  }
}
// блокировка: до 10 % — как уровень 1 (свой парк по настройке кабинета, по умолчанию запрет); больше 10 % — запрет всем
assert.ok(sb.overloadAssignGuard({ reqPayloadTons: 14.5 }, veh(2, 4000, 7500)).ok === false, 'до 10 %: свой парк при настройке «запрещать» — запрет, как у уровня 1');
assert.ok(sb.overloadAssignGuard({ reqPayloadTons: 15.9 }, veh(2, 4000, 7500)).ok === false, '10,6 % — запрет');
assert.equal(sb.overloadPartnerGuard({ reqPayloadTons: 14.5 }, veh(2, 4000, 7500)).ok, true, 'партнёр до 10 % — предупреждение, не запрет');
assert.equal(sb.overloadPartnerGuard({ reqPayloadTons: 15.9 }, veh(2, 4000, 7500)).ok, false, 'партнёр 10,6 % — запрет');

// подпись поля «масса без нагрузки» во всех формах и текстах ошибок
const LBL = 'Масса без нагрузки (в снаряжённом состоянии), кг — СТС п. G / ЭПТС';
for (const rel of ['cabinets/tk/roles/logist/blocks/fleet-assign/logist-fleet-vehicle-card.js', 'cabinets/owner-driver/blocks/owner-driver-cabinet-part07-vehicle.js', 'cabinets/tk/shared/catalogs/catalog-form-html.js']) {
  assert.ok(read(rel).includes(LBL), `${rel}: подпись поля`);
  assert.ok(!/Масса без нагрузки, кг \(СТС/.test(read(rel)), `${rel}: старой подписи нет`);
}
assert.equal(sb.vehicleStsMassCalc('2000', '3500').error, 'Масса без нагрузки (в снаряжённом состоянии) должна быть меньше разрешённой максимальной массы');
assert.equal(sb.vehicleStsMassCalc('3500', '').error, 'Укажите обе массы: разрешённую максимальную и без нагрузки (в снаряжённом состоянии)');
console.log('overload-law-fix.test.mjs passed');
process.exit(0);
