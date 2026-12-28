import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

// 28.12.2026: если у водителя в локальном state нет его компании, GET /state идёт без If-None-Match,
// чтобы сервер отдал полный слепок со space/modules, а не 304 со старым кэшем.
const { sandbox: sb } = loadAdminBootScripts('app.js');
sb.dedicatedEntryMode = () => 'driver';
sb.armadaAdminIsSuperSession = () => false;
sb.armadaAdminCabinetSessionActive = () => false;
sb.armadaAdminJwtMatchesSession = () => true;
sb.decodeArmadaJwtPayload = () => ({ role: 'driver', spaceId: 'sp1' });
sb.armadaApiToken = () => 'tok';
vm.runInContext("pbRecordId='rec1';", sb);
sb.state.spaces = [{ id: 'sp1' }];
sb.state.shifts = [{ id: 'sh1', spaceId: 'sp1' }];
sb.state.orders = [{ id: 'o1' }];

assert.equal(sb.armadaDriverOwnSpaceMissing(), false);
assert.equal(sb.armadaMaySendStateIfNoneMatch(), true, 'space есть — ETag можно слать');

sb.state.spaces = [];
assert.equal(sb.armadaDriverOwnSpaceMissing(), true);
assert.equal(sb.armadaMaySendStateIfNoneMatch(), false, 'space нет — только полный GET');

// нет открытой смены — companyId берём из JWT водителя
sb.state.shift = { id: 'sh2', spaceId: 'sp1' };
sb.state.spaces = [];
assert.equal(sb.armadaMaySendStateIfNoneMatch(), false);
sb.state.shift = null;
assert.equal(sb.armadaDriverOwnSpaceMissing(), true, 'space из JWT тоже проверяется');

// чужая компания в state не считается «своей»
sb.state.spaces = [{ id: 'other' }];
assert.equal(sb.armadaDriverOwnSpaceMissing(), true);
sb.state.spaces = [{ id: 'sp1' }];
assert.equal(sb.armadaDriverOwnSpaceMissing(), false);
console.log('driver-space-etag.test.mjs passed');
process.exit(0);
