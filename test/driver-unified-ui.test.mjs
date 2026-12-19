/**
 * Кабинет водителя /v в едином стиле Варианта 1 (task-36).
 * Проверяем:
 *  - статику: отдельный redesign-driver-unified.css (тёмно-зелёная шапка, карточки 14/#E2E2DE на #F3F3F1,
 *    красный акцент #E01F26, Onest, нижнее меню 5 пунктов, ПК-раскладка ≥900px с колонкой 1120),
 *    подключение в index.html / boot-loader.js / sw.js;
 *  - что слой только презентационный: не переписывает бизнес-функции (showEto/showOrders и т.д.),
 *    не делает fetch/localStorage/alert, не добавляет своих обработчиков смены/ЕТО;
 *  - чистые сборки шапки/карточек/чек-листа ЕТО на реальных данных staging (Наволоцкий, О 535 МВ 198,
 *    одометр 279030, «Не заправлялся», ГУР/ОЖ/масло «Максимум», освещение «Исправно»).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');
const CSS = read('redesign-driver-unified.css');
const BLOCK = read('cabinets/driver-employee/blocks/driver-unified-ui.js');
const INDEX = read('index.html');
const BOOT = read('boot-loader.js');
const SW = read('sw.js');
const HELPER_REL = 'cabinets/driver-employee/blocks/driver-unified-ui.js';

function loadBlock() {
  const sb = {
    console, setTimeout, clearTimeout, JSON, Math, Date, Object, Array, String, Number, Set, Map, RegExp, Error, isFinite, isNaN,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame(fn) { fn(); },
    document: {
      readyState: 'loading',
      addEventListener() {}, removeEventListener() {},
      documentElement: { classList: { add() {}, remove() {}, contains() { return false; } } },
      getElementById() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement() { return { setAttribute() {}, innerHTML: '', style: {}, querySelectorAll() { return []; }, appendChild() {}, insertBefore() {} }; },
    },
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(BLOCK, sb, { filename: HELPER_REL });
  return sb;
}

/* ---------- 1. Статика CSS ---------- */
test('CSS: тёмно-зелёная шапка, Onest, красный акцент, карточки 14/#E2E2DE на #F3F3F1', () => {
  assert.match(CSS, /html\.drv-ui #driver/, 'стили включаются классом html.drv-ui на #driver');
  assert.match(CSS, /Onest/, 'шрифт Onest');
  assert.match(CSS, /#E01F26/i, 'красный акцент #E01F26');
  assert.match(CSS, /#F3F3F1/i, 'фон #F3F3F1');
  assert.match(CSS, /#E2E2DE/i, 'рамка карточек #E2E2DE');
  assert.match(CSS, /radial-gradient\(circle,rgba\(224,31,38,\.24\)/, 'красное свечение шапки как в макете');
  assert.match(CSS, /linear-gradient\(160deg,#172E23 0%,#13271D 52%,#0D1F18 100%\)/, 'тёмно-зелёная шапка #172E23→#0D1F18');
  assert.match(CSS, /border-radius:14px/, 'карточки radius 14');
  assert.match(CSS, /\.drv-uni-logo/, 'лого-плитка в шапке');
});

test('CSS: нижнее меню 5 пунктов и ПК-раскладка ≥900px с колонкой 1120', () => {
  assert.match(CSS, /grid-template-columns:repeat\(5,1fr\)/, 'нижнее меню 5 равных вкладок');
  assert.match(CSS, /\.driver-tabbar button\.on::before/, 'активная вкладка с красным индикатором');
  assert.match(CSS, /@media \(min-width:900px\)/, 'ПК-раскладка с 900px');
  assert.match(CSS, /max-width:1120px/, 'центрированная колонка 1120 как в v-08');
  assert.match(CSS, /grid-template-columns:minmax\(0,1\.32fr\) minmax\(0,1fr\)/, 'сетка Главной на ПК 2 колонки');
  assert.match(CSS, /html\.drv-ui #driver #driver-home-summary\{[\s\S]*?grid-template-columns:repeat\(4,1fr\)/, '4 карточки-статистики в ряд на ПК');
  assert.match(CSS, /\.driver-panel\{[\s\S]*?position:static/, 'панели на ПК в потоке, а не растянутый телефон');
  assert.match(CSS, /\.driver-tabbar,[\s\S]*?order:2/, 'вкладки в тёмной шапке на ПК');
});

test('CSS: экраны и состояния — единые чипы/кнопки/поля, ЕТО, заявки, история, профиль', () => {
  for (const sel of [
    '#driver-home-summary', '.drv-uni-eto-card', '.drv-uni-recent-card', '.drv-uni-orow',
    '.drv-uni-chk-row', '.drv-uni-eto-result', '.drv-uni-eto-status', '.eto-light-row',
    '.drv-order-card', '.drv-closed-chip', '.drv-closed-row', '.drv-cal', '.drv-hist-day',
    '.drv-profile-stats', '.epd-sign-card', '.drv-pay-row', '.drv-uni-phead', '.drv-uni-note',
  ]) {
    assert.ok(CSS.includes(sel), `оформлен ${sel}`);
  }
  assert.match(CSS, /\.driver-panel \.form-topbar\{display:none\}/, 'старый «← Назад» заменён заголовком экрана');
  assert.match(CSS, /html\.drv-ui #driver button\.primary\{[\s\S]*?E01F26|background:var\(--drv-accent\)/, 'primary — красная');
  assert.match(CSS, /html\.drv-ui #driver button\.secondary\{[\s\S]*?background:#fff/, 'secondary — белая с рамкой');
  assert.match(CSS, /#driver \.driver-tabbar,[\s\S]*?position:absolute;left:0;right:0;bottom:0/, 'мобильное меню снизу');
});

/* ---------- 2. Подключение ---------- */
test('index.html: подключён redesign-driver-unified.css после общего каркаса', () => {
  assert.match(INDEX, /<link rel="stylesheet" href="\/redesign-driver-unified\.css\?v=[^"]+" \/>/, 'CSS подключён');
  const base = INDEX.indexOf('/redesign-cabinet-unified.css');
  const drv = INDEX.indexOf('/redesign-driver-unified.css');
  assert.ok(base >= 0 && drv > base, 'идёт после redesign-cabinet-unified.css (Onest/токены уже определены)');
});

test('boot-loader.js: блок driver-unified-ui.js грузится в /v последним среди блоков водителя', () => {
  assert.match(BOOT, /'cabinets\/driver-employee\/blocks\/driver-unified-ui\.js'/, 'блок в списке DRIVER_EMPLOYEE');
  const a = BOOT.indexOf("'cabinets/driver-employee/blocks/driver-sync-refresh.js'");
  const b = BOOT.indexOf("'cabinets/driver-employee/blocks/driver-unified-ui.js'");
  assert.ok(a >= 0 && b > a, 'после driver-sync-refresh.js (последним)');
  assert.match(BOOT, /function injectDriverEmployeeBeforeDriver/, 'вставляется перед driver.js');
});

test('sw.js: CSS в SHELL', () => {
  assert.match(SW, /'\.\/redesign-driver-unified\.css'/, 'redesign-driver-unified.css в SHELL');
});

/* ---------- 3. Слой только презентационный ---------- */
test('блок не переписывает бизнес-логику и не пишет данные', () => {
  assert.doesNotMatch(BLOCK, /\bfetch\s*\(/, 'никаких сетевых запросов');
  assert.doesNotMatch(BLOCK, /localStorage|sessionStorage/, 'никаких записей в хранилище');
  assert.doesNotMatch(BLOCK, /\balert\s*\(|\bconfirm\s*\(|\bprompt\s*\(/, 'никаких модальных окон');
  assert.doesNotMatch(BLOCK, /function\s+(openShift|closeShift|doLoginDriverPin|enterAsDriver|beginDepart|acceptArrive|acceptDepart|submitLights|submitNumber|openDriverPanel|hideDriverPanels|renderDriverHome|updateDriverChrome|renderEtoPanel|showOrders|showEto|showCabinet|showShifts)\b/,
    'не объявляет заново функции смены/ЕТО/заказов/кабинета');
  for (const notFn of ['function renderInput', 'function driverOrderCardHtml', 'function driverClosedOrdersHtml', 'function doLoginDriverPin']) {
    assert.ok(!BLOCK.includes(notFn), `не дублирует ${notFn}`);
  }
  // новые кнопки — только вызовы существующих обработчиков
  assert.match(BLOCK, /typeof showEto === 'function'\) showEto\(\)/, '«Открыть ЕТО» → showEto()');
  assert.match(BLOCK, /typeof showOrders === 'function'\) showOrders\(\)/, '«Все заявки» → showOrders()');
});

/* ---------- 4. Чистые сборки ---------- */
test('шапка: «На линии»/«ЕТО пройден»/авто + мета-чипы', () => {
  const sb = loadBlock();
  const meta = sb.drvUniMetaHtml({ plate: 'О 535 МВ 198', hasShift: true, etoDone: true });
  assert.match(meta, /О 535 МВ 198/);
  assert.match(meta, /ЕТО пройден/);
  assert.match(meta, /drv-uni-meta-chip ok/);
  assert.match(meta, /Смена открыта/);
  const wait = sb.drvUniMetaHtml({ plate: 'О 535 МВ 198', hasShift: true, etoDone: false });
  assert.match(wait, /ЕТО не пройден/);
  assert.match(wait, /drv-uni-meta-chip wait/);
  const closed = sb.drvUniMetaHtml({ plate: '', hasShift: false, etoDone: false });
  assert.match(closed, /Смена закрыта/);
  assert.doesNotMatch(closed, /ЕТО пройден/);
  const closedWithOldPlate = sb.drvUniMetaHtml({ plate: 'О 535 МВ 198', hasShift: false, etoDone: false });
  assert.match(closedWithOldPlate, /Смена закрыта/);
  assert.doesNotMatch(closedWithOldPlate, /О 535 МВ 198/, 'у закрытой смены старая плашка авто не показывается');
  const needAdm = sb.drvUniMetaHtml({ plate: 'О 535 МВ 198', hasShift: true, etoDone: true, admitted: false });
  assert.match(needAdm, /Нужен допуск/);
  assert.match(needAdm, /drv-uni-meta-chip wait/);
  const admittedMeta = sb.drvUniMetaHtml({ plate: 'О 535 МВ 198', hasShift: true, etoDone: true, admitted: true });
  assert.doesNotMatch(admittedMeta, /Нужен допуск/);
});

test('статус-чип шапки: На линии / Закройте смену / ЕТО / скрыт', () => {
  const sb = loadBlock();
  const st = (o) => JSON.parse(JSON.stringify(sb.drvUniShiftChipState(o)));
  assert.deepEqual(st({ hasShift: true, etoDone: true }), { hidden: false, text: 'На линии', cls: 'ok' });
  assert.deepEqual(st({ hasShift: true, etoDone: false, etoStep: 'Проверка освещения' }), { hidden: false, text: 'Проверка освещения', cls: 'wait' });
  assert.deepEqual(st({ hasShift: true, etoDone: true, admitted: false }), { hidden: false, text: 'Допуск', cls: 'wait' });
  assert.deepEqual(st({ hasShift: true, etoDone: true, needClose: true }), { hidden: false, text: 'Закройте смену', cls: 'warn' });
  assert.deepEqual(st({ hasShift: false }), { hidden: true, text: '', cls: '' });
});

test('Главная: карточка ЕТО (пройден / не пройден / смена закрыта)', () => {
  const sb = loadBlock();
  const done = sb.drvUniEtoCardHtml({ hasShift: true, etoDone: true, admitted: true, plate: 'О 535 МВ 198', odo: 279030 });
  assert.match(done, /ЕТО на сегодня пройден/);
  assert.match(done, /О 535 МВ 198 · одометр 279030/);
  assert.match(done, /Допущен на линию/);
  assert.match(done, /data-drv-uni-eto="1"/);
  const notAdmitted = sb.drvUniEtoCardHtml({ hasShift: true, etoDone: true, admitted: false, plate: 'О 535 МВ 198', odo: 279030 });
  assert.match(notAdmitted, /Ожидает допуска/);
  assert.doesNotMatch(notAdmitted, /Допущен на линию/);
  const notDone = sb.drvUniEtoCardHtml({ hasShift: true, etoDone: false, plate: 'О 535 МВ 198' });
  assert.match(notDone, /ЕТО не пройден/);
  assert.match(notDone, /Нужно пройти ЕТО/);
  const noShift = sb.drvUniEtoCardHtml({ hasShift: false, etoDone: false });
  assert.match(noShift, /Смена закрыта/);
  assert.match(noShift, /Откройте смену, чтобы работать с заказами и пройти ЕТО/);
  assert.doesNotMatch(noShift, /data-drv-uni-eto/);
});

test('Главная: «Мои заявки» — закрытые №17/№16 с маршрутом, временем и км', () => {
  const sb = loadBlock();
  const orders = [
    { id: 'o17', sequentialNumber: 17, startOdometer: 285481, endOdometer: 285543, closedAt: '2026-12-16T13:48:00.000Z', vehiclePlate: 'М277НО 198' },
    { id: 'o16', sequentialNumber: 16, startOdometer: 285400, endOdometer: 285446, closedAt: '2026-12-15T14:12:00.000Z', vehiclePlate: 'М277НО 198' },
  ];
  const html = sb.drvUniRecentCardHtml(orders);
  assert.match(html, /Мои заявки/);
  assert.match(html, /Все заявки/);
  assert.match(html, /data-drv-uni-order="o17"/);
  assert.match(html, /data-drv-uni-order="o16"/);
  assert.match(html, /№17/);
  assert.match(html, /№16/);
  assert.match(html, /62 км/);
  assert.match(html, /46 км/);
  assert.match(html, /Закрыт/);
  assert.match(sb.drvUniRecentCardHtml([]), /Закрытых заявок пока нет/);
});

test('Главная: подсказка зависит от состояния смены/ЕТО', () => {
  const sb = loadBlock();
  assert.match(sb.drvUniHomeNoteHtml({ hasShift: true, etoDone: true }), /ЕТО на сегодня пройден — можно работать с заказами или закрыть смену/);
  assert.match(sb.drvUniHomeNoteHtml({ hasShift: true, etoDone: false }), /Сейчас нужно пройти ЕТО/);
  assert.match(sb.drvUniHomeNoteHtml({ hasShift: true, etoDone: true, needClose: true }), /нажмите «Закрыть смену»/);
  assert.match(sb.drvUniHomeNoteHtml({ hasShift: true, etoDone: true, admitted: false }), /нужен допуск — отметку ставит медик или механик/);
  assert.equal(sb.drvUniHomeNoteHtml({ hasShift: false, etoDone: false }), '');
});

test('ЕТО: чек-лист «Что проверено» на реальных данных staging', () => {
  const sb = loadBlock();
  const shift = {
    id: 's1', vehiclePlate: 'О 535 МВ 198', odometer: 279030, etoRefueled: false, fuelLiters: 0,
    gur: 'Максимум', coolant: 'Максимум', oil: 'Максимум',
    light: { lowBeam: 'Да', brake: 'Да', turn: 'Да' },
  };
  const rows = sb.drvUniEtoRows(shift);
  assert.deepEqual(JSON.parse(JSON.stringify(rows.map((r) => [r.t, r.v]))), [
    ['Одометр на стоянке', '279030'],
    ['Топливо', 'Не заправлялся'],
    ['Жидкость ГУР', 'Максимум'],
    ['Уровень ОЖ', 'Максимум'],
    ['Освещение', 'Исправно'],
    ['Масло в ДВС', 'Максимум'],
  ]);
  assert.equal(sb.drvUniEtoRows(shift)[4].sub, 'ближний свет · стоп-сигналы · поворотники');
  const list = sb.drvUniEtoChecklistHtml(shift);
  assert.match(list, /Что проверено/);
  assert.match(list, /Результаты осмотра за сегодня/);
  assert.match(list, /Одометр на стоянке/);
  assert.match(list, /Не заправлялся/);
  assert.match(list, /Исправно/);
  // «Нет» в освещении → «Не исправно»
  const bad = sb.drvUniEtoRows({ ...shift, light: { lowBeam: 'Да', brake: 'Нет', turn: 'Да' } });
  assert.equal(bad.find((r) => r.t === 'Освещение').v, 'Не исправно');
  // «Заправлялся» с литрами
  const refuel = sb.drvUniEtoRows({ ...shift, etoRefueled: true, fuelLiters: 40 });
  assert.equal(refuel.find((r) => r.t === 'Топливо').v, 'Заправлялся · 40 л');
  assert.equal(sb.drvUniEtoRows({ gur: 'Минимум' }).length, 1, 'без одометра/топлива показывается только заполненное');
});

test('ЕТО: итоговая карточка (допуск/смена) и статус мастера', () => {
  const sb = loadBlock();
  const shift = { id: 's1', vehiclePlate: 'О 535 МВ 198', odometer: 279030, etoRefueled: false, gur: 'Максимум', coolant: 'Максимум', oil: 'Максимум', light: { lowBeam: 'Да', brake: 'Да', turn: 'Да' }, lineAdmitted: true };
  const sum = sb.drvUniEtoSummaryHtml(shift);
  assert.match(sum, /id="drv-uni-eto-summary"/);
  assert.match(sum, /ЕТО на сегодня пройден/);
  assert.match(sum, /О 535 МВ 198 · одометр 279030/);
  assert.match(sum, /Допущен на линию/);
  assert.match(sum, /Смена открыта/);
  assert.match(sum, /Что проверено/);
  const notAdm = sb.drvUniEtoSummaryHtml({ ...shift, lineAdmitted: false });
  assert.match(notAdm, /Ожидает допуска/);
  assert.doesNotMatch(notAdm, /Допущен на линию/);
  assert.doesNotMatch(notAdm, /механика/);
  const st = sb.drvUniEtoStatusHtml(shift);
  assert.match(st, /Смена открыта, авто О 535 МВ 198\. Одометр ЕТО: 279030/);
  assert.match(st, /drv-uni-eto-status/);
});

test('иконки вкладок: 5 пунктов нижнего меню (Главная, ЕТО, Заявки, История, Профиль)', () => {
  const sb = loadBlock();
  for (const name of ['home', 'shield', 'list', 'clock', 'user', 'car', 'check', 'chevron', 'info']) {
    assert.match(sb.drvUniIcon(name), /^<svg class="drv-uni-ic" viewBox="0 0 24 24"/, `иконка ${name}`);
  }
  assert.equal(sb.drvUniIcon('nope'), '');
  const src = BLOCK;
  for (const id of ['btn-home', 'btn-eto', 'btn-orders', 'btn-shifts', 'btn-cabinet']) {
    assert.ok(src.includes(`'${id}'`), `иконка для ${id}`);
  }
});
