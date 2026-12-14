import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// БАГИ №144: ответ сервера на сохранение, отправленное до выбора машины, не стирает выбранную машину и ЕТО
sb.state.shift = { id: 's1', vehiclePlate: 'QA7140BOR77', odometer: 100, lockEto: true, medStatus: 'admitted', _entityRev: 3 };
sb.state.shifts = [{ ...sb.state.shift }];
await sb.applyShiftApiResponse({ rev: 4, shift: { id: 's1', vehiclePlate: null, odometer: null, medStatus: 'pending', messages: [] } });
assert.equal(sb.state.shift.vehiclePlate, 'QA7140BOR77', 'машина не стёрта');
assert.equal(sb.state.shift.odometer, 100);
assert.equal(sb.state.shift.medStatus, 'admitted');
assert.equal(sb.state.shift._entityRev, 4, 'версия с сервера');
assert.equal(sb.state.shifts[0].vehiclePlate, 'QA7140BOR77');
// заполненное с сервера — применяется
await sb.applyShiftApiResponse({ rev: 5, shift: { id: 's1', vehiclePlate: 'QA7140BOR77', odometer: 120 } });
assert.equal(sb.state.shift.odometer, 120);
console.log('shift-response-keep-local.test.mjs passed');
process.exit(0);
