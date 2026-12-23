/**
 * P0 17.12.2026 (инцидент staging 00:18): migrateSpaces создал новые space для ВСЕХ админов
 * и переписал им spaceId, когда супер-режим применил частичный payload (/admin/super/spaces/:id/state
 * или /admin/super/hub) через applyPayload: state.spaces сузился до среза/стал пустым, а state.admins
 * остался полным (mergeAdminAuthFromRemote добавляет remote к локальным) → migrateSpaces не нашёл
 * spaceId админов в state.spaces и создал dup-пространства; заказы/компании остались на старых spaceId.
 *
 * Проверяем:
 * 1) migrateSpaces: админ с spaceId вне state.spaces → новый space НЕ создаётся, spaceId не меняется;
 * 2) migrateSpaces: legacy-админ без spaceId → space создаётся (как раньше); space с adminId — привязка без дубля;
 * 3) супер-хаб (hub) / супер-срез кабинета (space) не затирают spaces/admins/companies/orders и не создают space;
 * 4) initCloudSync в супер-режиме (superScope) не применяет hub/space-срез через applyPayload и не запускает dup-миграцию.
 *
 * Запуск: node --test web-preview/test/super-mode-migrate-guard.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { jsonResponse, loadOrderSaveSandbox } from './order-save-409-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const SPACES = () => [
  {
    id: 'sp-armada',
    name: 'ООО «Армада»',
    inn: '7802655283',
    adminId: 'admin-super',
    adminName: 'Наволоцкий Е.Н.',
    ownCompanyId: 'co-armada',
    portalSlug: 'pb713867e',
    createdAt: '2026-08-04T21:05:41.499Z',
  },
  {
    id: 'sp-nech',
    name: 'ИП Нечаев А.С.',
    inn: '510207541831',
    adminId: 'adm-nech',
    adminName: 'Нечаев А.С.',
    ownCompanyId: 'co-nech',
    portalSlug: 'p75621937',
    createdAt: '2026-08-04T21:05:41.546Z',
  },
  {
    id: 'sp-mbn',
    name: 'ООО "МБН МАРКЕТ ГРУПП"',
    inn: '4703157066',
    adminId: 'adm-alisa',
    adminName: 'Алиса',
    ownCompanyId: 'co-mbn',
    portalSlug: 'pdc816846',
    createdAt: '2026-09-01T20:39:50.108Z',
  },
  {
    id: 'sp-owner',
    name: 'ИП ТЕСТ QA Собственник',
    inn: '7716547460',
    adminId: 'adm-owner',
    adminName: 'ТЕСТ QA Собственник',
    ownCompanyId: 'co-owner',
    portalSlug: 'demo-owner',
    createdAt: '2026-10-21T20:56:07.830Z',
  },
];

const ADMINS = () => [
  { id: 'admin-super', name: 'Наволоцкий Е.Н.', isSuper: true, spaceId: 'sp-armada', phone: '+79650731418', loginBy: 'phone' },
  { id: 'adm-nech', name: 'Нечаев А.С.', spaceId: 'sp-nech', phone: '+79315437830', loginBy: 'phone' },
  { id: 'adm-alisa', name: 'Алиса', spaceId: 'sp-mbn', phone: '+79219518282', loginBy: 'phone' },
  { id: 'adm-owner', name: 'ТЕСТ QA Собственник', spaceId: 'sp-owner', phone: '+79151015010', loginBy: 'phone' },
  { id: 'adm-mech', name: 'ТЕСТ QA Механик', spaceId: 'sp-armada', phone: '+79000007711', loginBy: 'phone', staffRole: 'mechanic' },
  { id: 'adm-med', name: 'ТЕСТ QA Медик', spaceId: 'sp-armada', phone: '+79000007712', loginBy: 'phone', staffRole: 'medical' },
];

const COMPANIES = () => [
  { id: 'co-armada', name: 'ООО «Армада»', spaceId: 'sp-armada', roles: ['own'], inn: '7802655283' },
  { id: 'co-artdekor', name: 'ООО «АртДекор»', spaceId: 'sp-armada', roles: ['customer'], inn: '7814717600' },
  { id: 'co-nech', name: 'ИП Нечаев А.С.', spaceId: 'sp-nech', roles: ['own'], inn: '510207541831' },
  { id: 'co-mbn', name: 'ООО "МБН МАРКЕТ ГРУПП"', spaceId: 'sp-mbn', roles: ['own'], inn: '4703157066' },
  { id: 'co-owner', name: 'ИП ТЕСТ QA Собственник', spaceId: 'sp-owner', roles: ['own'], inn: '7716547460' },
];

const ORDERS = () => [
  {
    id: 'o-1', spaceId: 'sp-armada', ownCompanyId: 'co-armada', sequentialNumber: 1,
    customer: 'ООО «АртДекор»', status: 'new', driverName: 'Наволоцкий Е.Н.', vehiclePlate: 'О535МВ 198',
    loadingAddress: 'СПб, склад', unloadingAddress: 'СПб, объект', createdAt: '2026-12-16T09:00:00Z',
  },
  {
    id: 'o-16', spaceId: 'sp-armada', ownCompanyId: 'co-armada', sequentialNumber: 16,
    customer: 'ООО «АртДекор»', status: 'closed', driverName: 'Наволоцкий Е.Н.', vehiclePlate: 'О535МВ 198',
    loadingAddress: 'СПб, склад', unloadingAddress: 'СПб, объект', createdAt: '2026-12-15T09:00:00Z',
  },
  {
    id: 'o-17', spaceId: 'sp-armada', ownCompanyId: 'co-armada', sequentialNumber: 17,
    customer: 'ООО «АртДекор»', status: 'closed', driverName: 'Наволоцкий Е.Н.', vehiclePlate: 'О535МВ 198',
    loadingAddress: 'СПб, склад', unloadingAddress: 'СПб, объект', createdAt: '2026-12-16T09:00:00Z',
  },
];

const SHIFTS = () => [
  { id: 'sh-1', spaceId: 'sp-armada', ownCompanyId: 'co-armada', driverId: 'd-1', driverName: 'Наволоцкий Е.Н.', vehiclePlate: 'О535МВ 198', startedAt: '2026-12-17T00:04:00Z', orders: [] },
  { id: 'sh-old', spaceId: 'sp-armada', ownCompanyId: 'co-armada', driverId: 'd-1', driverName: 'Наволоцкий Е.Н.', vehiclePlate: 'О535МВ 198', startedAt: '2026-09-19T10:14:00Z', endedAt: '2026-12-16T21:04:00Z', orders: [] },
];

const DRIVERS = () => [
  { id: 'd-1', name: 'Наволоцкий Е.Н.', spaceId: 'sp-armada', companyId: 'co-armada', companyName: 'ООО «Армада»', phone: '+79650730002' },
  { id: 'd-2', name: 'Нечаев А.С.', spaceId: 'sp-nech', companyId: 'co-nech', companyName: 'ИП Нечаев А.С.', phone: '+79315437830' },
];

const VEHICLES = () => [
  { id: 'v-1', plate: 'О535МВ 198', spaceId: 'sp-armada', companyId: 'co-armada', companyName: 'ООО «Армада»', bodyTypeId: 'tent' },
  { id: 'v-2', plate: 'М277НО 198', spaceId: 'sp-armada', companyId: 'co-armada', companyName: 'ООО «Армада»', bodyTypeId: 'tent' },
];

/** Полное «нормальное» состояние клиента до входа в супер-режим (4 space, 6 админов, 3 заказа). */
function seedFullState(sb) {
  sb.state.spaces = SPACES();
  sb.state.admins = ADMINS();
  sb.state.companies = COMPANIES();
  sb.state.orders = ORDERS();
  sb.state.shifts = SHIFTS();
  sb.state.drivers = DRIVERS();
  sb.state.vehicles = VEHICLES();
  sb.state.customers = [{ name: 'ООО «АртДекор»', spaceId: 'sp-armada' }];
  sb.state.dataEpoch = 1000065800;
  sb.state.seq = 19;
  sb.state.settings = sb.state.settings || {};
}

