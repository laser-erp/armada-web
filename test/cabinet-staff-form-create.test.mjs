/** Телефон: объединённая форма «+ Сотрудник» — создание водителя (поля, ВУ, PIN) и сотрудника. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const STAFF = read('core/admin-cabinet-settings/admin-cabine-cabinet-submit-staff-member-form.js');
const MOBILE_FORM = read('core/admin-cabinet-settings/cab-staff-mobile-form.js');

function makeCtx(extra) {
  const els = {};
  const ctx = {
    console, Math, JSON, String, Number, Array, Object, Date, Set, Promise, RegExp, Error,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout() {},
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    window: { matchMedia: () => ({ matches: true }) },
    $: (id) => els[id] || null,
    _els: els,
    ...extra,
  };
  return vm.createContext(ctx);
}
function el(value, extra) { return { value: value === undefined ? '' : String(value), checked: false, disabled: false, textContent: '', focus() {}, click() {}, ...extra }; }

async function driverSubmit(overrides, elsValues) {
  const saved = { errors: [], persists: [], opened: [], dup: null, budgets: [] };
  const ctx = makeCtx({
    cabinetStaffEffectiveSpaceId: () => 'space-1',
    currentAdmin: { id: 'adm-1' },
    isSuperAdmin: () => false,
    cabinetStaffAddFormOpen: true,
    billingGuardCurrentAdminWithServer: async (what) => { saved.budgets.push(what); return { ok: true }; },
    resolveAdminOwner: () => ({ ownerAdminId: 'adm-1', ownerAdminName: 'Иван', spaceId: 'space-1', companyId: 'co-1', companyName: 'ООО «Армада»' }),
    currentOwnCompany: () => ({ id: 'co-1', name: 'ООО «Армада»' }),
    catalogFleetCompany: () => null,
    formatPhone: (p) => '+7' + String(p).replace(/\D/g, '').slice(-10),
    guardDriverDuplicateBeforeSave: async (cand, opts) => { saved.dup = { cand, opts }; return true; },
    uuid: () => 'drv-1',
    state: { drivers: [] },
    bumpDataEpoch() {},
    persistLocalOnly() {},
    persistAdminFleetEntityImmediate: async (kind, id) => { saved.persists.push([kind, id]); return { ok: true }; },
    openDriverCard: (id) => { saved.opened.push(id); },
    cabinetStaffShowError: (msg) => { if (msg) saved.errors.push(msg); },
    fleetApiFailureMessage: () => 'fail',
    ...overrides,
  });
  Object.assign(ctx._els, {
    'cab-staff-name': el('Петров Пётр'),
    'cab-staff-phone': el('8 999 111-22-33'),
    'cab-staff-pin': el('1234'),
    'cab-staff-drv-pct': el('35'),
    'cab-staff-drv-ex': el('', { checked: true }),
    'cab-staff-drv-lic': el('77 12 345678'),
    'cab-staff-drv-lic-at': el('01.02.2020'),
    'cab-staff-save': el('', { textContent: 'Добавить водителя' }),
    ...(elsValues || {}),
  });
  vm.runInContext(MOBILE_FORM, ctx, { filename: 'cab-staff-mobile-form.js' });
  await ctx.cabinetStaffSubmitDriverMobile();
  return { saved, ctx };
}

/* ---------- 1. водитель: поля, guard, entity persist, карточка ---------- */
{
  const { saved, ctx } = await driverSubmit({});
  assert.equal(saved.dup.cand.licenseNo, '77 12 345678', 'номер ВУ уходит в guard дублей');
  assert.equal(saved.dup.opts.companyId, 'co-1', 'авто-привязка к фирме кабинета');
  assert.deepEqual(saved.persists, [['driver', 'drv-1']], 'водитель сохраняется в entity');
  assert.deepEqual(saved.opened, ['drv-1'], 'после создания открывается карточка');
  assert.deepEqual(saved.budgets, ['add_driver'], 'тарифная проверка add_driver');
  assert.equal(saved.errors.length, 0, 'ошибок нет');
  const drv = ctx.state.drivers[0];
  assert.equal(drv.name, 'Петров Пётр', 'ФИО');
  assert.equal(drv.phone, '+79991112233', 'телефон нормализован');
  assert.equal(drv.pin, '1234', 'PIN');
  assert.equal(drv.salaryPercent, 35, 'ЗП %');
  assert.equal(drv.exchangeEnabled, true, 'биржа');
  assert.equal(drv.licenseNo, '77 12 345678', 'номер ВУ');
  assert.equal(drv.licenseIssuedAt, '01.02.2020', 'дата выдачи ВУ');
  assert.equal(drv.companyId, 'co-1', 'авто-привязка к фирме');
  assert.equal(drv.companyName, 'ООО «Армада»', 'название фирмы');
  assert.equal(drv.spaceId, 'space-1', 'кабинет водителя');
  assert.equal(drv.ownerAdminId, 'adm-1', 'владелец');
  assert.equal(ctx.cabinetStaffAddFormOpen, false, 'форма закрыта после создания');
}

