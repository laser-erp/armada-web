/**
 * P0 16.12.2026: slim-проекции заказов из super-hub (hubSlim / routeBrief) не уходят в запись.
 * - auto-push (syncAdminOrdersAndShiftsFromState) пропускает проекции, полный заказ сохраняется;
 * - persistAdminOrderImmediate по проекции сначала догружает полный заказ, иначе отказ без HTTP;
 * - гидратация снимает маркеры с полного заказа и не маскирует уже испорченную запись (hubSlim:true в БД).
 * Запуск: node --test web-preview/test/super-hub-slim-no-push.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { jsonResponse, loadOrderSaveSandbox } from './order-save-409-harness.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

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

function slimOrder(id = 'o-slim', extra = {}) {
  return {
    id,
    spaceId: 'sp-a',
    sequentialNumber: 1,
    customer: 'QA',
    hubSlim: true,
    routeBrief: 'A → B',
    loadingAddress: 'A',
    unloadingAddress: 'B',
    createdAt: '2026-12-16T10:00:00Z',
    ...extra,
  };
}

function fullOrder(id = 'o-full', extra = {}) {
  return {
    id,
    spaceId: 'sp-a',
    status: 'assigned',
    customer: 'QA',
    vehiclePlate: 'А111АА',
    driverId: 'd1',
    cargoDescription: 'Груз',
    _entityRev: 5,
    createdAt: '2026-12-16T10:00:00Z',
    ...extra,
  };
}

/** Супер-сессия в «Парке» (все кабинеты) без походов за токеном. */
function setSuperAdmin(sb) {
  vm.runInContext(
    `currentAdmin={id:'admin-super', name:'Супер', isSuper:true, spaceId:'sp-a'};
     ensureArmadaApiToken=async()=>({});
     armadaApiTokenRole=()=>'admin';
     armadaAdminIsSuperSession=()=>true;
     navigator.onLine=true;`,
    sb,
  );
  sb.state.adminOwnerFilter = 'all';
}

/** super-state-sync (части + остаток) грузится после store-стека, как в boot-loader. */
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

await okAsync('slim из hub: 0 вызовов /admin/orders, push не падает', async () => {
  const calls = [];
  const sb = loadOrderSaveSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    calls.push({ url: u, method });
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  setSuperAdmin(sb);
  sb.state.orders = [slimOrder()];

  const r = await sb.syncAdminOrdersAndShiftsFromState();
  assert.equal(
    calls.filter((c) => c.url.includes('/admin/orders')).length,
    0,
    `slim не должен уходить в /admin/orders: ${JSON.stringify(calls)}`,
  );
  assert.equal(r.ok, true, 'sync ok');
  assert.equal(r.ordersShiftsSync, true, 'ordersShiftsSync');
});

await okAsync('slim: adminOrderNeedsPush=false, upsertAdminOrderOnServer skipped без HTTP', async () => {
  let orderCalls = 0;
  const sb = loadOrderSaveSandbox(async (url) => {
    if (String(url).includes('/admin/orders')) orderCalls++;
    return jsonResponse(404, { error: 'not_found' });
  });
  setSuperAdmin(sb);
  const slim = slimOrder();
  sb.state.orders = [slim];

  assert.equal(sb.adminOrderNeedsPush(slim), false, 'проекция не требует push');
  const r = await sb.upsertAdminOrderOnServer(slim);
  assert.equal(r.ok, true, 'skipped не срывает push');
  assert.equal(r.skipped, true, 'skipped=true');
  assert.equal(r.err, 'order_hub_projection');
  assert.equal(orderCalls, 0, 'прямой upsert проекции не пишет в /admin/orders');
});