/** Как в super-hub-slim-no-push.test.mjs: супер-сессия (щит+PIN уже включён). */
function setSuperAdmin(sb, filter = 'all') {
  vm.runInContext(
    `currentAdmin={id:'admin-super', name:'Наволоцкий Е.Н.', isSuper:true, spaceId:'sp-armada'};
     ensureArmadaApiToken=async()=>({});
     armadaApiTokenRole=()=>'admin';
     armadaAdminIsSuperSession=()=>true;
     armadaApiJsonHeaders=()=>({'Content-Type':'application/json'});
     navigator.onLine=true;`,
    sb,
  );
  sb.state.adminOwnerFilter = filter;
}

/** super-state-sync (части + остаток) грузится после store-стека, как в boot-loader (boot-tk). */
function loadSuperStateSync(sb) {
  for (const rel of [
    'core/super-state-sync/sss-armada-super-session-active.js',
    'core/super-state-sync/sss-armada-super-load-globals.js',
    'core/super-state-sync/sss-armada-super-fetch-order-full-from-api.js',
    'super-state-sync.js',
  ]) {
    vm.runInContext(readFileSync(path.join(WP, rel), 'utf8'), sb, { filename: rel });
  }
}

function makeSandbox(fetchImpl) {
  const sb = loadOrderSaveSandbox(fetchImpl);
  loadSuperStateSync(sb);
  // части, нужные для тестов ensure-space / super-elevate (в песочнице store-стека их нет)
  for (const rel of [
    'core/admin-cabinet-theme/admin-cabine-cabinet-theme-space-id.js',
    'core/admin-super-elevate/ase-super-capable-admin.js',
  ]) {
    vm.runInContext(readFileSync(path.join(WP, rel), 'utf8'), sb, { filename: rel });
  }
  return sb;
}

