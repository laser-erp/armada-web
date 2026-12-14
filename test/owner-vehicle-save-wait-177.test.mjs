// БАГИ №177: «Сохранить машину» до прихода данных кабинета — не окно «нажмите ещё раз», а ожидание и сохранение само.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(path.join(WP, 'cabinets/owner-driver/blocks/owner-driver-cabinet-part08.js'), 'utf8');

function el(id, extra = {}) {
  return { id, value: '', checked: false, disabled: false, textContent: 'Сохранить машину', dataset: {}, type: 'text', ...extra };
}

function sandbox() {
  const els = { 'od-veh-save': el('od-veh-save'), 'od-veh-plate': el('od-veh-plate'), 'od-veh-l': el('od-veh-l') };
  const form = { querySelectorAll: (q) => (q.includes('data-load-method') ? [] : [els['od-veh-plate'], els['od-veh-l']]), querySelector: () => null };
  const sb = {
    alerts: [], ready: false, saves: [], now: 0,
    $: (id) => (id === 'od-veh-specs' ? form : els[id] || null),
    document: form, console,
    setTimeout: (fn) => { sb.queue.push(fn); return 1; },
    queue: [], els,
  };
  sb.alert = (m) => sb.alerts.push(m);
  sb.Date = { now: () => sb.now };
  sb.ownerDriverOwnCompany = () => (sb.ready ? { id: 'co' } : null);
  sb.ownerDriverSpaceId = () => (sb.ready ? 'sp' : null);
  vm.createContext(sb);
  vm.runInContext(SRC, sb);
  sb.ownerDriverSaveVehicleSpecs = (vi) => { sb.saves.push({ vi, plate: els['od-veh-plate'].value }); };
  return sb;
}
const step = (sb) => { const q = sb.queue.splice(0); q.forEach((f) => f()); };

test('№177: данных нет — кнопка ждёт, без окна; пришли — сохраняет сама с введённым номером', () => {
  const sb = sandbox();
  sb.els['od-veh-plate'].value = 'В412КМ178';
  sb.ownerDriverWaitCabinetData(sb.els['od-veh-save'], () => sb.ownerDriverSaveVehicleSpecs(-1));
  assert.equal(sb.els['od-veh-save'].disabled, true);
  assert.match(sb.els['od-veh-save'].textContent, /Загружаю данные/);
  sb.now = 1000; step(sb);
  assert.equal(sb.saves.length, 0);
  assert.equal(sb.alerts.length, 0);
  // данные пришли, экран перерисовался: поле пустое — значение вернётся из запомненного
  sb.ready = true; sb.els['od-veh-plate'].value = ''; sb.now = 1500; step(sb);
  assert.deepEqual(sb.saves.map((x) => x.plate), ['В412КМ178']);
  assert.equal(sb.els['od-veh-save'].disabled, false);
  assert.equal(sb.els['od-veh-save'].textContent, 'Сохранить машину');
});

test('№177: повторное нажатие во время ожидания не ставит второе сохранение', () => {
  const sb = sandbox();
  const run = () => sb.ownerDriverSaveVehicleSpecs(-1);
  sb.ownerDriverWaitCabinetData(sb.els['od-veh-save'], run);
  sb.ownerDriverWaitCabinetData(sb.els['od-veh-save'], run);
  sb.ready = true; step(sb);
  assert.equal(sb.saves.length, 1);
});

test('№177: данные не пришли за 20 с — понятное окно, кнопка снова доступна', () => {
  const sb = sandbox();
  sb.ownerDriverWaitCabinetData(sb.els['od-veh-save'], () => sb.ownerDriverSaveVehicleSpecs(-1));
  sb.now = 20001; step(sb);
  assert.equal(sb.saves.length, 0);
  assert.match(sb.alerts[0], /Не удалось загрузить данные кабинета/);
  assert.equal(sb.els['od-veh-save'].disabled, false);
});

test('№177: данные пришли, а формы на экране больше нет — не сохраняем, понятное окно', () => {
  const sb = sandbox();
  sb.ownerDriverWaitCabinetData(sb.els['od-veh-save'], () => sb.ownerDriverSaveVehicleSpecs(-1));
  delete sb.els['od-veh-plate'];
  sb.ready = true; step(sb);
  assert.equal(sb.saves.length, 0);
  assert.match(sb.alerts[0] || '', /экран обновился/);
});

test('№180: ключ госномера частника совпадает с серверным (пробелы, латиница)', () => {
  const sb = sandbox();
  assert.equal(sb.ownerDriverPlateKey('М277НО 198'), sb.ownerDriverPlateKey('m277ho198'));
});