/* ---------- 2. пустой PIN → приглашение; дубль → не создаём ---------- */
{
  let invited = 0;
  const ctx = makeCtx({
    cabinetStaffEffectiveSpaceId: () => 'space-1', currentAdmin: { id: 'adm-1' }, cabinetStaffAddFormOpen: true,
    billingGuardCurrentAdminWithServer: async () => ({ ok: true }),
    resolveAdminOwner: () => ({ ownerAdminId: 'adm-1', spaceId: 'space-1', companyId: 'co-1', companyName: 'ООО «Армада»' }),
    currentOwnCompany: () => ({ id: 'co-1', name: 'ООО «Армада»' }), catalogFleetCompany: () => null,
    formatPhone: (p) => String(p), guardDriverDuplicateBeforeSave: async () => true, uuid: () => 'drv-2',
    state: { drivers: [] }, bumpDataEpoch() {}, persistLocalOnly() {},
    persistAdminFleetEntityImmediate: async () => ({ ok: true }), openDriverCard() {},
    cabinetStaffShowError() {}, fleetApiFailureMessage: () => 'fail',
  });
  Object.assign(ctx._els, {
    'cab-staff-name': el('Иванов Иван'), 'cab-staff-phone': el('+79990000000'), 'cab-staff-pin': el(''),
    'cab-staff-drv-pct': el('30'), 'cab-staff-drv-ex': el(''), 'cab-staff-drv-lic': el(''), 'cab-staff-drv-lic-at': el(''),
    'cab-staff-save': el(''), 'dc-invite': el('', { click: () => { invited += 1; } }),
  });
  vm.runInContext(MOBILE_FORM, ctx, { filename: 'cab-staff-mobile-form.js' });
  await ctx.cabinetStaffSubmitDriverMobile();
  assert.equal(invited, 1, 'без PIN — сразу кнопка приглашения');
  assert.equal(ctx.state.drivers.length, 1, 'водитель без PIN создаётся');
  assert.equal(ctx.state.drivers[0].pin, undefined, 'пустой PIN не записывается');
}

{
  const ctx = makeCtx({
    cabinetStaffEffectiveSpaceId: () => 'space-1', currentAdmin: { id: 'adm-1' }, cabinetStaffAddFormOpen: true,
    billingGuardCurrentAdminWithServer: async () => ({ ok: true }),
    resolveAdminOwner: () => ({ ownerAdminId: 'adm-1', spaceId: 'space-1', companyId: 'co-1', companyName: 'ООО «Армада»' }),
    currentOwnCompany: () => ({ id: 'co-1', name: 'ООО «Армада»' }), catalogFleetCompany: () => null,
    formatPhone: (p) => String(p), guardDriverDuplicateBeforeSave: async () => false, uuid: () => 'drv-x',
    state: { drivers: [] }, persistAdminFleetEntityImmediate: async () => ({ ok: true }), openDriverCard() {},
    cabinetStaffShowError() {},
  });
  Object.assign(ctx._els, {
    'cab-staff-name': el('Дубль'), 'cab-staff-phone': el('+79990000000'), 'cab-staff-pin': el('1234'),
    'cab-staff-drv-pct': el('30'), 'cab-staff-save': el(''),
  });
  vm.runInContext(MOBILE_FORM, ctx, { filename: 'cab-staff-mobile-form.js' });
  await ctx.cabinetStaffSubmitDriverMobile();
  assert.equal(ctx.state.drivers.length, 0, 'дубль блокирует создание');
}

/* ---------- 3. сотрудник через ту же форму (механик) ---------- */
{
  const rows = [];
  const ctx = makeCtx({
    cabinetStaffEffectiveSpaceId: () => 'space-1', currentAdmin: { id: 'adm-1' }, cabinetStaffAddFormOpen: true,
    cabinetStaffShowError() {}, cabinetStaffNormalizeRole: (r) => (['mechanic', 'medical', 'accountant'].includes(r) ? r : 'logist'),
    cabinetStaffBuildDisplayName: (n) => n, formatPhone: (p) => p, cabinetStaffPhoneTaken: () => false,
    uuid: () => 'adm-new', state: { admins: [] },
    persistStaffMemberImmediate: async (row) => { rows.push(row); return { ok: true }; },
    bumpDataEpoch() {}, openCabinetSettings() {}, normalizeAdmin: (r) => r, persist() {},
  });
  Object.assign(ctx._els, {
    'cab-staff-name': el('Сидоров Сидор'), 'cab-staff-phone': el('+79991112233'), 'cab-staff-role': el('mechanic'),
    'cab-staff-direction': el(''), 'cab-staff-pin': el('4321'), 'cab-staff-login-invite': el('', { checked: false }),
    'cab-staff-save': el(''),
  });
  vm.runInContext(STAFF, ctx, { filename: 'admin-cabine-cabinet-submit-staff-member-form.js' });
  await ctx.cabinetSubmitStaffMemberForm();
  assert.equal(rows.length, 1, 'сотрудник добавлен через старый submit');
  assert.equal(rows[0].staffRole, 'mechanic', 'роль механика сохранена');
  assert.equal(rows[0].spaceId, 'space-1', 'кабинет сотрудника');
  assert.equal(rows[0].pin, '4321', 'PIN сохранён');
  assert.equal(rows[0].name, 'Сидоров Сидор', 'ФИО');
}

console.log('cabinet-staff-form-create.test.mjs: ok');
