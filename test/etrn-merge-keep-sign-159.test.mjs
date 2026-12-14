/** БАГИ №159: слияние с копией, где прогресс рейса выше, не теряет локально подписанный T2. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = { console, structuredClone: (o) => JSON.parse(JSON.stringify(o)) };
vm.createContext(sb);
const guards = movedFullSource('core/order/order-guards.js');
const entity = movedFullSource('core/sync/sync-entity.js');
const carry = entity.slice(entity.indexOf('function carryOrderEtrnSignatures('), entity.indexOf('function carryOrderCancellationFields('));
vm.runInContext(`
  var state = { orders: [] };
  function snapshotOrderBookAndLink(){ return null; }
  function restoreOrderBookAndLinkIfLost(){}
  function orderAssignmentSnapshot(){ return {}; }
  function mergeOrderAssignmentFields(){ return false; }
  function restoreOrderAssignmentIfLost(){ return false; }
  function etrnTitulSignedScore(e){ return ['t1','t2','t3','t4'].filter((k) => e && e.tituls && e.tituls[k] === 'signed').length; }
  function mergeOrderEtrn(cur, lo){ return false; }
  function refreshEtrnOrderStatus(){}
  ${carry}
  ${guards.slice(guards.indexOf('function mergeTwoOrderCopies('), guards.indexOf('function mergeRemoteShiftClosures('))}
  function orderProgressScore(o){ return o.loadedDepartAt ? 5 : 1; }
`, sb);
const local = { id: 'o1', etrn: { tituls: { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'pending' }, titulsSignedAt: { t2: '2026-11-02T03:00:00Z' } } };
const remote = { id: 'o1', loadedDepartAt: '2026-11-02T02:59:00Z', etrn: { tituls: { t1: 'signed', t2: 'pending', t3: 'pending', t4: 'pending' } } };
assert.equal(sb.mergeTwoOrderCopies(local, remote), true);
assert.equal(local.loadedDepartAt, '2026-11-02T02:59:00Z', 'прогресс рейса с сервера взят');
assert.equal(local.etrn.tituls.t2, 'signed', 'локальная подпись T2 не потеряна');
assert.equal(local.etrn.titulsSignedAt.t2, '2026-11-02T03:00:00Z');
assert.notEqual(local.etrn, remote.etrn, 'ЭТрН не общий объект с серверной копией');
assert.equal(remote.etrn.tituls.t2, 'pending', 'серверная копия не изменена');
console.log('etrn-merge-keep-sign-159.test.mjs: passed');
