import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// Евгений 28.10: «Новая организация» и «Настроить кабинет» — только суперадмину
vm.runInContext(`isSuperAdmin=()=>false;`, sb);
assert.equal(sb.superNewOrgFormHtml(), '');
vm.runInContext(`isSuperAdmin=()=>true; state.adminOwnerFilter='all'; openCabinetSettings=(t)=>{ globalThis.__opened=t; };`, sb);
assert.match(sb.superNewOrgFormHtml(), /Завести организацию/);
sb.openSuperCabinetSetup('sp9');
assert.equal(sb.state.adminOwnerFilter, 'sp9', 'суперадмин перешёл в кабинет');
assert.equal(vm.runInContext('globalThis.__opened', sb), 'staff');
console.log('super-new-org-ui.test.mjs passed');
process.exit(0);
