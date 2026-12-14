import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// БАГИ №140 (R-SETUP 11:42): ответ сервера на сохранение карточки заменяет её в state без PIN — PIN брать до сохранения
vm.runInContext(`ensureArmadaApiToken=async()=>({});`, sb);
sb.state.companies = [{ id: 'co1', name: 'QA', roles: ['customer'], portalEnabled: true, portalPhone: '+79000001234', portalPin: '123456' }];
sb.state.drivers = [{ id: 'd1', name: 'Иванов', pin: '4321' }];
const pins = [];
sb.upsertFleetEntityOnServer = async (kind, item) => {
  if (kind === 'company') sb.state.companies = [{ id: 'co1', name: 'QA', roles: ['customer'], portalEnabled: true, portalPhone: '+79000001234' }];
  if (kind === 'driver') sb.state.drivers = [{ id: 'd1', name: 'Иванов' }];
  return { ok: true };
};
sb.armadaApiSetCustomerPortalPin = async (id, pin) => { pins.push(['co', id, pin]); return { ok: true }; };
sb.armadaApiSetDriverPin = async (id, pin) => { pins.push(['drv', id, pin]); return { ok: true }; };
const r = await sb.persistAdminFleetEntityImmediate('company', 'co1');
assert.equal(r.ok, true);
assert.deepEqual(pins[0], ['co', 'co1', '123456'], 'PIN заказчика ушёл, хотя ответ сервера уже без PIN');
await sb.persistAdminFleetEntityImmediate('driver', 'd1');
assert.deepEqual(pins[1], ['drv', 'd1', '4321'], 'PIN водителя тоже');
// портал выключен — PIN не шлём
pins.length = 0;
sb.state.companies = [{ id: 'co1', roles: ['customer'], portalEnabled: false, portalPin: '123456' }];
await sb.persistAdminFleetEntityImmediate('company', 'co1');
assert.equal(pins.length, 0);
console.log('customer-portal-pin-send.test.mjs passed');
process.exit(0);
