/**
 * 17.12 (task-49): обучение (тур) — цель каждого шага должна быть видна:
 *  - скрытая/отсутствующая цель ведёт к fallback-разделу (например, #cust-price-preview → «Условия и цена»);
 *  - к цели прокручиваем scrollIntoView({block:'center'}) и подсвечиваем .onboard-highlight;
 *  - тултип не перекрывает цель и не уезжает за экран (на 1440 и 390);
 *  - после «Готово»/«Пропустить» подсветка/оверлей/тултип снимаются.
 * Плюс статические проверки шагов /z, /a, /v и CSS подсветки.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const onboarding = readFileSync(path.join(root, 'onboarding.js'), 'utf8');
const posSrc = readFileSync(path.join(root, 'core/onboarding/onb-position-tooltip.js'), 'utf8');
const suffixSrc = readFileSync(path.join(root, 'core/onboarding/onb-user-suffix.js'), 'utf8')
  + readFileSync(path.join(root, 'core/onboarding/onb-tour-positioning.js'), 'utf8');
const css = readFileSync(path.join(root, 'styles.css'), 'utf8');

// ---------- статика: шаги и CSS ----------
assert.match(onboarding, /#cust-price-preview/, 'шаг «Расчёт цены» ищет #cust-price-preview');
assert.match(onboarding, /cust-form-block\[data-cust-step="terms"\]/, 'fallback шага цены — раздел «Условия и цена»');
assert.match(onboarding, /cust-price-preview[\s\S]{0,500}cust-form-block\[data-cust-step="terms"\]/, 'цена → fallback на «Условия и цена»');
assert.match(onboarding, /title:'Мои заявки'[\s\S]{0,700}cust-link-row\[data-cust-goto="orders"\]/, 'шаг «Мои заявки» ведёт к видимой ссылке «Мои заявки»');
assert.match(onboarding, /admin-nav-settings/, 'шаг «Настройки кабинета» на телефоне ведёт к пункту меню');
assert.match(onboarding, /park-list-row/, 'fallback шага «ЭТрН на карточке» на телефоне — строка заказа');
assert.match(posSrc, /scrollIntoView\(\{block:'center'/, 'прокрутка к цели с block:center');
assert.match(posSrc, /onboard-highlight/, 'подсветка цели');
assert.match(posSrc, /onboard-elevate/, 'подъём цели над оверлеем (сайдбар/топбар)');
assert.match(posSrc, /function onbFitTarget/, 'доводка: цель и тултип в кадре без перекрытия');
assert.match(suffixSrc, /function onbIsVisible/, 'проверка видимости цели');
assert.match(suffixSrc, /onbStepCandidates/, 'кандидаты target + fallback');
assert.match(suffixSrc, /function resolveTarget[\s\S]{0,700}onbIsVisible/, 'resolveTarget выбирает первый видимый кандидат');
assert.match(css, /\.onboard-highlight\{[\s\S]{0,400}outline:3px solid var\(--accent/, 'заметная обводка подсветки');
assert.match(css, /\.onboard-highlight\{[\s\S]{0,500}!important/, 'подсветка перебивает тени карточек (!important)');
assert.match(css, /\.onboard-elevate\{z-index:10001!important\}/, 'поднятый контейнер выше оверлея');

// ---------- мини-DOM для поведения ----------
function makeClassList(el) {
  const set = new Set();
  return {
    add(...c) { c.forEach((x) => x && set.add(x)); el._syncClass(); },
    remove(...c) { c.forEach((x) => set.delete(x)); el._syncClass(); },
    toggle(c, force) { const on = force === undefined ? !set.has(c) : !!force; if (on) set.add(c); else set.delete(c); el._syncClass(); return on; },
    contains(c) { return set.has(c); },
    _set: set,
  };
}
function matches(el, sel) {
  sel = String(sel || '').trim();
  if (!sel) return false;
  if (sel === '[hidden]') return !!el.hidden;
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  // составной селектор вида "#terms .x" / ".a .b" — упрощённо: последний сегмент
  if (/\s/.test(sel)) {
    const parts = sel.split(/\s+/);
    if (!matches(el, parts[parts.length - 1])) return false;
    let p = el.parentElement;
    for (let i = parts.length - 2; i >= 0; i--) {
      while (p && !matches(p, parts[i])) p = p.parentElement;
      if (!p) return false;
      p = p.parentElement;
    }
    return true;
  }
  return false;
}
function makeEl(id, rect, opts = {}) {
  const el = {
    id: id || '', _className: opts.className || '', hidden: !!opts.hidden, style: {}, dataset: {}, attrs: {},
    children: [], parentElement: null, isConnected: true, _rect: { x: 0, y: 0, width: 0, height: 0, ...(rect || {}) },
    _cs: { display: 'block', visibility: 'visible', opacity: '1', zIndex: 'auto', transform: 'none', position: 'static', filter: 'none', perspective: 'none', overflowY: 'visible', ...(opts.cs || {}) },
    _display: opts.display || 'block',
    scrollCalls: [], scrollTop: 0, scrollHeight: opts.scrollHeight || 0, clientHeight: opts.clientHeight || 0, offsetWidth: opts.offsetWidth || 0, offsetHeight: opts.offsetHeight || 0,
    _tooltipHtml: '',
    _syncClass() { el._className = [...el.classList._set].join(' '); },
    get className() { return el._className; },
    set className(v) {
      el._className = String(v || '');
      if (el.classList && el.classList._set) { el.classList._set.clear(); el._className.split(/\s+/).filter(Boolean).forEach((c) => el.classList._set.add(c)); }
    },
    get innerHTML() { return el._tooltipHtml; },
    set innerHTML(v) { el._tooltipHtml = String(v || ''); },
    getBoundingClientRect() {
      if (el.id === 'tooltip') {
        const top = parseFloat(el.style.top) || 0;
        const left = parseFloat(el.style.left) || 0;
        const width = el.offsetWidth || 360;
        const height = el.offsetHeight || 200;
        return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height };
      }
      const r = el._rect;
      return { x: r.x, y: r.y, left: r.x, top: r.y, width: r.width, height: r.height, right: r.x + r.width, bottom: r.y + r.height };
    },
    scrollIntoView(arg) {
      el.scrollCalls.push(arg || true);
      if (el._onScrollIntoView) el._onScrollIntoView(arg);
      else { el._rect.y = arg && arg.block === 'start' ? 0 : Math.max(0, Math.round((844 - el._rect.height) / 2)); }
    },
    querySelector(sel) {
      if (el.id === 'tooltip') {
        el._btns = el._btns || {};
        if (!el._btns[sel]) el._btns[sel] = makeEl('btn', { x: 0, y: 0, width: 100, height: 36 });
        return el._btns[sel];
      }
      return null;
    },
    querySelectorAll() { return []; },
    addEventListener() {}, removeEventListener() {}, setAttribute(k, v) { el.attrs[k] = v; },
    remove() { el.isConnected = false; if (el.parentElement) el.parentElement.children = el.parentElement.children.filter((c) => c !== el); },
    closest(sel) { let p = el; while (p) { if (matches(p, sel)) return p; p = p.parentElement; } return null; },
    appendChild(c) { c.parentElement = el; el.children.push(c); c.isConnected = true; return c; },
    insertBefore(c, before) { c.parentElement = el; const i = el.children.indexOf(before); el.children.splice(i < 0 ? el.children.length : i, 0, c); return c; },
  };
  el.classList = makeClassList(el);
  // класс из опций — после classList
  if (opts.className) el.className = opts.className;
  return el;
}

function loadSandbox({ mobile = false, width = 1440, height = 900 } = {}) {
  const body = makeEl('body');
  const docEl = makeEl('html'); docEl.parentElement = null; body.parentElement = docEl;
  const scrollBox = makeEl('scroll', null, { scrollHeight: 0, clientHeight: height, cs: { overflowY: 'visible', position: 'relative' } });
  const stack = makeEl('stack', null, { cs: { zIndex: '16', position: 'relative' } });
  scrollBox.appendChild(stack);
  body.appendChild(scrollBox);
  const mk = (id, rect, opts = {}) => { const e = makeEl(id, rect, opts); (opts.parent || stack).appendChild(e); return e; };
  // видимые цели / скрытые цели / fallback
  const cargo = mk('cargo', { x: 252, y: 175, width: 780, height: 474 });
  const terms = mk('terms', { x: 252, y: 900, width: 780, height: 533 });
  const submit = mk('submit', { x: 275, y: 1400, width: 734, height: 44 });
  const price = mk('cust-price-preview', { x: 0, y: 0, width: 0, height: 0 }, { hidden: true, display: 'none', cs: { display: 'none' } });
  const list = mk('cust-orders-list', { x: 0, y: 0, width: 0, height: 0 }, { hidden: true, display: 'none', cs: { display: 'none' } });
  const link = mk('orders-link', { x: 1061, y: 592, width: 342, height: 48 });
  const byId = { cargo, terms, submit, 'cust-price-preview': price, 'cust-orders-list': list };
  const all = [body, docEl, scrollBox, stack, cargo, terms, submit, price, list, link];
  const listeners = {};
  const sandbox = {
    console, Date, JSON, Math, Object, String, Number, Array, RegExp, Error, Promise, parseFloat, parseInt, isNaN,
    URLSearchParams,
    location: { search: '', pathname: '/z/' },
    navigator: { onLine: true, userAgent: 'node' },
    localStorage: { _m: new Map(), getItem(k) { return this._m.has(k) ? this._m.get(k) : null; }, setItem(k, v) { this._m.set(k, String(v)); }, removeItem(k) { this._m.delete(k); } },
    setTimeout: (fn, ms) => setTimeout(fn, Math.min(Number(ms) || 0, 30)),
    clearTimeout: (t) => clearTimeout(t),
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0),
    cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: (el) => (el && el._cs) || { display: 'block', visibility: 'visible', opacity: '1', zIndex: 'auto', transform: 'none', position: 'static', filter: 'none', perspective: 'none', overflowY: 'visible' },
    document: {
      body, documentElement: docEl,
      getElementById: (id) => byId[id] || (all.find((e) => e.id === id) || null),
      querySelector(sel) {
        if (sel === '#terms') return terms;
        if (sel === '.onboard-highlight') return all.find((e) => e.classList.contains('onboard-highlight')) || null;
        if (sel === '.onboard-tooltip') return body.children.find((c) => c.id === 'tooltip') || null;
        if (sel === '.onboard-overlay') return body.children.find((c) => c.classList && c.classList.contains('onboard-overlay')) || null;
        if (sel === '.onboard-elevate') return all.find((e) => e.classList.contains('onboard-elevate')) || null;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '.onboard-highlight') return all.filter((e) => e.classList.contains('onboard-highlight'));
        if (sel === '.onboard-elevate') return all.filter((e) => e.classList.contains('onboard-elevate'));
        if (sel === '.onboard-tooltip') return body.children.filter((c) => c.id === 'tooltip');
        if (sel === '.onboard-overlay') return body.children.filter((c) => c.classList && c.classList.contains('onboard-overlay'));
        return [];
      },
      createElement(tag) {
        if (tag === 'div') {
          // tooltip/overlay создаются без id; распознаём по className в момент присвоения
          const e = makeEl('', { x: 0, y: 0, width: 0, height: 0 }, { offsetWidth: 360, offsetHeight: 220 });
          e.style = { left: '', right: '', top: '', bottom: '', maxWidth: '', transform: '' };
          Object.defineProperty(e, 'className', {
            get() { return e._className; },
            set(v) {
              e._className = String(v || '');
              if (e.classList && e.classList._set) { e.classList._set.clear(); e._className.split(/\s+/).filter(Boolean).forEach((c) => e.classList._set.add(c)); }
              if (/onboard-tooltip/.test(e._className)) { e.id = 'tooltip'; e.offsetWidth = mobile ? (width - 32) : 360; e.offsetHeight = 220; }
              if (/onboard-overlay/.test(e._className)) e.id = 'overlay';
            },
          });
          e.setAttribute = () => {};
          all.push(e);
          return e;
        }
        return makeEl('', { x: 0, y: 0, width: 0, height: 0 });
      },
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.innerWidth = width; sandbox.innerHeight = height;
  sandbox.addEventListener = (n, fn) => { (listeners[n] = listeners[n] || []).push(fn); };
  sandbox.removeEventListener = (n, fn) => { listeners[n] = (listeners[n] || []).filter((x) => x !== fn); };
  sandbox.matchMedia = (q) => ({ matches: mobile && /max-width/.test(String(q)) });
  sandbox.scrollBy = (x, dy) => {
    // мок окна: прокрутка сдвигает все цели вверх на dy
    scrollBox.scrollTop += (dy || 0);
    const tg = sandbox._targets;
    if (tg) for (const k of ['cargo', 'terms', 'submit', 'price', 'link']) {
      if (tg[k] && tg[k]._rect) tg[k]._rect.y = Math.max(0, tg[k]._rect.y - (dy || 0));
    }
  };
  sandbox._targets = { cargo, terms, submit, price, list, link, scrollBox, stack, body, all };
  return sandbox;
}

function stepsFor(sb) {
  const { price, cargo } = sb._targets;
  return [
    { title: 'Груз', body: '<p>Груз</p>', target: 'cargo', placement: 'bottom' },
    { title: 'Расчёт цены', body: '<p>Цена</p>', target: 'cust-price-preview', fallback: ['#terms'], placement: 'bottom' },
    { title: 'Отправка заявки', body: '<p>Отправка</p>', target: 'submit', fallback: ['#terms'], placement: 'top' },
  ];
}

async function runSandboxScenario({ mobile = false, width = 1440, height = 900 } = {}) {
  const sb = loadSandbox({ mobile, width, height });
  const src = movedFullSource('onboarding.js');
  vm.createContext(sb);
  vm.runInContext(src, sb, { filename: 'onboarding.cabinet.js' });
  // мок-цель «расчёт цены» после выбора транспорта: показываем её (проверим оба состояния)
  const t = sb._targets;
  return { sb, t };
}

// --- Сценарий 1: 1440, скрытая цена → fallback на «Условия и цена», прокрутка и подсветка ---
{
  const sb = loadSandbox({ mobile: false, width: 1440, height: 900 });
  vm.createContext(sb); vm.runInContext(movedFullSource('onboarding.js'), sb, { filename: 'onboarding.cabinet.js' });
  const t = sb._targets;
  // выставляем rect'ы как в реальном кабинете (терms ниже экрана)
  t.terms._rect = { x: 252, y: 900, width: 780, height: 533 };
  t.cargo._rect = { x: 252, y: 175, width: 780, height: 474 };
  t.submit._rect = { x: 275, y: 1400, width: 734, height: 44 };
  const step = { title: 'Расчёт цены', body: '<p>Здесь появится минимальная цена</p>', target: 'cust-price-preview', fallback: ['#terms'], placement: 'bottom' };
  assert.equal(sb.resolveTarget(step), t.terms, 'скрытая цель → fallback-раздел');
  sb.startTour('test', [step], { force: true });
  await new Promise((r) => setTimeout(r, 120));
  assert.ok(t.terms.classList.contains('onboard-highlight'), 'fallback-раздел подсвечен');
  assert.ok(!t.price.classList.contains('onboard-highlight'), 'скрытая цель не подсвечивается');
  assert.ok(t.terms.scrollCalls.some((c) => c && c.block === 'center'), 'scrollIntoView({block:"center"}) вызван для fallback');
  const tip = sb.document.querySelector('.onboard-tooltip');
  assert.ok(tip, 'тултип создан');
  const tr = tip.getBoundingClientRect(), hr = t.terms.getBoundingClientRect();
  assert.ok(tr.left >= 0 && tr.top >= 0 && tr.right <= 1440 && tr.bottom <= 900, 'тултип в пределах 1440×900');
  const overlap = !(tr.right + 4 < hr.left || tr.left - 4 > hr.right || tr.bottom + 4 < hr.top || tr.top - 4 > hr.bottom);
  assert.equal(overlap, false, `тултип не перекрывает раздел (tip ${JSON.stringify(tr)}, target ${JSON.stringify(hr)})`);
  assert.equal(sb.document.querySelectorAll('.onboard-highlight').length, 1, 'подсвечен ровно один элемент');
  sb.endTour();
  assert.equal(sb.document.querySelectorAll('.onboard-highlight').length, 0, 'после закрытия подсветка снята');
  assert.equal(sb.document.querySelectorAll('.onboard-elevate').length, 0, 'после закрытия подъём снят');
  assert.equal(!!sb.document.querySelector('.onboard-tooltip'), false, 'тултип удалён после закрытия');
  assert.equal(!!sb.document.querySelector('.onboard-overlay'), false, 'оверлей удалён после закрытия');
  assert.equal(sb.document.body.classList.contains('onboard-active'), false, 'onboard-active снят');
}

// --- Сценарий 2: 390, скрытая цена → раздел/шапка «Условия и цена», тултип не перекрывает, всё в кадре ---
{
  const sb = loadSandbox({ mobile: true, width: 390, height: 844 });
  vm.createContext(sb); vm.runInContext(movedFullSource('onboarding.js'), sb, { filename: 'onboarding.cabinet.js' });
  const t = sb._targets;
  t.terms._rect = { x: 12, y: 3455, width: 366, height: 533 };
  // мок прокрутки: центрируем цель в scroll-контейнере
  const parent = t.terms.parentElement;
  const orig = t.terms.scrollIntoView.bind(t.terms);
  t.terms.scrollIntoView = (arg) => { t.terms.scrollCalls.push(arg || true); t.terms._rect.y = Math.max(0, Math.round((844 - t.terms._rect.height) / 2)); };
  const step = { title: 'Расчёт цены', body: '<p>Здесь появится минимальная цена</p>', target: 'cust-price-preview', fallback: ['#terms'], placement: 'bottom' };
  sb.startTour('test', [step], { force: true });
  await new Promise((r) => setTimeout(r, 150));
  assert.ok(t.terms.classList.contains('onboard-highlight'), 'на 390 подсвечен fallback-раздел (или его шапка)');
  assert.ok(t.terms.scrollCalls.some((c) => c && c.block === 'center'), 'на 390 scrollIntoView block:center вызван');
  const tip = sb.document.querySelector('.onboard-tooltip');
  assert.ok(tip, 'тултип создан');
  const tr = tip.getBoundingClientRect(), hr = t.terms.getBoundingClientRect();
  assert.ok(tr.left >= 0 && tr.right <= 390 && tr.top >= 0 && tr.bottom <= 844, 'тултип в пределах 390×844');
  const overlap = !(tr.right + 4 < hr.left || tr.left - 4 > hr.right || tr.bottom + 4 < hr.top || tr.top - 4 > hr.bottom);
  assert.equal(overlap, false, `тултип не перекрывает цель на 390 (tip ${JSON.stringify(tr)}, target ${JSON.stringify(hr)})`);
  sb.endTour();
  assert.equal(sb.document.querySelectorAll('.onboard-highlight').length, 0, 'после закрытия подсветка снята (390)');
}

// --- Сценарий 3: видимая цель (#cust-price-preview) — подсвечивается именно она, а не fallback ---
{
  const sb = loadSandbox({ mobile: false, width: 1440, height: 900 });
  vm.createContext(sb); vm.runInContext(movedFullSource('onboarding.js'), sb, { filename: 'onboarding.cabinet.js' });
  const t = sb._targets;
  t.price.hidden = false; t.price._cs.display = 'block';
  t.price._rect = { x: 275, y: 900, width: 734, height: 83 };
  t.price._onScrollIntoView = () => { t.price._rect.y = Math.round((900 - 83) / 2); };
  const step = { title: 'Расчёт цены', body: '<p>Цена</p>', target: 'cust-price-preview', fallback: ['#terms'], placement: 'bottom' };
  assert.equal(sb.resolveTarget(step), t.price, 'видимая цель приоритетнее fallback');
  sb.startTour('test', [step], { force: true });
  await new Promise((r) => setTimeout(r, 120));
  assert.ok(t.price.classList.contains('onboard-highlight'), 'подсвечена видимая цена');
  assert.ok(!t.terms.classList.contains('onboard-highlight'), 'fallback не подсвечен, когда цель видима');
  assert.ok(t.price.scrollCalls.some((c) => c && c.block === 'center'), 'цена прокручена в кадр');
  sb.endTour();
}

// --- Сценарий 4: «Назад» и «Пропустить» (кнопки рендерятся; скрытые шаги skipIf пропускаются) ---
{
  const sb = loadSandbox({ mobile: false, width: 1440, height: 900 });
  vm.createContext(sb); vm.runInContext(movedFullSource('onboarding.js'), sb, { filename: 'onboarding.cabinet.js' });
  const t = sb._targets;
  t.cargo._rect = { x: 252, y: 175, width: 780, height: 474 };
  t.submit._rect = { x: 275, y: 1400, width: 734, height: 44 };
  const steps = [
    { title: 'Первый', body: '<p>1</p>', target: 'cargo', placement: 'bottom' },
    { title: 'Пропустить этот', body: '<p>skip</p>', target: 'cargo', skipIf: () => true },
    { title: 'Отправка', body: '<p>3</p>', target: 'submit', placement: 'top' },
  ];
  sb.startTour('test', steps, { force: true });
  await new Promise((r) => setTimeout(r, 100));
  let tip = sb.document.querySelector('.onboard-tooltip');
  assert.match(tip.innerHTML, /Первый/, 'первый шаг отрисован');
  assert.doesNotMatch(tip.innerHTML, /onboard-prev/, 'на первом шаге кнопка «Назад» не показывается');
  // клик «Далее» → skipIf-шаг пропущен → сразу «Отправка»
  tip.querySelector('.onboard-next').onclick();
  await new Promise((r) => setTimeout(r, 130));
  tip = sb.document.querySelector('.onboard-tooltip');
  assert.match(tip.innerHTML, /Отправка/, 'skipIf-шаг пропущен, показан следующий');
  assert.match(tip.innerHTML, /Готово/, 'на последнем шаге кнопка «Готово»');
  assert.match(tip.innerHTML, /onboard-prev/, 'на последнем шаге есть кнопка «Назад»');
  assert.ok(t.submit.classList.contains('onboard-highlight'), 'подсвечена цель последнего шага');
  // «Назад» → «Первый»
  tip.querySelector('.onboard-prev').onclick();
  await new Promise((r) => setTimeout(r, 130));
  tip = sb.document.querySelector('.onboard-tooltip');
  assert.match(tip.innerHTML, /Первый/, '«Назад» вернул на первый шаг');
  assert.ok(t.cargo.classList.contains('onboard-highlight'), 'подсветка переехала на цель первого шага');
  // «Пропустить» → всё снято
  tip.querySelector('.onboard-skip').onclick();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(!!sb.document.querySelector('.onboard-tooltip'), false, '«Пропустить» удалил тултип');
  assert.equal(sb.document.querySelectorAll('.onboard-highlight').length, 0, '«Пропустить» снял подсветку');
  assert.equal(sb.document.body.classList.contains('onboard-active'), false, '«Пропустить» снял onboard-active');
}

// --- Сценарий 5: цель в stacking-контейнере (сайдбар/топбар) поднимается над оверлеем ---
{
  const sb = loadSandbox({ mobile: false, width: 1440, height: 900 });
  vm.createContext(sb); vm.runInContext(movedFullSource('onboarding.js'), sb, { filename: 'onboarding.cabinet.js' });
  const t = sb._targets;
  const side = makeEl('admin-sidebar', { x: 0, y: 0, width: 220, height: 900 }, { cs: { zIndex: '12', position: 'relative' } });
  const nav = makeEl('nav', { x: 12, y: 112, width: 195, height: 665 });
  side.appendChild(nav);
  sb.document.body.appendChild(side);
  t.all.push(side, nav);
  const origGet = sb.document.getElementById;
  sb.document.getElementById = (id) => (id === 'nav' ? nav : origGet(id));
  sb.startTour('test', [{ title: 'Разделы', body: '<p>nav</p>', target: 'nav', placement: 'right' }], { force: true });
  await new Promise((r) => setTimeout(r, 120));
  assert.ok(nav.classList.contains('onboard-highlight'), 'цель в сайдбаре подсвечена');
  assert.ok(side.classList.contains('onboard-elevate'), 'сайдбар поднят над оверлеем (.onboard-elevate)');
  sb.endTour();
  assert.ok(!side.classList.contains('onboard-elevate'), 'после закрытия подъём снят');
}

console.log('onboarding-tour-target.test.mjs: passed');
