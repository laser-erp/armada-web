/** БАГИ №161: журнал логиста видит отметки медика/механика, пришедшие после первого открытия журнала. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = { console, Date, JSON, Math, structuredClone: (o) => JSON.parse(JSON.stringify(o)) };
vm.createContext(sb);
vm.runInContext('var state = { shifts: [] };', sb);
vm.runInContext(movedFullSource('compliance-journals.js'), sb, { filename: 'compliance-journals.js' });
const sh = { id: 'sh-161', spaceId: 'sp1', driverName: 'Иванов', vehiclePlate: 'А111АА77', startedAt: '2026-11-02T05:00:00Z' };
vm.runInContext(`state.shifts = [${JSON.stringify(sh)}];`, sb);
assert.equal(sb.medicalJournalDataRows('sp1').filter((e) => e.shiftId === 'sh-161' && e.result !== 'ожидает осмотра').length, 0, 'до отметок — пусто');
assert.equal(sb.techControlJournalDataRows('sp1').filter((e) => e.shiftId === 'sh-161').length, 0);
// отметки пришли синхронизацией из кабинетов медика и механика
vm.runInContext(`state.shifts[0].preTripMedical = { at: '2026-11-02T05:10:00Z', result: 'admitted', markedBy: 'QA Медик' };
  state.shifts[0].preTripTech = { at: '2026-11-02T05:20:00Z', allowed: true, responsible: 'QA Механик' };`, sb);
assert.ok(sb.medicalJournalDataRows('sp1').some((e) => e.shiftId === 'sh-161' && e.result === 'допущен'), 'медосмотр в журнале');
assert.ok(sb.techControlJournalDataRows('sp1').some((e) => e.shiftId === 'sh-161'), 'техконтроль в журнале');
const n = sb.techControlJournalDataRows('sp1').filter((e) => e.shiftId === 'sh-161').length;
assert.equal(sb.techControlJournalDataRows('sp1').filter((e) => e.shiftId === 'sh-161').length, n, 'повторный показ — без дублей');
console.log('compliance-journal-backfill-161.test.mjs: passed');