await okAsync('полный заказ по-прежнему сохраняется: PATCH с expectedRev и status', async () => {
  const calls = [];
  let patchBody = null;
  const sb = loadOrderSaveSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    calls.push({ url: u, method });
    if (u.includes('/admin/orders/o-full') && method === 'PATCH') {
      patchBody = JSON.parse(init.body || '{}');
      return jsonResponse(200, {
        dataEpoch: 91,
        orderId: 'o-full',
        rev: 6,
        order: { ...patchBody.order, _entityRev: 6 },
      });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  setSuperAdmin(sb);
  const full = { ...fullOrder(), status: 'new', _entityRev: 3 };
  sb.state.orders = [full];

  const r = await sb.syncAdminOrdersAndShiftsFromState();
  assert.equal(r.ok, true, 'sync ok');
  const patches = calls.filter(
    (c) => c.url.includes('/admin/orders/o-full') && c.method === 'PATCH',
  );
  assert.equal(patches.length, 1, 'ровно один PATCH полного заказа');
  assert.ok(patchBody, 'тело PATCH');
  assert.equal(patchBody.expectedRev, 3, 'expectedRev передан');
  assert.equal(patchBody.order.status, 'new', 'status в теле');
  assert.equal(patchBody.order.customer, 'QA');
  assert.equal(sb.state.orders[0]._entityRev, 6, 'rev обновлён из ответа');

  // повторный sync не шлёт тот же заказ ещё раз (подпись отмечена)
  await sb.syncAdminOrdersAndShiftsFromState();
  const patchesAfter = calls.filter(
    (c) => c.url.includes('/admin/orders/o-full') && c.method === 'PATCH',
  );
  assert.equal(patchesAfter.length, 1, 'повторный sync без лишнего PATCH');
});

await okAsync('persistAdminOrderImmediate по slim: догрузка полного → PATCH полным телом', async () => {
  const calls = [];
  let patchBody = null;
  let superGet = 0;
  const full = fullOrder('o-slim', { status: 'assigned', _entityRev: 5 });
  const sb = loadOrderSaveSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    calls.push({ url: u, method });
    if (u.includes('/admin/super/orders/o-slim') && method === 'GET') {
      superGet++;
      return jsonResponse(200, { orderId: 'o-slim', spaceId: 'sp-a', order: full });
    }
    if (u.includes('/admin/orders/o-slim') && method === 'PATCH') {
      patchBody = JSON.parse(init.body || '{}');
      return jsonResponse(200, {
        dataEpoch: 92,
        orderId: 'o-slim',
        rev: 6,
        order: { ...patchBody.order, _entityRev: 6 },
      });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  loadSuperStateSync(sb);
  setSuperAdmin(sb);
  sb.state.orders = [slimOrder('o-slim')];

  const r = await sb.persistAdminOrderImmediate('o-slim');
  assert.equal(r.ok, true, 'сохранение прошло');
  assert.equal(superGet, 1, 'полный заказ догружен через /admin/super/orders/:id');
  const patches = calls.filter(
    (c) => c.url.includes('/admin/orders/o-slim') && c.method === 'PATCH',
  );
  assert.equal(patches.length, 1, 'ровно один PATCH');
  assert.ok(patchBody, 'тело PATCH');
  assert.equal(patchBody.expectedRev, 5, 'expectedRev из догруженного заказа');
  assert.equal(patchBody.order.hubSlim, undefined, 'hubSlim не ушёл');
  assert.equal(patchBody.order.routeBrief, undefined, 'routeBrief не ушёл');
  assert.equal(patchBody.order.status, 'assigned', 'полный status ушёл');
  assert.equal(patchBody.order.vehiclePlate, 'А111АА', 'ГП ушла');
  assert.equal(sb.state.orders[0].hubSlim, undefined, 'маркер снят в state');
  assert.equal(sb.state.orders[0].status, 'assigned');
});

await okAsync('persistAdminOrderImmediate по slim без полного: отказ, 0 запросов /admin/orders', async () => {
  const calls = [];
  const sb = loadOrderSaveSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    calls.push({ url: u, method });
    if (u.includes('/admin/super/orders/o-slim')) {
      return jsonResponse(404, { error: 'order_not_found' });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  loadSuperStateSync(sb);
  setSuperAdmin(sb);
  sb.state.orders = [slimOrder('o-slim')];

  const r = await sb.persistAdminOrderImmediate('o-slim');
  assert.equal(r.ok, false, 'запись не подтверждена');
  assert.equal(r.err, 'order_not_hydrated', 'понятная ошибка');
  assert.match(String(r.message || ''), /не загружена полностью/i, 'сообщение пользователю');
  assert.equal(
    calls.filter((c) => c.url.includes('/admin/orders')).length,
    0,
    'ни одного PATCH/POST /admin/orders по slim',
  );
});

await okAsync('upsertOrder по slim (путь карточки/списка): догрузка полного → PATCH полным, без slim', async () => {
  const calls = [];
  let patchBody = null;
  const full = fullOrder('o-upslim', { status: 'assigned', _entityRev: 5 });
  const sb = loadOrderSaveSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    calls.push({ url: u, method });
    if (u.includes('/admin/super/orders/o-upslim') && method === 'GET') {
      return jsonResponse(200, { orderId: 'o-upslim', spaceId: 'sp-a', order: full });
    }
    if (u.includes('/admin/orders/o-upslim') && method === 'PATCH') {
      patchBody = JSON.parse(init.body || '{}');
      return jsonResponse(200, {
        dataEpoch: 93,
        orderId: 'o-upslim',
        rev: 6,
        order: { ...patchBody.order, _entityRev: 6 },
      });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  loadSuperStateSync(sb);
  setSuperAdmin(sb);
  const slim = slimOrder('o-upslim');
  sb.state.orders = [slim];

  const r = await sb.upsertOrder(slim);
  assert.equal(r.ok, true, 'upsertOrder сохранил заказ');
  const patches = calls.filter(
    (c) => c.url.includes('/admin/orders/o-upslim') && c.method === 'PATCH',
  );
  assert.equal(patches.length, 1, 'ровно один PATCH');
  assert.ok(patchBody, 'тело PATCH');
  assert.equal(patchBody.order.hubSlim, undefined, 'hubSlim не ушёл');
  assert.equal(patchBody.order.routeBrief, undefined, 'routeBrief не ушёл');
  assert.equal(patchBody.order.status, 'assigned', 'полный status ушёл');
  assert.equal(patchBody.order.vehiclePlate, 'А111АА', 'ГП ушла');
});

await okAsync('гидратация: у полного заказа маркеры снимаются', async () => {
  let superGet = 0;
  const full = fullOrder('o-clean', { status: 'assigned', _entityRev: 7 });
  const sb = loadOrderSaveSandbox(async (url) => {
    const u = String(url);
    if (u.includes('/admin/super/orders/o-clean')) {
      superGet++;
      return jsonResponse(200, { orderId: 'o-clean', spaceId: 'sp-a', order: full });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  loadSuperStateSync(sb);
  setSuperAdmin(sb);
  sb.state.orders = [slimOrder('o-clean')];

  const merged = await sb.armadaSuperFetchOrderFullFromApi('o-clean');
  assert.equal(superGet, 1, 'GET /admin/super/orders/o-clean');
  assert.ok(merged && merged.id === 'o-clean', 'вернулся полный заказ');
  const st = sb.state.orders.find((o) => o.id === 'o-clean');
  assert.equal(st.hubSlim, undefined, 'hubSlim снят');
  assert.equal(st.routeBrief, undefined, 'routeBrief снят');
  assert.equal(st.status, 'assigned', 'status на месте');
  assert.equal(st.vehiclePlate, 'А111АА', 'ГП на месте');
  assert.equal(st._entityRev, 7, 'rev на месте');
  assert.equal(sb.adminOrderNeedsPush(st), true, 'полный заказ готов к push');
});

await okAsync('гидратация: уже испорченная запись (hubSlim:true в БД) маркер не теряет', async () => {
  const corrupted = {
    id: 'o-bad',
    spaceId: 'sp-a',
    hubSlim: true,
    routeBrief: 'A → B',
    loadingAddress: 'A',
    unloadingAddress: 'B',
  };
  const sb = loadOrderSaveSandbox(async (url) => {
    const u = String(url);
    if (u.includes('/admin/super/orders/o-bad')) {
      return jsonResponse(200, { orderId: 'o-bad', spaceId: 'sp-a', order: corrupted });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  loadSuperStateSync(sb);
  setSuperAdmin(sb);
  sb.state.orders = [slimOrder('o-bad')];

  await sb.armadaSuperFetchOrderFullFromApi('o-bad');
  const st = sb.state.orders.find((o) => o.id === 'o-bad');
  assert.equal(st.hubSlim, true, 'маркер испорченной записи сохранён');
  assert.equal(sb.adminOrderNeedsPush(st), false, 'испорченная запись не пушится');
  assert.equal(sb.adminOrderPushable(st), false, 'не pushable');
});

await okAsync('гидратация space-state: полный заказ чистится, испорченный — нет', async () => {
  const sb = loadOrderSaveSandbox(async (url) => {
    const u = String(url);
    if (u.includes('/admin/super/spaces/sp-a/state')) {
      return jsonResponse(200, {
        record: {
          id: 'rec-1',
          payload: {
            orders: [
              fullOrder('o-space-clean', { status: 'closed', vehiclePlate: 'В222ВВ', _entityRev: 9 }),
              { id: 'o-space-bad', spaceId: 'sp-a', hubSlim: true, routeBrief: 'A → B' },
            ],
          },
        },
      });
    }
    return jsonResponse(404, { error: 'not_found', url: u });
  });
  loadSuperStateSync(sb);
  setSuperAdmin(sb);
  sb.state.orders = [slimOrder('o-space-clean'), slimOrder('o-space-bad')];

  await sb.armadaSuperHydrateOrderIfNeeded('o-space-clean');
  const clean = sb.state.orders.find((o) => o.id === 'o-space-clean');
  assert.equal(clean.hubSlim, undefined, 'hubSlim снят у полного');
  assert.equal(clean.routeBrief, undefined, 'routeBrief снят у полного');
  assert.equal(clean.status, 'closed', 'status из space-state');
  assert.equal(clean.vehiclePlate, 'В222ВВ');

  await sb.armadaSuperHydrateOrderIfNeeded('o-space-bad');
  const bad = sb.state.orders.find((o) => o.id === 'o-space-bad');
  assert.equal(bad.hubSlim, true, 'уже испорченную запись не маскируем под полную');
  assert.equal(sb.adminOrderNeedsPush(bad), false, 'и не пушим');
});

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log('\nИТОГ: super-hub-slim-no-push tests OK');
