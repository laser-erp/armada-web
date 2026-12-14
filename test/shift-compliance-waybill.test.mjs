import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const { sandbox: sb } = loadAdminBootScripts('app.js');

// Прогон 27.10 10:38: путевой лист создавался при допуске, но частичный PATCH допуска его не отправлял.
// Тело PATCH собирается из SHIFT_COMPLIANCE_KEYS — проверяем список (он должен совпадать с сервером).
const keys = sb.SHIFT_COMPLIANCE_KEYS || (await import('node:vm')).runInContext('SHIFT_COMPLIANCE_KEYS', sb);
assert.ok(keys.includes('waybill'), 'waybill в полях допуска');
assert.ok(keys.includes('etoDefectFixes'), 'etoDefectFixes в полях допуска');

console.log('shift-compliance-waybill.test.mjs passed');
process.exit(0);
