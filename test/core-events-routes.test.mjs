import { movedFullSource } from './app-core-parts.mjs';
/**
 * Фаза 7.1 (02.11): ядро шлёт события 'sync:pulled:*', кабинеты подписываются.
 * На каждом маршруте, где загружены экраны кабинета, должен быть загружен и его обработчик — иначе экран
 * молча перестанет обновляться после синхронизации. И ядро больше не зовёт эти функции напрямую.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { realBootFiles } from './real-boot-files.mjs';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => { try { return movedFullSource(f); } catch (_) { return ''; } }; // 7.4: части + остаток
const defines = (files, fn) => files.some((f) => new RegExp(`^(async\\s+)?function\\s+${fn}\\s*\\(`, "m").test(read(f)));

const EVENTS = [
  { ev: 'sync:pulled:driver', handler: 'cabinets/driver-employee/blocks/driver-sync-refresh.js', screens: ['showCabinet', 'renderChat', 'restoreOrderWorkflow'] },
  { ev: 'sync:pulled:admin', handler: 'cabinets/tk/roles/logist/blocks/inbox-kanban/logist-sync-refresh.js', screens: ['openDetail', 'openVehicleCard'] },
  { ev: 'sync:pulled:customer', handler: 'cabinets/customer/blocks/portal/customer-sync-refresh.js', screens: ['renderCustomerPortal'] },
];
const ROUTES = ['/', '/a/', '/v/', '/o/', '/z/', '/z/abc/'];

test('обработчик события загружен там, где загружены экраны кабинета', () => {
  for (const route of ROUTES) {
    const files = realBootFiles(route);
    assert.ok(files.indexOf('core/core-events.js') >= 0 && files.indexOf('core/core-events.js') < files.indexOf('core/sync/sync-core.js'), `${route}: core-events до sync-core`);
    for (const e of EVENTS) {
      if (e.screens.some((fn) => defines(files, fn))) {
        assert.ok(files.includes(e.handler), `${route}: есть экраны (${e.screens.join(', ')}), нет ${e.handler}`);
        assert.ok(files.indexOf(e.handler) > files.indexOf('core/core-events.js'), `${route}: ${e.handler} после core-events`);
      }
    }
  }
});

test('sync-core не зовёт экраны кабинетов напрямую', () => {
  const src = read('core/sync/sync-core.js');
  for (const fn of ['restoreOrderWorkflow', 'renderChat', 'renderInput', 'showOrders', 'showCabinet', 'openDetail', 'openVehicleCard', 'renderCustomerPortal', 'maybeNotifyCustomerOrderUpdates', 'driverNormalizeShiftMessages']) {
    assert.doesNotMatch(src, new RegExp(`(?<![\\w.'])${fn}\\s*\\(`), `sync-core: прямой вызов ${fn}`);
  }
  for (const e of EVENTS) assert.match(src, new RegExp(`armadaCoreEmit\\('${e.ev}'`), `sync-core шлёт ${e.ev}`);
});

test('вход админа не рисует кабинеты механика/медика напрямую', () => {
  const src = read('core/session/admin-auth.js');
  assert.doesNotMatch(src, /(?<![\w.'])renderStaffMechanic\s*\(/);
  assert.doesNotMatch(src, /(?<![\w.'])renderStaffMedical\s*\(/);
  assert.match(read('cabinets/tk/roles/mechanic/blocks/compliance/mechanic-compliance.js'), /armadaCoreOn\('admin:opened:mechanic'/);
  assert.match(read('cabinets/tk/roles/medic/blocks/compliance/medic-compliance.js'), /armadaCoreOn\('admin:opened:medical'/);
});

test('armadaCoreEmit: по порядку, сразу, ошибка не глушится', () => {
  const sb = {};
  vm.createContext(sb);
  vm.runInContext(read('core/core-events.js'), sb);
  const log = [];
  vm.runInContext('armadaCoreOn("x", (d) => __log.push("a" + d.n)); armadaCoreOn("x", (d) => __log.push("b" + d.n));', Object.assign(sb, { __log: log }));
  assert.equal(vm.runInContext('armadaCoreEmit("x", { n: 1 })', sb), 2);
  assert.deepEqual(log, ['a1', 'b1']);
  assert.equal(vm.runInContext('armadaCoreEmit("нет", {})', sb), 0);
  vm.runInContext('armadaCoreOn("err", () => { throw new Error("boom"); })', sb);
  assert.throws(() => vm.runInContext('armadaCoreEmit("err", {})', sb), /boom/);
});