function slimHub(extra = {}) {
  return {
    dataEpoch: 1000065800,
    seq: 19,
    spaces: SPACES().map((s) => ({ id: s.id, name: s.name, inn: s.inn, createdAt: s.createdAt })),
    orders: ORDERS().map((o) => ({
      id: o.id, spaceId: o.spaceId, sequentialNumber: o.sequentialNumber, customer: o.customer,
      createdAt: o.createdAt, onExchange: false, hubSlim: true, routeBrief: 'СПб → СПб',
    })),
    shifts: [{ id: 'sh-1', spaceId: 'sp-armada', driverName: 'Наволоцкий Е.Н.', vehiclePlate: 'О535МВ 198', startedAt: '2026-12-17T00:04:00Z' }],
    drivers: [],
    vehicles: [],
    companies: [],
    customers: [],
    admins: [],
    superHub: {
      mode: 'hub',
      recentLimit: 50,
      openShiftCount: 1,
      openShifts: [{ id: 'sh-1', spaceId: 'sp-armada' }],
      summaries: SPACES().map((s) => ({ id: s.id, name: s.name, inn: s.inn, orderCounts: { total: 0 } })),
    },
    ...extra,
  };
}

function spaceIds(sb) {
  return (sb.state.spaces || []).map((s) => s.id);
}

function adminSpaceMap(sb) {
  return Object.fromEntries((sb.state.admins || []).map((a) => [a.id, a.spaceId || null]));
}

let failed = 0;
async function okAsync(name, fn) {
  try {
    await fn();
    console.log(`✅ ${name}`);
  } catch (e) {
    failed++;
    console.error(`❌ ${name}`, e.stack || e.message);
  }
}

// ── 1. migrateSpaces: админ со spaceId вне state.spaces → новый space НЕ создаётся ─────────────
await okAsync('migrateSpaces: у админа есть spaceId (его нет в state.spaces) → новый space НЕ создаётся', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  sb.state.spaces = [{ id: 'sp-armada', name: 'ООО «Армада»', adminId: 'admin-super' }];
  sb.state.admins = ADMINS().map((a) => ({ ...a }));
  const before = adminSpaceMap(sb);
  sb.migrateSpaces();
  assert.deepEqual(spaceIds(sb), ['sp-armada'], 'state.spaces не должен пополняться dup-пространствами');
  assert.deepEqual(adminSpaceMap(sb), before, 'admins.spaceId не должен переписываться');
});

await okAsync('migrateSpaces: state.spaces пуст, у всех админов есть spaceId → ни одного нового space', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  sb.state.spaces = [];
  sb.state.admins = ADMINS().map((a) => ({ ...a }));
  const before = adminSpaceMap(sb);
  sb.migrateSpaces();
  assert.deepEqual(spaceIds(sb), [], 'при пустом срезе spaces новые space не создаются');
  assert.deepEqual(adminSpaceMap(sb), before, 'admins.spaceId не переписывается');
});

// ── 2. migrateSpaces: legacy-админ без spaceId → space создаётся (как раньше) ──────────────────
await okAsync('migrateSpaces: legacy-админ без spaceId → новый space создаётся и привязывается', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  sb.state.spaces = [];
  sb.state.admins = [{ id: 'adm-legacy', name: 'Иван Легаси', phone: '+79001112233', loginBy: 'phone' }];
  sb.migrateSpaces();
  assert.equal(sb.state.spaces.length, 1, 'legacy-админу создаётся ровно один space');
  const sp = sb.state.spaces[0];
  assert.equal(sp.adminId, 'adm-legacy');
  assert.equal(sb.state.admins[0].spaceId, sp.id, 'legacy-админ привязан к новому space');
});

await okAsync('migrateSpaces: админ без spaceId, но есть space с его adminId → привязка без дубля', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  sb.state.spaces = [{ id: 'sp-old', name: 'ООО Старое', adminId: 'adm-legacy' }];
  sb.state.admins = [{ id: 'adm-legacy', name: 'Иван Легаси' }];
  sb.migrateSpaces();
  assert.deepEqual(spaceIds(sb).sort(), ['sp-old'], 'дубль не создаётся');
  assert.equal(sb.state.admins[0].spaceId, 'sp-old', 'админ привязан к существующему space');
});

await okAsync('migrateSpaces: смешанный случай — 4 старых spaceId + legacy без spaceId → +1 space, старые не тронуты', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  const before = adminSpaceMap(sb);
  const beforeIds = spaceIds(sb).sort();
  sb.state.admins.push({ id: 'adm-legacy', name: 'Новый Легаси' });
  sb.migrateSpaces();
  const afterIds = spaceIds(sb).sort();
  assert.equal(afterIds.length, beforeIds.length + 1, 'создан ровно один space для legacy-админа');
  for (const id of beforeIds) assert.ok(afterIds.includes(id), `старый space ${id} сохранён`);
  const legacy = sb.state.admins.find((a) => a.id === 'adm-legacy');
  assert.ok(legacy.spaceId && !beforeIds.includes(legacy.spaceId), 'legacy-админ получил новый space');
  const after = adminSpaceMap(sb);
  for (const [id, sid] of Object.entries(before)) assert.equal(after[id], sid, `spaceId ${id} не изменён`);
});

