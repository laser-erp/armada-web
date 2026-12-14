import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { readOwnerDriverCabinetSource } from './owner-driver-cabinet-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const od = readOwnerDriverCabinetSource();
const sm = movedFullSource('space-modules.js');

assert.match(sm, /exchange/, 'exchange in space-modules');
assert.match(sm, /lowestOwnerTariffLabelWithModule/, 'tariff hint helper');
assert.match(od, /renderOwnerDriverExchange/, 'exchange screen');
assert.match(od, /renderOwnerDriverTariff/, 'tariff screen');
assert.match(od, /od-nav-profile/, 'profile nav');
assert.match(od, /ownerDriverExchangeLockMessage/, 'lock message fn');
assert.match(od, /od-ex-change-tariff/, 'change tariff button on locked exchange');
assert.match(od, /if\(ex\) ex\.hidden=false/, 'exchange tab always visible');
assert.match(od, /ownerDriverWireExchangeLockedPanel/, 'locked exchange panel');
assert.match(od, /od-veh-save/, 'vehicle params save in /o/ machine tab');
assert.match(od, /vehicleMissingRequiredParams/, 'required vehicle params check');

const state = {
  platform: {},
  spaces: [{ id: 'sp1', name: 'ИП Тест', cabinetKind: 'owner_driver', productTariffId: 'owner_basic' }],
  companies: [{ id: 'co1', name: 'ИП Тест', spaceId: 'sp1', roles: ['own'] }],
  drivers: [{ id: 'd1', name: 'Тест', companyId: 'co1', spaceId: 'sp1', accountKind: 'owner_driver' }],
};
const sandbox = {
  state,
  DRIVER: 'Тест',
  DRIVER_COMPANY_ID: 'co1',
  OWNER_DRIVER_ROLE: 'owner_driver',
  findCompanyById: (id) => state.companies.find((c) => c.id === id),
  findDriverRecord: () => state.drivers[0],
  samePersonName: () => true,
  companyHasRole: (c, r) => (c.roles || []).includes(r),
  armadaApiTokenRole: () => 'owner_driver',
  decodeArmadaJwtPayload: () => ({ role: 'owner_driver', spaceId: 'sp1', companyId: 'co1' }),
};
vm.createContext(sandbox);
vm.runInContext(sm, sandbox);

assert.equal(sandbox.lowestOwnerTariffLabelWithModule('exchange'), 'Средний', 'exchange tier label');
assert.equal(sandbox.spaceModuleEnabled(state.spaces[0], 'exchange'), false, 'basic: no exchange');
assert.equal(sandbox.spaceModuleEnabled({ ...state.spaces[0], productTariffId: 'owner_medium' }, 'exchange'), true, 'medium: exchange');

console.log('owner-driver-exchange-ui.test.mjs: ok');
