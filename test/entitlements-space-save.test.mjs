import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// №147: сохранение модулей кабинета — только этот кабинет (PATCH /spaces/:id), не всё состояние
vm.runInContext(`globalThis.__calls=[]; persist=()=>__calls.push('persist'); persistCabinetSpaceImmediate=async(sid)=>{ __calls.push('space:'+sid); return {ok:true}; };`, sb);
sb.entitlementsPersistSpace('sp1');
await new Promise((r) => setTimeout(r, 10));
assert.equal(JSON.stringify(vm.runInContext('__calls', sb)), JSON.stringify(['space:sp1']));
console.log('entitlements-space-save.test.mjs passed');
process.exit(0);