// ── 3. Супер-режим: срез кабинета (/admin/super/spaces/:id/state) ─────────────────────────────
function scopedSpacePayload(sb, spaceId = 'sp-armada') {
  const sp = SPACES().find((s) => s.id === spaceId);
  const ownOrders = ORDERS().filter((o) => o.spaceId === spaceId);
  return {
    dataEpoch: 1000065800,
    seq: 19,
    // В срезе супер-кабинета spaces/admins — только по выбранному кабинету; в инциденте срез пришёл
    // с пустыми spaces (monolith payload без spaces) — именно это и запускало dup-миграцию.
    spaces: [],
    admins: [{ id: 'admin-super', name: 'Наволоцкий Е.Н.', isSuper: true, spaceId }],
    orders: ownOrders,
    shifts: SHIFTS().filter((s) => s.spaceId === spaceId),
    drivers: DRIVERS().filter((d) => d.spaceId === spaceId),
    vehicles: VEHICLES().filter((v) => v.spaceId === spaceId),
    companies: [],
    customers: [],
    invoices: [],
    contracts: [],
    superHub: { mode: 'space', spaceId },
  };
}

await okAsync('armadaSuperMergeSpace: срез кабинета (spaces=[]) НЕ создаёт space, не меняет admins.spaceId, не теряет companies/чужие заказы', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'sp-armada');
  const beforeAdmins = adminSpaceMap(sb);
  const beforeSpaceIds = spaceIds(sb).sort();
  const beforeCompanies = sb.state.companies.map((c) => c.id).sort();
  const payload = scopedSpacePayload(sb, 'sp-armada');
  // как armadaSuperReloadForFilter('cabinet-pick'/'role-preview')
  assert.equal(sb.armadaSuperMergeSpace(payload, 'sp-armada'), true);
  assert.deepEqual(spaceIds(sb).sort(), beforeSpaceIds, 'новые space не созданы, старые не потеряны');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'admins.spaceId не переписаны');
  assert.deepEqual(
    sb.state.companies.map((c) => c.id).sort(),
    beforeCompanies,
    'companies не затёрты пустым срезом',
  );
  assert.equal(sb.state.spaces.length, 4, 'все 4 кабинета на месте (полные объекты)');
  assert.ok(sb.state.spaces.every((s) => s.adminId), 'полные поля space (adminId) сохранены');
  const otherOrder = sb.state.orders.find((o) => o.id === 'o-16');
  assert.ok(otherOrder, 'заказы выбранного кабинета на месте');
});

await okAsync('armadaSuperMergeSpace: срез с одним space — чужие space/admins не дублируются', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'sp-nech');
  const beforeAdmins = adminSpaceMap(sb);
  const payload = scopedSpacePayload(sb, 'sp-nech');
  payload.spaces = SPACES().filter((s) => s.id === 'sp-nech');
  sb.armadaSuperMergeSpace(payload, 'sp-nech');
  assert.equal(sb.state.spaces.length, 4, 'space не добавлены');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'spaceId админов других кабинетов не изменены');
});

// ── 4. Супер-хаб (/admin/super/hub) ────────────────────────────────────────────────────────────
await okAsync('armadaSuperMergeHub: hub-срез не затирает spaces/admins/companies/orders (полный локальный state сохранён)', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeAdmins = adminSpaceMap(sb);
  const beforeSpaceIds = spaceIds(sb).sort();
  const beforeCompanies = sb.state.companies.map((c) => c.id).sort();
  assert.equal(sb.armadaSuperMergeHub(slimHub()), true);
  assert.deepEqual(spaceIds(sb).sort(), beforeSpaceIds, 'spaces не подменены slim-срезом и не размножены');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'admins не изменены');
  assert.deepEqual(sb.state.companies.map((c) => c.id).sort(), beforeCompanies, 'companies не стёрты');
  assert.equal(sb.state.orders.length, 3, 'заказы сохранены');
  assert.equal(sb.state.orders.find((o) => o.id === 'o-16').status, 'closed', 'полные заказы не заменены slim-проекцией');
  assert.equal(sb.state._superDataMode, 'hub');
  assert.ok(sb.state.superHub && sb.state.superHub.mode === 'hub');
});

await okAsync('armadaSuperMergeHub: hub с пустыми spaces (monolith без spaces) — локальные 4 space/6 админов целы, dup не созданы', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeAdmins = adminSpaceMap(sb);
  sb.armadaSuperMergeHub(slimHub({ spaces: [] }));
  assert.equal(sb.state.spaces.length, 4, 'локальные spaces сохранены');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'spaceId не изменены');
  sb.migrateSpaces();
  assert.equal(sb.state.spaces.length, 4, 'migrateSpaces после hub не создаёт dup');
});

