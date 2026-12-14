import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// №146: бухгалтер — своя роль; права по шаблону
vm.runInContext(`currentAdmin={id:'a1', name:'Бух', staffRole:'accountant', spaceId:'sp1'}; isSuperAdmin=()=>false;`, sb);
assert.equal(sb.currentStaffRoleId(), 'accountant');
assert.equal(sb.currentStaffCan('orders.edit'), false);
assert.equal(sb.currentStaffCan('billing.edit'), true);
vm.runInContext(`currentAdmin.staffRole='logist';`, sb);
assert.equal(sb.currentStaffCan('orders.edit'), true);
vm.runInContext(`currentAdmin.staffRole='кто-то';`, sb);
assert.equal(sb.currentStaffRoleId(), 'logist');
console.log('staff-permissions-ui.test.mjs passed');
process.exit(0);
