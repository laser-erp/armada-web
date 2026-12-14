import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = movedFullSource('space-modules.js');

function runWithState(state) {
  const sandbox = {
    state,
    DRIVER: null,
    DRIVER_COMPANY_ID: null,
    findCompanyById: (id) => (state.companies || []).find((c) => c.id === id),
    findDriverRecord: () => null,
    samePersonName: (a, b) => String(a || '').trim() === String(b || '').trim(),
    companyHasRole: (c, role) => (c.roles || []).includes(role),
  };
  vm.runInNewContext(code, sandbox);
  return sandbox;
}

const baseState = { platform: null, companies: [] };

// default: all modules on
{
  const s = runWithState({ ...baseState });
  const m = s.resolveSpaceModules({ id: 'sp1' });
  assert.equal(m.orders_earnings, true);
  assert.equal(m.fuel, true);
}

// owner_basic
{
  const s = runWithState({ ...baseState });
  const sp = { id: 'sp1', productTariffId: 'owner_basic' };
  const m = s.resolveSpaceModules(sp);
  assert.equal(m.orders_earnings, true);
  assert.equal(m.fuel, false);
  assert.equal(m.docs, false);
  const ent = s.resolveEntitlements('owner_driver', sp);
  assert.equal(ent.maxVehicles, 1);
}

// owner_medium
{
  const s = runWithState({ ...baseState });
  const sp = { id: 'sp2', productTariffId: 'owner_medium' };
  const m = s.resolveSpaceModules(sp);
  assert.equal(m.fuel, true);
  assert.equal(m.exchange, true);
  assert.equal(m.branding, false);
  assert.equal(m.counterparties, false);
  assert.equal(s.resolveMaxVehiclesForSpace(sp), 3);
}

{
  const s = runWithState({ ...baseState });
  const sp = { id: 'sp3', productTariffId: 'owner_max' };
  const m = s.resolveSpaceModules(sp);
  assert.equal(m.branding, true);
}

// owner_basic — без биржи
{
  const s = runWithState({ ...baseState });
  const m = s.resolveSpaceModules({ productTariffId: 'owner_basic' });
  assert.equal(m.exchange, false);
}

// старый каталог в state (без exchange в features) → Средний с биржей
{
  const legacy = {
    version: 1,
    features: [
      { key: 'orders_earnings', roles: ['owner_driver'] },
      { key: 'fuel', roles: ['owner_driver'] },
      { key: 'docs', roles: ['owner_driver'] },
    ],
    tariffs: [
      {
        id: 'owner_basic',
        role: 'owner_driver',
        modules: ['orders_earnings'],
        maxVehicles: 1,
      },
      {
        id: 'owner_medium',
        role: 'owner_driver',
        modules: ['orders_earnings', 'fuel', 'docs'],
        maxVehicles: 3,
      },
    ],
  };
  const st = { ...baseState, platform: { entitlements: legacy } };
  const s = runWithState(st);
  const med = s.resolveSpaceModules({ productTariffId: 'owner_medium' });
  const basic = s.resolveSpaceModules({ productTariffId: 'owner_basic' });
  assert.equal(med.exchange, true);
  assert.equal(basic.exchange, false);
}

{
  const st = {
    ...baseState,
    vehicles: [{ id: 'v1', spaceId: 'sp-o' }],
  };
  const s = runWithState(st);
  const ownerSp = { id: 'sp-o', cabinetKind: 'owner_driver', productTariffId: 'owner_basic' };
  const lim = s.ownerDriverVehicleLimitGuard(ownerSp);
  assert.equal(lim.ok, false);
  assert.match(lim.message, /смените тариф/i);
}

// owner_max
{
  const s = runWithState({ ...baseState });
  const sp = { id: 'sp3', productTariffId: 'owner_max' };
  const m = s.resolveSpaceModules(sp);
  assert.equal(m.maintenance, true);
  assert.equal(s.resolveEntitlements('owner_driver', sp).maxVehicles, 10);
}

// legacy id medium → owner_medium
{
  const s = runWithState({ ...baseState });
  const m = s.resolveSpaceModules({ productTariffId: 'medium' });
  assert.equal(m.docs, true);
  assert.equal(m.counterparties, false);
}

// moduleOverrides on space
{
  const s = runWithState({ ...baseState });
  const sp = {
    productTariffId: 'owner_max',
    moduleOverrides: { fuel: false },
  };
  const m = s.resolveSpaceModules(sp);
  assert.equal(m.fuel, false);
  assert.equal(m.docs, true);
}

// ownerPaidUntil / pilot fallback
{
  const s = runWithState({ ...baseState });
  const sp = {
    id: 'sp-own',
    cabinetKind: 'owner_driver',
    ownerPilotEndsAt: '2030-01-15T00:00:00.000Z',
  };
  assert.equal(s.ownerPaidUntilIsoFromSpace(sp), '2030-01-15T00:00:00.000Z');
  const st = s.ownerSubscriptionStatusForSpace(sp, Date.parse('2029-12-01T00:00:00.000Z'));
  assert.equal(st.phase, 'active');
  s.extendOwnerPaidUntilOnSpace(sp, 30);
  assert.ok(sp.ownerPaidUntil);
  assert.equal(sp.ownerPaidUntil, sp.ownerPilotEndsAt);
}

// пробный период частника: все модули и лимит «Максимального» до окончания, потом — тариф (решение Евгения 02.11)
{
  const s2 = runWithState({ ...baseState });
  const future = new Date(Date.now() + 10 * 86400000).toISOString();
  const past = new Date(Date.now() - 86400000).toISOString();
  const trial = { id: 'sp-t', cabinetKind: 'owner_driver', productTariffId: 'owner_basic', ownerTrial: true, ownerPilotEndsAt: future, ownerPaidUntil: future };
  const m = s2.resolveSpaceModules(trial);
  ['orders_earnings', 'fuel', 'docs', 'counterparties', 'maintenance', 'exchange', 'branding'].forEach((k) => assert.equal(m[k], true, `trial: ${k}`));
  assert.equal(m.medical, false, 'opt-in модули на пробном не включаются');
  assert.equal(s2.resolveEntitlements('owner_driver', trial).maxVehicles, 10);
  const ended = { ...trial, ownerPilotEndsAt: past, ownerPaidUntil: past };
  assert.equal(s2.resolveSpaceModules(ended).fuel, false, 'после окончания — тариф owner_basic');
  assert.equal(s2.resolveEntitlements('owner_driver', ended).maxVehicles, 1);
  assert.equal(s2.resolveSpaceModules({ ...trial, ownerTrial: false }).fuel, false, 'ownerTrial:false — не пробный');
  const c5 = new Date(Date.now() - 5 * 86400000).toISOString();
  const e30 = new Date(Date.now() + 25 * 86400000).toISOString();
  assert.equal(s2.resolveSpaceModules({ cabinetKind: 'owner_driver', productTariffId: 'owner_basic', createdAt: c5, ownerPilotEndsAt: e30, ownerPaidUntil: e30 }).fuel, true, 'старая регистрация без флага');
  const e60 = new Date(Date.now() + 55 * 86400000).toISOString();
  assert.equal(s2.resolveSpaceModules({ cabinetKind: 'owner_driver', productTariffId: 'owner_basic', createdAt: c5, ownerPilotEndsAt: e60, ownerPaidUntil: e60 }).fuel, false, 'оплата продлена — тариф');
}

console.log('space-entitlements.test.mjs: ok');