// ── 5. initCloudSync: superScope-ответы (hub/space) не идут через applyPayload ────────────────
await okAsync('initCloudSync: superScope hub (spaces=[]) — без dup-миграции, spaces/admins/companies целы', async () => {
  const calls = [];
  const sb = makeSandbox(async (url, init) => {
    const u = String(url);
    calls.push({ url: u, method: (init && init.method) || 'GET' });
    if (u.includes('/admin/super/hub')) {
      return jsonResponse(200, { recordId: 'rec-main', payload: slimHub({ spaces: [] }), dataEpoch: 1000065800 });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeAdmins = adminSpaceMap(sb);
  const beforeSpaceIds = spaceIds(sb).sort();
  const beforeCompanies = sb.state.companies.map((c) => c.id).sort();
  await sb.initCloudSync();
  assert.ok(calls.some((c) => c.url.includes('/admin/super/hub')), 'initCloudSync сходил в /admin/super/hub');
  assert.deepEqual(spaceIds(sb).sort(), beforeSpaceIds, 'spaces сохранены, dup не созданы');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'admins.spaceId не переписаны');
  assert.deepEqual(sb.state.companies.map((c) => c.id).sort(), beforeCompanies, 'companies не стёрты');
  assert.equal(sb.state.spaces.length, 4);
  assert.equal(sb.state.orders.find((o) => o.id === 'o-16').status, 'closed', 'полный заказ не подменён slim');
});

await okAsync('initCloudSync: superScope hub с обычными slim-spaces — spaces не теряют adminId, orders/companies целы', async () => {
  const sb = makeSandbox(async (url) => {
    if (String(url).includes('/admin/super/hub')) {
      return jsonResponse(200, { recordId: 'rec-main', payload: slimHub(), dataEpoch: 1000065800 });
    }
    return jsonResponse(404, { error: 'not_found' });
  });
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeAdmins = adminSpaceMap(sb);
  await sb.initCloudSync();
  assert.equal(sb.state.spaces.length, 4, '4 space');
  assert.ok(sb.state.spaces.every((s) => s.adminId), 'space не подменены slim-версией (adminId на месте)');
  assert.equal(sb.state.companies.length, 5, 'companies сохранены');
  assert.equal(sb.state.admins.length, 6, 'admins сохранены');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'spaceId не изменены');
  assert.equal(sb.state.orders.find((o) => o.id === 'o-16').status, 'closed', 'полный заказ сохранён');
});

await okAsync('initCloudSync: superScope срез кабинета (filter=sp-armada) — тоже через super-merge, без dup', async () => {
  const calls = [];
  const sb = makeSandbox(async (url) => {
    const u = String(url);
    calls.push(u);
    if (u.includes('/admin/super/spaces/sp-armada/state')) {
      return jsonResponse(200, { recordId: 'rec-main', payload: scopedSpacePayload(sb, 'sp-armada'), dataEpoch: 1000065800 });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  seedFullState(sb);
  setSuperAdmin(sb, 'sp-armada');
  const beforeAdmins = adminSpaceMap(sb);
  const beforeIds = spaceIds(sb).sort();
  await sb.initCloudSync();
  assert.ok(calls.some((u) => u.includes('/admin/super/spaces/sp-armada/state')), 'сходил в space-scoped state');
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'spaces не размножены и не потеряны');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'admins.spaceId не переписаны');
  assert.equal(sb.state.companies.length, 5, 'companies сохранены');
});

await okAsync('armadaSuperMergeHub: «Все кабинеты» после входа в один кабинет — недостающие space/orders из hub добавляются', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  // как после входа супер-админом без щита: в state только его кабинет (scoped /state)
  sb.state.spaces = SPACES().filter((s) => s.id === 'sp-armada');
  sb.state.admins = ADMINS().slice(0, 1);
  sb.state.companies = COMPANIES().filter((c) => c.spaceId === 'sp-armada');
  sb.state.orders = ORDERS().slice(0, 3);
  sb.state.shifts = SHIFTS();
  setSuperAdmin(sb, 'all');
  // hub: 4 slim spaces + заказ другого кабинета (slim) + свои slim-копии
  const hub = slimHub();
  hub.orders.push({ id: 'o-nech', spaceId: 'sp-nech', sequentialNumber: 5, customer: 'Заказ Нечаева', hubSlim: true, routeBrief: 'A → B' });
  hub.spaces.push({ id: 'sp-extra', name: 'Новый кабинет', inn: '' });
  const companiesBefore = sb.state.companies.length;
  sb.armadaSuperMergeHub(hub);
  assert.equal(sb.state.spaces.length, 5, 'добавлены недостающие space из hub');
  assert.equal(sb.state.spaces.find((s) => s.id === 'sp-armada').adminId, 'admin-super', 'локальный полный space не подменён slim');
  assert.equal(sb.state.spaces.find((s) => s.id === 'sp-armada')._hubSlim, undefined, 'локальный полный space не помечен _hubSlim');
  assert.equal(sb.state.spaces.find((s) => s.id === 'sp-extra')._hubSlim, true, 'добавленный из hub space помечен _hubSlim');
  assert.ok(sb.state.orders.some((o) => o.id === 'o-nech'), 'заказ другого кабинета из hub виден в «Все кабинеты»');
  assert.equal(sb.state.admins.length, 1, 'admins не тронуты');
  // 17.12 P0: migrateSpaces/ensureOwnCompanyForSpace не создают own-компании для hub-проекций
  sb.migrateSpaces();
  assert.equal(sb.state.companies.length, companiesBefore, 'own-компании для _hubSlim space не создаются');
  assert.equal(sb.ensureOwnCompanyForSpace(sb.state.spaces.find((s) => s.id === 'sp-extra')), null);
  assert.equal(sb.state.companies.length, companiesBefore, 'повторно компании не созданы');
});

await okAsync('_hubSlim space: tenant-sync не PATCH-ит slim-кабинеты, shift-sync не пушит slim-смены', async () => {
  const calls = [];
  const sb = makeSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    calls.push({ url: u, method });
    if (u.includes('/spaces/') && method === 'PATCH') {
      const sid = u.split('/spaces/')[1].split('/')[0];
      return jsonResponse(200, { spaceId: sid, rev: 5, space: { id: sid }, dataEpoch: 100 });
    }
    if (u.includes('/admins/') && method === 'PATCH') {
      const aid = u.split('/admins/')[1].split('/')[0];
      return jsonResponse(200, { adminId: aid, rev: 5, admin: { id: aid }, dataEpoch: 100 });
    }
    if (u.includes('/tenant/settings') && method === 'PATCH') return jsonResponse(200, { dataEpoch: 100 });
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  // как после входа супер-админом (tenant b713) и elevate: локально только b713 + его админы,
  // а из hub добавились 3 slim-кабинета
  sb.state.spaces = SPACES().filter((s) => s.id === 'sp-armada');
  sb.state.admins = ADMINS().filter((a) => a.spaceId === 'sp-armada');
  sb.state.companies = COMPANIES().filter((c) => c.spaceId === 'sp-armada');
  sb.state.orders = [];
  sb.state.shifts = [];
  setSuperAdmin(sb, 'all');
  sb.armadaSuperMergeHub(slimHub());
  assert.equal(sb.state.spaces.length, 4, '4 кабинета (1 полный + 3 slim)');
  assert.equal(sb.state.spaces.filter((s) => s._hubSlim).length, 3, '3 slim-кабинета помечены');
  const tenantRes = await sb.syncAdminTenantEntitiesFromState();
  assert.ok(tenantRes && tenantRes.ok !== false, 'tenant sync без ошибок: ' + JSON.stringify(tenantRes));
  const spacePatches = calls.filter((c) => c.url.includes('/spaces/') && c.method === 'PATCH').map((c) => c.url.split('/spaces/')[1].split('/')[0]);
  assert.ok(spacePatches.every((id) => id === 'sp-armada'), 'PATCH /spaces только для полного локального кабинета; slim пропущены: ' + JSON.stringify(spacePatches));
  // slim-смена из hub не должна уйти в entity API
  calls.length = 0;
  sb.state.shifts = [{ id: 'sh-slim', spaceId: 'sp-nech', driverName: 'X', vehiclePlate: 'А000АА', startedAt: '2026-12-17T00:00:00Z', _hubSlim: true }];
  await sb.syncAdminOrdersAndShiftsFromState();
  assert.equal(calls.filter((c) => c.url.includes('/shifts')).length, 0, 'slim-смена не пушится: ' + JSON.stringify(calls));
});

// ── 6. globals: admins приходят все, но spaceId не меняются и миграция не создаёт space ────────
// ── 5b. reconcileBeforePush (перед PATCH /state) не мержит super-срез как полный /state ───────
await okAsync('reconcileBeforePush: superScope hub (spaces=[]) не запускает applyPayload/dup-миграцию', async () => {
  const sb = makeSandbox(async (url) => {
    const u = String(url);
    if (u.includes('/admin/super/hub')) {
      return jsonResponse(200, { recordId: 'rec-main', payload: slimHub({ spaces: [], dataEpoch: 1000065900 }), dataEpoch: 1000065900 });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeAdmins = adminSpaceMap(sb);
  const beforeIds = spaceIds(sb).sort();
  const beforeCompanies = sb.state.companies.map((c) => c.id).sort();
  sb.state.dataEpoch = 1000065800; // remote epoch выше — раньше это вело к mergeFullRemotePreservingLocal
  await sb.reconcileBeforePush();
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'spaces не размножены и не потеряны');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'admins.spaceId не переписаны');
  assert.deepEqual(sb.state.companies.map((c) => c.id).sort(), beforeCompanies, 'companies не стёрты');
  assert.equal(sb.state.dataEpoch, 1000065800, 'полный merge не выполнялся (epoch локальный)');
});

await okAsync('armadaSuperMergeGlobalsFromPayload: admins обновляются, spaces/orders/companies не трогаются, dup не создаются', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeAdmins = adminSpaceMap(sb);
  const beforeSpaceIds = spaceIds(sb).sort();
  const beforeOrders = sb.state.orders.map((o) => o.id).sort();
  // globals отдаёт ПОЛНЫЙ список админов (в т.ч. из других кабинетов), без spaces/orders
  sb.armadaSuperMergeGlobalsFromPayload(
    { admins: ADMINS(), settings: { fnsApiKey: '' }, dataEpoch: 1000065800, seq: 19 },
    'activity',
  );
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'spaceId админов из globals совпадают с локальными');
  assert.deepEqual(spaceIds(sb).sort(), beforeSpaceIds, 'spaces не тронуты');
  assert.deepEqual(sb.state.orders.map((o) => o.id).sort(), beforeOrders, 'orders не тронуты');
  sb.migrateSpaces();
  assert.deepEqual(spaceIds(sb).sort(), beforeSpaceIds, 'migrateSpaces после globals не создаёт dup');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'spaceId не переписаны');
});

