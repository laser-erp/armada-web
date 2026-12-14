/** БАГИ №230: разбор груза из чата заказчика — без артефактов «, , м» и с габаритами/весом. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = { console };
vm.createContext(sb);
vm.runInContext(readFileSync(path.join(WP, 'cabinets/customer/blocks/orders-chat/customer-chat-cargo-items.js'), 'utf8'), sb);

const p = (t) => sb.customerChatParseCargoInput(t);

const r = p('Стройматериалы, 2 т, 3 x 2 x 2 м');
assert.equal(r.text, 'Стройматериалы', 'без «, , м» в названии');
assert.equal(r.weightValue, '2');
assert.equal(r.weightUnit, 't');
assert.equal(r.reqLengthM, '3');
assert.equal(r.reqWidthM, '2');
assert.equal(r.reqHeightM, '2');

assert.equal(p('Песок 5 т').text, 'Песок');
assert.equal(p('Песок 5 т').weightValue, '5');

const r2 = p('Мебель, 300 кг, 1.2 x 0.8 x 1.5 м, 2 места');
assert.equal(r2.weightUnit, 'kg');
assert.equal(r2.reqHeightM, '1.5');
assert.equal(r2.places, '2');

assert.equal(p('Молоко 20 л').text, 'Молоко 20 л', 'непонятное не вырезаем и не ломаем');

console.log('customer-chat-cargo-parse.test.mjs: passed');
