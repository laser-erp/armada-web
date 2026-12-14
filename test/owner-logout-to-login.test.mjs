/** №171: «Выход» у частника на /o ведёт на экран входа частника и снимает флаг сессии частника. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const calls = [];
const ctx = {
  console,
  state: {},
  armadaConfirm: async () => true,
  openShiftBlocksExit: () => false,
  driverFlushPersistAndPushServer: async () => { await null; calls.push('flush'); return { ok: true }; },
  setTimeout: (f) => 0,
  clearDriverSession: () => calls.push('clearDriver'),
  clearOwnerDriverSessionFlag: () => calls.push('clearOwnerFlag'),
  isDriverFromAdmin: () => false,
  getEntryMode: () => 'owner',
  openDriverLogin: () => calls.push('driverLogin'),
  openOwnerLogin: () => calls.push('ownerLogin'),
  armadaGoPublicLanding: () => calls.push('landing'),
};
vm.createContext(ctx);
vm.runInContext(readFileSync(path.join(WP, 'cabinets/driver-employee/blocks/driver-cabinet-part05-chat.js'), 'utf8'), ctx);
await ctx.leaveDriverMode();
assert.deepEqual(calls, ['flush', 'clearDriver', 'clearOwnerFlag', 'ownerLogin'], 'частник: сначала отправка, потом выход');

calls.length = 0;
ctx.getEntryMode = () => 'driver';
await ctx.leaveDriverMode();
assert.deepEqual(calls, ['clearDriver', 'clearOwnerFlag', 'driverLogin'], 'водитель /v — как раньше, без ожидания отправки');
console.log('ok owner-logout-to-login');