await okAsync('armadaSuperMergeGlobalsFromPayload: пустой admins (monolith без admins) не стирает локальных админов', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeAdmins = adminSpaceMap(sb);
  sb.armadaSuperMergeGlobalsFromPayload({ admins: [], settings: {}, dataEpoch: 1000065800 }, 'activity');
  assert.equal(sb.state.admins.length, 6, 'локальные админы не стёрты');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'spaceId не изменены');
});

// ── 7. Клиентские guard'ы после инцидента 01:06 (super-push / entity-ответы / stub-кабинет) ───
await okAsync('applyPayload: частичный payload без spaces/companies не затирает локальные spaces/companies', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  const beforeIds = spaceIds(sb).sort();
  const beforeCompanies = sb.state.companies.map((c) => c.id).sort();
  sb.applyPayload({ dataEpoch: 5, orders: [], shifts: [] }, { remoteSeq: true });
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'spaces без ключа в payload сохранены');
  assert.deepEqual(sb.state.companies.map((c) => c.id).sort(), beforeCompanies, 'companies без ключа сохранены');
  sb.applyPayload({ dataEpoch: 6, spaces: [], companies: [], orders: [], shifts: [] }, { remoteSeq: true });
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'явный пустой spaces не затёр локальные spaces');
  // явный массив companies — источник правды (пустой список допустим, например смена роли), но
  // последующие миграции могут пересоздать own-компании для сохранённых spaces — проверяем только spaces
  seedFullState(sb);
  sb.applyPayload({ dataEpoch: 7, spaces: [{ id: 'sp-new', name: 'Новый', adminId: 'adm-x' }], companies: [], orders: [], shifts: [] }, { remoteSeq: true });
  assert.deepEqual(spaceIds(sb), ['sp-new'], 'непустой spaces — источник правды');
});

