/**
 * persistOrderAssignmentImmediate / persistAdminOrderImmediate: verify-admin (телефон→ИНН), 409 rev, таймаут.
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { jsonResponse, loadOrderSaveSandbox } from './order-save-409-harness.mjs';

let failed = 0;

async function okAsync(name, fn) {
  try {
    await fn();
    console.log(`✅ ${name}`);
  } catch (e) {
    failed++;
    console.error(`❌ ${name}`, e.message);
  }
}

function adminJwt(adminId) {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', adminId, sub: adminId, isSuper: false, spaceId: 'sp-arm', exp: 9999999999 }),
  ).toString('base64');
  return `hdr.${payload}.sig`;
}

function setupArmadaLogist(sb) {
  sb.state.spaces = [{ id: 'sp-arm', name: 'ООО «Армада»', inn: '7802655283' }];
  sb.state.companies = [
    { id: 'co-own', name: 'ООО «Армада»', roles: ['own'], spaceId: 'sp-arm', inn: '7802655283' },
  ];
  sb.state.admins = [
    { id: 'logist-a', phone: '79001922192', spaceId: 'sp-arm', pin: '221922', loginBy: 'phone' },
  ];
  sb.state.orders = [
    {
      id: 'ord-assign',
      spaceId: 'sp-arm',
      ownCompanyId: 'co-own',
      driverName: 'Иванов',
      vehiclePlate: 'QA7140BOR77',
      driverId: 'drv1',
      ownFleetDriverId: 'drv1',
      vehicleId: 'v1',
      _entityRev: 1,
    },
  ];
  vm.runInContext("currentAdmin = { id: 'logist-a', spaceId: 'sp-arm' };", sb);
  sb.setArmadaApiRoleToken('');
  sb.rememberArmadaApiAuthOpts({ pin: '221922', meta: { role: 'admin', id: 'logist-a', spaceId: 'sp-arm' } });
}

await okAsync('verify-admin: после отказа по телефону — вход по ИНН space, PATCH assign', async () => {
  const verifyLogins = [];
  let patchCount = 0;
  const sb = loadOrderSaveSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    if (u.includes('/auth/verify-admin') && method === 'POST') {
      const body = JSON.parse(init.body || '{}');
      verifyLogins.push(body.login);
      if (String(body.login).includes('92192')) {
        return jsonResponse(401, { error: 'invalid_credentials' });
      }
      if (body.login === '7802655283') {
        sb.setArmadaApiRoleToken(adminJwt('logist-a'));
        return jsonResponse(200, { token: adminJwt('logist-a'), admin: { id: 'logist-a', spaceId: 'sp-arm' } });
      }
      return jsonResponse(401, { error: 'invalid_credentials' });
    }
    if (u.includes('/admin/orders/ord-assign') && method === 'PATCH') {
      patchCount++;
      const body = JSON.parse(init.body || '{}');
      assert.equal(body.expectedRev, 1);
      return jsonResponse(200, {
        dataEpoch: 5,
        orderId: 'ord-assign',
        rev: 2,
        payload: { dataEpoch: 5, orders: [body.order], spaces: sb.state.spaces, companies: sb.state.companies },
      });
    }
    if (u.includes('/state') && method === 'GET') {
      return jsonResponse(200, { record: { id: 'rec', payload: sb.state } });
    }
    return jsonResponse(404, { error: 'not_found' });
  });
  setupArmadaLogist(sb);
  const r = await sb.persistOrderAssignmentImmediate('ord-assign');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.rev, 2);
  assert.ok(verifyLogins.some((l) => l === '7802655283'), `logins tried: ${verifyLogins.join(',')}`);
  assert.equal(patchCount, 1);
});

await okAsync('persistAdminOrderImmediate: 409 rev_conflict → retry с новым rev', async () => {
  let patchN = 0;
  const sb = loadOrderSaveSandbox(async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    if (u.includes('/auth/verify-admin')) {
      sb.setArmadaApiRoleToken(adminJwt('logist-a'));
      return jsonResponse(200, { token: adminJwt('logist-a'), admin: { id: 'logist-a' } });
    }
    if (u.includes('/state') && method === 'GET') {
      return jsonResponse(200, { record: { id: 'rec', payload: sb.state } });
    }
    if (u.includes('/admin/orders/') && method === 'PATCH') {
      patchN += 1;
      const body = JSON.parse(init.body || '{}');
      if (patchN === 1) return jsonResponse(409, { error: 'rev_conflict', rev: 4 });
      assert.equal(body.expectedRev, 4);
      return jsonResponse(200, {
        dataEpoch: 6,
        orderId: 'ord-assign',
        rev: 5,
        payload: { ...sb.state, dataEpoch: 6 },
      });
    }
    return jsonResponse(404, {});
  });
  setupArmadaLogist(sb);
  const r = await sb.persistAdminOrderImmediate('ord-assign', { isNew: false });
  assert.equal(r.ok, true);
  assert.equal(r.rev, 5);
  assert.equal(patchN, 2);
});

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log('\nИТОГ: persist-order-assignment-immediate tests OK');
