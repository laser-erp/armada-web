/** №171: реквизиты частника (компания + водитель) пишутся на сервер через entity API, а не только общим PATCH /state. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sent = [];
const ctx = {
  console,
  API_BASE: 'https://api.test',
  state: { companies: [{ id: 'c1', bank: { bankBik: '044030653' } }], drivers: [{ id: 'd1', snils: '145-378-926 97', accountKind: 'owner_driver' }] },
  upsertFleetEntityOnServer: async (kind, item) => { sent.push([kind, item.id]); return { ok: true }; },
};
vm.createContext(ctx);
vm.runInContext(readFileSync(path.join(WP, 'cabinets/owner-driver/blocks/owner-driver-cabinet-part06-requisites.js'), 'utf8'), ctx);
let r = await ctx.ownerDriverRequisitesPushServer('c1', 'd1');
assert.equal(r.ok, true);
assert.deepEqual(sent, [['driver', 'd1'], ['company', 'c1']]);

ctx.upsertFleetEntityOnServer = async () => ({ ok: false, message: 'HTTP 409' });
r = await ctx.ownerDriverRequisitesPushServer('c1', 'd1');
assert.equal(r.ok, false);
assert.equal(r.message, 'HTTP 409', 'ошибка сервера видна частнику');
console.log('ok owner-requisites-push-server');
