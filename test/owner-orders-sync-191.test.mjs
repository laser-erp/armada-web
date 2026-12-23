// БАГИ №191: кабинет частника отправляет на сервер только свои и взятые им заказы, не чужие заказы биржи.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
function run(role, sid) {
  const sent = [];
  const sb = {
    console, Map, JSON, Number, String,
    state: { orders: [
      { id: 'own', spaceId: 'sp-own' },
      { id: 'taken', spaceId: 'sp-other', partnerSpaceId: 'sp-own' },
      { id: 'foreign', spaceId: 'sp-other', onExchange: true },
    ], shifts: [] },
    armadaAdminOrdersShiftsApiActive: () => true, ensureArmadaApiToken: async () => {}, armadaApiTokenRole: () => role,
    armadaApiRoleToken: () => 't', decodeArmadaJwtPayload: () => ({ spaceId: sid }),
    armadaAdminTenantSpaceId: () => '', armadaRecordInAdminTenant: () => true, shiftCloneForApi: (x) => x,
  };
  vm.createContext(sb);
  vm.runInContext(readFileSync(path.join(WP, 'core/store/store-armada-admin-order-cache-scope-key.js'), 'utf8'), sb);
  vm.runInContext(readFileSync(path.join(WP, 'core/store/store-sync-admin-orders-shifts.js'), 'utf8'), sb);
  sb.adminOrderNeedsPush = () => true;
  sb.upsertAdminOrderOnServer = async (o) => { sent.push(o.id); return { ok: true }; };
  return sb.syncAdminOrdersAndShiftsFromState().then(() => sent);
}
test('частник: свои и взятые — да, чужой заказ биржи — нет', async () => {
  assert.deepEqual(await run('owner_driver', 'sp-own'), ['own', 'taken']);
});
test('частник без кабинета в токене — ничего не шлёт', async () => {
  assert.deepEqual(await run('owner_driver', ''), []);
});
test('логист — как раньше', async () => {
  assert.deepEqual(await run('admin', 'sp-own'), ['own', 'taken', 'foreign']);
});