await okAsync('mergeFullRemotePreservingLocal: super-режим и неполный payload (без/пустые spaces) не мержатся как полный state', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeIds = spaceIds(sb).sort();
  const beforeCompanies = sb.state.companies.map((c) => c.id).sort();
  assert.equal(sb.mergeFullRemotePreservingLocal(slimHub()), false, 'super: hub-срез не мержится как полный state');
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'super: spaces не тронуты');
  assert.deepEqual(sb.state.companies.map((c) => c.id).sort(), beforeCompanies, 'super: companies не тронуты');
  // не-super: payload без spaces / с пустыми spaces — тоже не полный state
  vm.runInContext('armadaAdminIsSuperSession=()=>false;', sb);
  const partial = { dataEpoch: 9, companies: [], orders: [], shifts: [] };
  assert.equal(sb.mergeFullRemotePreservingLocal(partial), false, 'без spaces — не мержим');
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'spaces целы');
  assert.equal(sb.mergeFullRemotePreservingLocal({ ...partial, spaces: [] }), false, 'пустые spaces при локальных — не мержим');
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'spaces целы');
  // полный payload — мержим
  const full = {
    dataEpoch: 10, spaces: [{ id: 'sp-armada', name: 'ООО «Армада»', adminId: 'admin-super' }],
    admins: ADMINS(), companies: COMPANIES(), orders: ORDERS(), shifts: SHIFTS(),
    drivers: DRIVERS(), vehicles: VEHICLES(), customers: [], invoices: [], contracts: [],
  };
  assert.equal(sb.mergeFullRemotePreservingLocal(full), true, 'полный payload мержится');
  assert.deepEqual(spaceIds(sb), ['sp-armada'], 'полный payload применил spaces');
});

