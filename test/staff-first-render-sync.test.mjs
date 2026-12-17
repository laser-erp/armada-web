/**
 * Баг первого рендера staff-кабинетов (D2-подобный): сразу после входа медик/механик видели
 * «Открытые смены 0» и пустой список, хотя state уже приходил позже; помогала только F5.
 * Проверяем: перерисовка staff-экрана после синхронизации (sync:pulled:admin + scheduleAdminRerender
 * для super-scope/minor-merge), bounded-ретраи по изменению state, и что профиль/модалки не затираются.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { realBootFiles } from './real-boot-files.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const CORE = read('cabinets/tk/shared/staff/staff-cabinet-core.js');
const MEDIC = read('cabinets/tk/roles/medic/blocks/compliance/medic-compliance.js');
const MECHANIC = read('cabinets/tk/roles/mechanic/blocks/compliance/mechanic-compliance.js');
const INIT_SYNC = read('core/sync/core/scor-init-cloud-sync.js');
const PULL = read('core/sync/core/scor-pull-remote-updates.js');

/* ---------- 1. Статические якоря ---------- */
{
  assert.match(CORE, /function refreshStaffCabinetAfterSync\(\)/, 'core: перерисовка staff после синхронизации');
  assert.match(CORE, /function scheduleStaffCabinetFirstRenderRetry\(\)/, 'core: bounded-ретраи первого рендера');
  assert.match(CORE, /armadaCoreOn\('sync:pulled:admin', \(\) => \{ refreshStaffCabinetAfterSync\(\); \}\)/, 'core: подписка на sync:pulled:admin');
  assert.match(CORE, /function staffCabinetVisibleKind\(\)/, 'core: определяет видимый staff-экран');
  assert.match(CORE, /if \(staffCabinetOnProfile\(kind\)\)/, 'core: не затирает открытый профиль');
  assert.match(CORE, /if \(staffCabinetModalOpen\(\)\) return false;/, 'core: не перерисовывает под открытой модалкой');
  assert.match(CORE, /if \(k === 'mechanic'\)[\s\S]*?renderStaffMechanic\(\)[\s\S]*?else if \(k === 'medical'\)[\s\S]*?renderStaffMedical\(\)/, 'core: перерисовывает нужный кабинет');
  assert.match(MEDIC, /armadaCoreOn\('admin:opened:medical', \(\) => \{[\s\S]*?renderStaffMedical\(\);[\s\S]*?scheduleStaffCabinetFirstRenderRetry\(\);/, 'медик: после первого рендера — ретраи');
  assert.match(MECHANIC, /armadaCoreOn\('admin:opened:mechanic', \(\) => \{[\s\S]*?renderStaffMechanic\(\);[\s\S]*?scheduleStaffCabinetFirstRenderRetry\(\);/, 'механик: после первого рендера — ретраи');
  assert.match(INIT_SYNC, /function scheduleAdminRerender\(\)\{[\s\S]*?refreshStaffCabinetAfterSync\(\)[\s\S]*?renderAdminDebounced\(\)/, 'sync: scheduleAdminRerender обновляет и staff');
  // super-scope pull после логина не шлёт sync:pulled:admin, но зовёт scheduleAdminRerender → покрыт
  assert.match(PULL, /super-scope[\s\S]*?scheduleAdminRerender\(\)/, 'sync: super-scope pull зовёт scheduleAdminRerender');
  // обработчики загружены на /a
  const files = realBootFiles('/a/');
  for (const f of ['cabinets/tk/shared/staff/staff-cabinet-core.js', 'core/sync/core/scor-init-cloud-sync.js', 'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-sync-refresh.js']) {
    assert.ok(files.includes(f), `/a/: загружен ${f}`);
  }
}

/* ---------- 2. Мини-DOM для VM ---------- */
function makeClassList(initial = '') {
  const set = new Set(String(initial).split(/\s+/).filter(Boolean));
  return {
    add(...c) { c.forEach((x) => set.add(x)); },
    remove(...c) { c.forEach((x) => set.delete(x)); },
    contains(c) { return set.has(c); },
    toggle(c, force) { const on = force === undefined ? !set.has(c) : !!force; if (on) set.add(c); else set.delete(c); return on; },
  };
}
function makeEl(id, cls = '') {
  return { id, cls, hidden: false, textContent: '', className: cls, classList: makeClassList(cls), querySelectorAll: () => [], querySelector: () => null, addEventListener() {} };
}
function loadStaffCore(els, overrides = {}) {
  const timers = [];
  const doc = {
    readyState: 'complete',
    getElementById: (id) => els[id] || null,
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener() {},
  };
  const sb = {
    console, Math, JSON, Object, Array, String, Number, Date, Set, Map, RegExp, Error, Promise,
    parseInt, parseFloat, isNaN, Infinity,
    document: doc,
    $: () => null,
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; },
    clearTimeout() {},
    state: { dataEpoch: 0, shifts: [] },
    currentAdmin: null,
    ...overrides,
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(CORE, sb, { filename: 'staff-cabinet-core.js' });
  return { sb, timers };
}

/* ---------- 3. refreshStaffCabinetAfterSync: видимый экран / профиль / модалка / скрытый ---------- */
{
  const els = {
    'staff-medical': makeEl('staff-medical', 'screen staff-u show'),
    'staff-mechanic': makeEl('staff-mechanic', 'screen staff-u'),
    'staff-medical-profile': makeEl('staff-medical-profile', ''),
    'staff-mechanic-profile': makeEl('staff-mechanic-profile', ''),
    'staff-medical-mark-overlay': makeEl('staff-medical-mark-overlay', 'staff-modal-overlay'),
    'shift-tech-review-overlay': makeEl('shift-tech-review-overlay', 'shift-tech-review-overlay'),
  };
  els['staff-medical-mark-overlay'].hidden = true;
  els['shift-tech-review-overlay'].hidden = true;
  const calls = [];
  const { sb, timers } = loadStaffCore(els, {
    renderStaffMedical: () => calls.push('medical'),
    renderStaffMechanic: () => calls.push('mechanic'),
  });
  assert.equal(sb.refreshStaffCabinetAfterSync(), true, 'видимый кабинет медика — refresh принят');
  assert.equal(timers.length, 1, 'перерисовка отложена (debounce)');
  timers.shift().fn();
  assert.deepEqual(calls, ['medical'], 'медик перерисован после синхронизации');

  // механик
  els['staff-medical'].classList.remove('show');
  els['staff-mechanic'].classList.add('show');
  assert.equal(sb.refreshStaffCabinetAfterSync(), true, 'видимый кабинет механика — refresh принят');
  timers.shift().fn();
  assert.deepEqual(calls, ['medical', 'mechanic'], 'механик перерисован после синхронизации');

  // открытый профиль — не затираем
  els['staff-mechanic-profile'].classList.add('on');
  assert.equal(sb.refreshStaffCabinetAfterSync(), true, 'профиль: refresh принят, но без перерисовки');
  assert.equal(timers.length, 0, 'профиль: таймер перерисовки не ставится');
  assert.deepEqual(calls, ['medical', 'mechanic'], 'профиль не затёрт');
  els['staff-mechanic-profile'].classList.remove('on');

  // открытая модалка — не трогаем список
  els['staff-medical-mark-overlay'].hidden = false;
  assert.equal(sb.refreshStaffCabinetAfterSync(), false, 'модалка открыта — refresh отложен');
  assert.equal(timers.length, 0, 'модалка: без таймера');
  els['staff-medical-mark-overlay'].hidden = true;

  // скрытый экран
  els['staff-mechanic'].classList.remove('show');
  assert.equal(sb.refreshStaffCabinetAfterSync(), false, 'staff-экраны скрыты — refresh не нужен');
}

/* ---------- 4. Ретраи первого рендера: state пришёл позже — перерисовали без F5 ---------- */
{
  const els = {
    'staff-medical': makeEl('staff-medical', 'screen staff-u show'),
    'staff-mechanic': makeEl('staff-mechanic', 'screen staff-u'),
    'staff-medical-profile': makeEl('staff-medical-profile', ''),
    'staff-medical-mark-overlay': makeEl('staff-medical-mark-overlay', 'staff-modal-overlay'),
    'shift-tech-review-overlay': makeEl('shift-tech-review-overlay', ''),
  };
  els['staff-medical-mark-overlay'].hidden = true;
  els['shift-tech-review-overlay'].hidden = true;
  const calls = [];
  const { sb, timers } = loadStaffCore(els, {
    renderStaffMedical: () => calls.push('medical'),
    renderStaffMechanic: () => calls.push('mechanic'),
  });
  // как при логине: первый рендер с пустым state, затем state приходит (epoch + смены)
  sb.state = { dataEpoch: 0, shifts: [] };
  sb.scheduleStaffCabinetFirstRenderRetry();
  assert.equal(timers.length, 5, 'запланированы bounded-ретраи 0.5–7 с');
  const first = timers.shift();
  first.fn();
  assert.deepEqual(calls, [], 'state не изменился — лишней перерисовки нет');
  sb.state = { dataEpoch: 1000066942, shifts: [{ id: '6b9a09fb', endedAt: null }] };
  timers.shift().fn(); // второй ретрай видит изменения
  assert.equal(timers.length, 4, 'refresh добавил debounce-таймер к оставшимся ретраям');
  timers.pop().fn(); // debounce-таймер refresh (добавлен последним)
  assert.deepEqual(calls, ['medical'], 'после прихода state экран перерисован без F5');
  // последующие ретраи при том же state не дёргают перерисовку
  while (timers.length) timers.shift().fn();
  assert.deepEqual(calls, ['medical'], 'повторных перерисовок без изменений нет');
}

/* ---------- 5. scheduleAdminRerender обновляет staff (super-scope pull после логина) ---------- */
{
  const order = [];
  const sb = {
    console, Math, JSON, Object, Array, String, Number, Date, Set, Map, RegExp, Error, Promise,
    refreshStaffCabinetAfterSync: () => { order.push('staff'); },
    renderAdminDebounced: () => { order.push('admin-debounced'); },
    renderAdmin: () => { order.push('admin'); },
  };
  vm.createContext(sb);
  vm.runInContext(INIT_SYNC, sb, { filename: 'scor-init-cloud-sync.js' });
  sb.scheduleAdminRerender();
  assert.deepEqual(order, ['staff', 'admin-debounced'], 'scheduleAdminRerender обновляет staff и админку');
  // fallback без renderAdminDebounced
  const sb2 = { console, Math, JSON, Object, Array, String, Number, Date, Set, Map, RegExp, Error, Promise, refreshStaffCabinetAfterSync: () => order.push('staff2'), renderAdmin: () => order.push('admin2') };
  vm.createContext(sb2);
  vm.runInContext(INIT_SYNC, sb2, { filename: 'scor-init-cloud-sync.js' });
  sb2.scheduleAdminRerender();
  assert.deepEqual(order, ['staff', 'admin-debounced', 'staff2', 'admin2'], 'fallback renderAdmin работает');
}

console.log('staff-first-render-sync.test.mjs: ok');
