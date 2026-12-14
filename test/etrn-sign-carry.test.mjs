import assert from 'node:assert/strict';
import { loadAdminBootScripts } from './admin-boot-harness.mjs';
import vm from 'node:vm';

const { sandbox: sb } = loadAdminBootScripts('app.js');
// БАГИ №148: пока летело прошлое сохранение, ответ сервера заменил заявку (t4=pending) — подпись не должна потеряться
vm.runInContext(`currentAdmin={id:'adm1', name:'Л', spaceId:'sp1'}; ensureArmadaApiToken=async()=>({}); armadaApiTokenRole=()=>'admin'; navigator.onLine=true;`, sb);
const signed = { id: 'o1', spaceId: 'sp1', _entityRev: 14, etrn: { tituls: { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'signed' }, titulsSignedAt: { t4: '2026-10-28T11:48:00Z' } } };
sb.state.orders = [signed];
const sent = [];
sb.awaitSyncPushInFlightCapped = async () => {
  // ответ прошлого сохранения: серверная копия без подписи T4
  sb.state.orders = [{ id: 'o1', spaceId: 'sp1', _entityRev: 15, etrn: { tituls: { t1: 'signed', t2: 'signed', t3: 'pending', t4: 'pending' } } }];
};
sb.postAdminOrderPayload = async (order) => { sent.push(JSON.parse(JSON.stringify(order.etrn.tituls))); return { res: { ok: true, status: 200 }, data: { orderId: 'o1', rev: 16 } }; };
sb.applyAdminOrderApiResponse = async () => {};
await sb.persistAdminOrderImmediate(signed, { isNew: false });
assert.equal(sent.length, 1);
assert.equal(sent[0].t4, 'signed', 'T4 ушёл подписанным');
// обратного нет: неподписанный в отправляемом не «отменяет» подпись
assert.equal(sb.carryOrderEtrnSignatures({ etrn: { tituls: { t4: 'pending' } } }, { etrn: { tituls: { t4: 'signed' } } }), false);
console.log('etrn-sign-carry.test.mjs passed');
process.exit(0);
