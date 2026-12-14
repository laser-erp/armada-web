import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const { sandbox: sb } = loadAdminBootScripts('app.js');

// Прогон 27.10 10:09: копия с сервера пришла раньше, чем дошёл «Выехал с погрузки» — отметка водителя пропадала.
const server = { id: 'o-left', departOdometer: 100, startOdometer: 118, departAt: '2026-10-27T07:12:00Z', arrivedAt: '2026-10-27T07:13:00Z' };
const local = { ...server, loadedDepartAt: '2026-10-27T07:13:57Z' };
sb.state = { orders: [server] };
sb.mergeTwoOrderCopies(server, local);
assert.equal(server.loadedDepartAt, '2026-10-27T07:13:57Z');
assert.ok(sb.orderProgressScore(local) > sb.orderProgressScore({ ...server, loadedDepartAt: undefined }));

console.log('driver-left-loading-merge.test.mjs passed');
