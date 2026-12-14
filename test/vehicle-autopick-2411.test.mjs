/** Автоподбор ТС по грузу — примеры из ТЗ Евгения 23.11 (docs/ТЗ/АВТОПОДБОР_ТС_ПО_ГРУЗУ.md). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = vm.createContext({});
for (const f of ['core/vehicle-autopick/vap-classes.js', 'core/vehicle-autopick/vap-pick.js', 'core/vehicle-autopick/vap-presets.js', 'core/vehicle-autopick/vap-questions.js', 'core/vehicle-autopick/vap-to-order.js']) vm.runInContext(readFileSync(path.join(root, f), 'utf8'), sb);
const pick = (c) => { sb.__c = c; return vm.runInContext('vapPick(__c)', sb); };
const ids = (r) => r.byBody.map((c) => c.id).join(',');

// «1.2 т и 3 паллеты → Газель 1.5 т, не пятитонник»
let r = pick({ weightKg: 1200, packaging: 'pallets', pallets: { euro: 3 } });
assert.equal(r.best.id, 'cmf15');
assert.ok(!ids(r).includes('dump'), 'самосвал под паллеты — никогда');

// холод → только рефрижератор
r = pick({ weightKg: 4000, packaging: 'pallets', pallets: { euro: 8 }, temp: 'cold' });
assert.equal(r.best.id, 'ref5');
assert.ok(r.byBody.every((c) => c.body === 'reefer'));

// плюсовой режим → реф или изотерма
r = pick({ weightKg: 2500, packaging: 'boxes', volumeM3: 10, temp: 'plus' });
assert.ok(r.byBody.every((c) => c.temp));

// сыпучий → только самосвал; 35 т → разбить на 2 тонара
r = pick({ weightKg: 15000, packaging: 'bulk', loading: 'self' });
assert.equal(r.best.id, 'dump20');
r = pick({ weightKg: 35000, packaging: 'bulk', loading: 'self' });
assert.equal(r.best, null);
assert.equal(r.split.count, 2);
assert.equal(r.split.cls.id, 'dump30');

// верхняя погрузка → без ЦМФ/промтоварных/изотерм/рефов
r = pick({ weightKg: 4000, packaging: 'pallets', pallets: { euro: 6 }, loading: 'top' });
assert.ok(!r.byBody.some((c) => /^(cmf|prom|iso|ref)/.test(c.id)));
assert.ok(r.warnings.some((w) => /растентовка/.test(w)));

// негабарит по высоте → трал
r = pick({ weightKg: 8000, packaging: 'machinery', maxL: 6, maxW: 2.5, maxH: 3.1 });
assert.equal(r.best.id, 'tral40');

// трубы 12 м, 15 т → открытая, шаланда + коники и ремни
r = pick({ weightKg: 15000, packaging: 'long', longKind: 'трубы', maxL: 12, maxW: 1, maxH: 1 });
assert.equal(r.best.id, 'shal20');
assert.ok(r.warnings.some((w) => /коники/.test(w)));

// 20 т, 33 паллеты → еврофура и предупреждение по осям
r = pick({ weightKg: 20000, packaging: 'pallets', pallets: { euro: 33 } });
assert.equal(r.best.id, 'tent20');
assert.ok(r.warnings.some((w) => /осям/.test(w)));

// финские паллеты занимают больше места: 14 финских = 17,5 евро → не влезает в 5-тонник (15)
r = pick({ weightKg: 4500, packaging: 'pallets', pallets: { fin: 14 } });
assert.ok(r.best.t >= 10);

// гидроборт — только кузова, где он бывает
r = pick({ weightKg: 1000, packaging: 'boxes', volumeM3: 6, loading: 'tailLift' });
assert.ok(r.byBody.every((c) => c.tailLift));

// наливной — не в автоподборе
r = pick({ weightKg: 10000, packaging: 'liquid' });
assert.equal(r.ok, false);
assert.match(r.error, /цистерна/);
// манипулятор — только когда на точке нет крана
r = pick({ weightKg: 3000, packaging: 'bigbag', volumeM3: 6, loading: 'top' });
assert.ok(!r.byBody.some((c) => c.crane));
r = pick({ weightKg: 3000, packaging: 'bigbag', volumeM3: 6, loading: 'top', needCrane: true });
assert.equal(r.best.id, 'kmu5');
// боковая погрузка: первым — открытый бортовой; шаланда под мелкий груз не предлагается
r = pick({ weightKg: 1200, packaging: 'pallets', pallets: { euro: 3 }, loading: 'side' });
assert.equal(r.best.id, 'board15');
assert.ok(!r.byBody.some((c) => c.id === 'shal20'));
// каблук: мелкий груз — каблук, а не Газель; 1 т или 2 паллеты — уже Газель
r = pick({ weightKg: 400, packaging: 'boxes', volumeM3: 2 });
assert.equal(r.best.id, 'kab07');
r = pick({ weightKg: 500, packaging: 'pallets', pallets: { euro: 2 } });
assert.notEqual(r.best.id, 'kab07');
r = pick({ weightKg: 1000, packaging: 'boxes', volumeM3: 2 });
assert.notEqual(r.best.id, 'kab07');
// заказчик не знает вес и объём: типовые грузы, запас 20%, предупреждение
sb.__i = [{ id: 'flat1', qty: 1 }];
let g = vm.runInContext('vapCargoFromPresets(__i)', sb);
assert.equal(g.weightKg, 800); assert.equal(g.volumeM3, 12); assert.equal(g.approx, true);
r = pick(g);
assert.ok(r.best.t >= 1.5 && r.best.t <= 5, 'однушка — Газель или трёхтонник');
assert.ok(r.warnings.some((w) => /ориентировочно/.test(w)));
sb.__i = [{ id: 'brickpal', qty: 4 }, { id: 'cement', qty: 20 }];
g = vm.runInContext('vapCargoFromPresets(__i)', sb);
assert.equal(g.weightKg, 6200); assert.equal(g.pallets.euro, 4); assert.equal(g.packaging, 'pallets');
r = pick(g);
assert.ok(r.best.t >= 10, '4 поддона кирпича и цемент (~7,4 т с запасом) — десятитонник');
// наводящие вопросы: ответы → груз → машина
const walk = (answers) => { sb.__a = answers; return vm.runInContext('vapQuestionNext(__a)', sb); };
const cargoOf = (answers) => { sb.__a = answers; return vm.runInContext('vapCargoFromAnswers(__a)', sb); };
assert.equal(walk([]).id, 'what');
assert.equal(walk([{ q: 'what', a: 'move' }]).id, 'rooms');
assert.equal(walk([{ q: 'what', a: 'move' }, { q: 'rooms', a: 'flat2' }]).id, 'heavy');
assert.equal(walk([{ q: 'what', a: 'move' }, { q: 'rooms', a: 'flat2' }, { q: 'heavy', a: 'none' }]), null);
assert.equal(walk([{ q: 'what', a: 'build' }, { q: 'buildWhat', a: 'cement' }]).id, 'qtyBags');
// 6 средних паллет, погрузчика нет → гидроборт
let ans = [{ q: 'what', a: 'pallets' }, { q: 'qtyPal', a: '8' }, { q: 'palSize', a: 'euro' }, { q: 'palWeight', a: '300' }];
assert.equal(walk(ans).id, 'crane');
ans.push({ q: 'crane', a: 'load' });
assert.equal(walk(ans).id, 'craneNeed', 'на выгрузке нечем — что нужно?');
ans.push({ q: 'craneNeed', a: 'lift' });
assert.equal(walk(ans), null);
r = pick(cargoOf(ans));
assert.ok(r.best.tailLift && r.best.pallets >= 8);
ans[3] = { q: 'palWeight', a: '600' };
r = pick(cargoOf(ans));
assert.equal(r.best.t, 5, '8 средних паллет (до 4,8 т) — пятитонник, не десятитонник');
// продукты на паллетах с холодом → реф
ans = [{ q: 'what', a: 'food' }, { q: 'qtyPal', a: '4' }, { q: 'palSize', a: 'euro' }, { q: 'palWeight', a: '600' }, { q: 'cold', a: 'cold' }, { q: 'crane', a: 'both' }];
assert.equal(walk(ans), null);
r = pick(cargoOf(ans));
assert.equal(r.best.body, 'reefer');
// мебель по одной: холодильник + диван → каблук не годится (диван 2,2 м), Газель годится
ans = [{ q: 'what', a: 'things' }, { q: 'thingsWhat', a: 'fridge' }, { q: 'thingsWhat', a: 'sofa' }];
assert.equal(walk(ans).id, 'thingsWhat');
ans.push({ q: 'thingsWhat', a: 'done' });
assert.equal(walk(ans), null);
r = pick(cargoOf(ans));
assert.ok(r.best.t >= 1.5);
// погрузчик не спрашиваем для коробок и переезда; спрашиваем для кирпича
assert.equal(walk([{ q: 'what', a: 'boxes' }, { q: 'qtyBoxes', a: '30' }, { q: 'boxSize', a: 'm' }]), null);
assert.equal(walk([{ q: 'what', a: 'build' }, { q: 'buildWhat', a: 'cement' }, { q: 'qtyBags', a: '30' }]), null);
assert.equal(walk([{ q: 'what', a: 'build' }, { q: 'buildWhat', a: 'brickpal' }, { q: 'qtyPal', a: '4' }]).id, 'crane');
r = pick({ weightKg: 3000, packaging: 'pallets', pallets: { euro: 6 } });
assert.ok(!r.best.temp, 'без холода первой — обычная машина');
const firstTemp = r.byBody.findIndex((c) => c.temp);
assert.ok(firstTemp > 0 && r.byBody.slice(firstTemp).every((c) => c.temp), 'реф и изотерма — в конце списка');
// 16 финских паллет = 20 евро — в 5-тонник (15) не входят
r = pick(cargoOf([{ q: 'what', a: 'pallets' }, { q: 'qtyPal', a: '16' }, { q: 'palSize', a: 'fin' }, { q: 'palWeight', a: '300' }, { q: 'crane', a: 'both' }]));
assert.ok(r.best.pallets >= 20);
// каждый класс записывается в заявку кодом из кабинета заказчика
const known = ['tent', 'container', 'van', 'metal', 'reefer', 'isotherm', 'board', 'shalanda', 'dump', 'platform', 'manipulator'];
assert.ok(vm.runInContext('VAP_CLASSES.every(c=>!!VAP_CUST_TYPE[c.id])', sb), 'у каждого класса есть код заказчика');
assert.ok(vm.runInContext('Object.values(VAP_CUST_TYPE)', sb).every((x) => known.includes(x)));
sb.__c = { weightKg: 4800, packaging: 'pallets', pallets: { euro: 8 }, loading: 'tailLift', approx: true };
const f = vm.runInContext("vapOrderFields(VAP_CLASSES.find(c=>c.id==='prom5'), __c)", sb);
assert.equal(f.vehicleTypeIds[0], 'van'); assert.equal(f.reqPayloadTons, 5); assert.equal(f.cargoPlaces, 8);
assert.equal(f.loadingMethods[0], 'tail_lift'); assert.equal(f.cargoPackaging, 'pallets'); assert.equal(f.vehicleAutopick.approx, true);
console.log('vehicle-autopick-2411: OK');