await okAsync('armadaEnsureAdminSpaceInState: spaceId есть, space не найден → НЕ создаёт stub, не мутирует state; зовёт hydrate', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  vm.runInContext(`armadaAdminIsSuperSession=()=>false;
    let __hydrated=[]; armadaHydrateAdminTenantFromApi=async(sid)=>{__hydrated.push(String(sid)); return true;};
    globalThis.__getHydrated=()=>__hydrated;`, sb);
  // убираем b713 из state (частичный срез) и ставим сессию admin-super (spaceId b713)
  sb.state.spaces = sb.state.spaces.filter((s) => s.id !== 'sp-armada');
  sb.state.admins = [{ id: 'admin-super', name: 'Наволоцкий Е.Н.', isSuper: true, spaceId: 'sp-armada' }];
  vm.runInContext(`currentAdmin={id:'admin-super', name:'Наволоцкий Е.Н.', isSuper:false, spaceId:'sp-armada'};`, sb);
  const beforeIds = spaceIds(sb).sort();
  const r = sb.armadaEnsureAdminSpaceInState();
  assert.equal(r, null, 'stub не создаётся — возвращаем null');
  await new Promise((res) => setTimeout(res, 10));
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'state.spaces не изменён (никакого stub «Наволоцкий Е.Н.»)');
  assert.ok(vm.runInContext('__getHydrated()', sb).includes('sp-armada'), 'запрошена гидратация с сервера');
  // если space есть — возвращается он
  sb.state.spaces = SPACES();
  const found = sb.armadaEnsureAdminSpaceInState();
  assert.equal(found && found.id, 'sp-armada');
  assert.equal(found.name, 'ООО «Армада»');
});

await okAsync('cabinetThemeSpace: отсутствующий space не добавляется stub-ом в state.spaces', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  vm.runInContext(`armadaAdminIsSuperSession=()=>false; armadaHydrateAdminTenantFromApi=async()=>true;
    currentAdmin={id:'admin-super', name:'Наволоцкий Е.Н.', isSuper:false, spaceId:'sp-armada'};
    state.adminOwnerFilter='sp-armada';`, sb);
  sb.state.spaces = sb.state.spaces.filter((s) => s.id !== 'sp-armada');
  const beforeIds = spaceIds(sb).sort();
  const sp = sb.cabinetThemeSpace();
  assert.ok(sp && sp.id === 'sp-armada', 'для рендера вернулся объект');
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'в state.spaces stub не добавлен (не уйдёт PATCH-ем на сервер)');
});

await okAsync('openSuperAdminCabinetAfterElevate: ставит фильтр all и грузит «Все кабинеты» через super-merge (не сырой payload)', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'sp-armada');
  const calls = [];
  sb.armadaSuperReloadForFilter = async (reason) => { calls.push(reason); return true; };
  sb.openSuperAdminCabinetAfterElevate();
  await new Promise((res) => setTimeout(res, 10));
  assert.equal(sb.state.adminOwnerFilter, 'all', 'фильтр «Все кабинеты»');
  assert.deepEqual(calls, ['super-elevate'], 'вызван super-reload после elevate');
  assert.equal(sb.state.spaces.length, 4, 'spaces целы');
});

await okAsync('initCloudSync: /state с X-State-Scope: super-hub (fallback без /admin/super/hub) распознаётся как superScope', async () => {
  const sb = makeSandbox(async (url) => {
    const u = String(url);
    if (u.endsWith('/state')) {
      return {
        ok: true, status: 200,
        headers: { get: (k) => (String(k).toLowerCase() === 'x-state-scope' ? 'super-hub' : null) },
        json: async () => ({ recordId: 'rec-main', payload: slimHub({ spaces: [] }), dataEpoch: 1000065900 }),
      };
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  vm.runInContext('armadaSuperApiAvailable=false;', sb); // имитируем недоступность /admin/super/hub → fallback на /state
  const beforeAdmins = adminSpaceMap(sb);
  const beforeIds = spaceIds(sb).sort();
  await sb.initCloudSync();
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'spaces сохранены, dup не созданы');
  assert.deepEqual(adminSpaceMap(sb), beforeAdmins, 'admins.spaceId не переписаны');
  assert.equal(sb.state.companies.length, 5, 'companies сохранены');
  assert.equal(sb.state._superDataMode, 'hub', 'применён super-merge, а не applyPayload');
});

await okAsync('applyFleetApiResponse: в super-режиме сырой payload entity-ответа не мержится как полный state', async () => {
  const sb = makeSandbox(async () => jsonResponse(404, {}));
  seedFullState(sb);
  setSuperAdmin(sb, 'all');
  const beforeIds = spaceIds(sb).sort();
  const beforeCompanies = sb.state.companies.map((c) => c.id).sort();
  await sb.applyFleetApiResponse('vehicle', {
    dataEpoch: 1000066310,
    vehicle: { ...VEHICLES()[0], _entityRev: 5 },
    rev: 5,
    payload: { dataEpoch: 1000066310, orders: [], shifts: [], spaces: [], companies: [] },
  });
  assert.deepEqual(spaceIds(sb).sort(), beforeIds, 'spaces не затёрты сырым payload');
  assert.deepEqual(sb.state.companies.map((c) => c.id).sort(), beforeCompanies, 'companies не затёрты');
  assert.ok(sb.state.vehicles.some((v) => v.id === 'v-1' && v._entityRev === 5), 'сохранённая машина применена локально');
});

if (failed) {
  console.error(`\n${failed} test(s) failed`);
  process.exit(1);
}
console.log('\nsuper-mode-migrate-guard tests passed');
