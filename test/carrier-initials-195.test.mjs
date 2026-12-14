// БАГИ №195: значок перевозчика на входе заказчика — без формы собственности и кавычек.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const WP = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const src = readFileSync(path.join(WP, 'entry-share.js'), 'utf8');
const fnSrc = src.slice(src.indexOf('function carrierInitials'), src.indexOf('function portalScopeCarrierSpace'));
const sb = {}; vm.createContext(sb); vm.runInContext(fnSrc, sb);
test('ООО «Армада» → А', () => assert.equal(sb.carrierInitials('ООО «Армада»'), 'А'));
test('ИП Наволоцкий Евгений → НЕ', () => assert.equal(sb.carrierInitials('ИП Наволоцкий Евгений'), 'НЕ'));
test('ТК «Север Транс» → СТ', () => assert.equal(sb.carrierInitials('ТК «Север Транс»'), 'СТ'));
test('пусто и одни кавычки → А', () => { assert.equal(sb.carrierInitials(''), 'А'); assert.equal(sb.carrierInitials('ООО «»'), 'А'); });
