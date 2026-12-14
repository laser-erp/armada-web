import { srcWithModules } from './src-with-modules.mjs';
/** №171: normalizeCompany сохраняет банк, пришедший с сервера вложенным объектом (без плоских полей). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = srcWithModules('app.js') /* фаза 7.4: функции — в core/app */;
const grab = (name) => { const i = src.indexOf(`function ${name}(`); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); };
const body = grab('normalizeCompany');
const i = body.indexOf('  const flatBank');
const j = body.indexOf('out.bank=bank;') + 'out.bank=bank;'.length;
assert.ok(i > 0 && j > i, 'блок банка найден');
const fn = new Function(grab('normalizeCompanyBank') + '\nreturn function(c){ const out={};\n' + body.slice(i, j) + '\nreturn out; }')();
const nested = fn({ bank: { bankName: 'Сбербанк', bankBik: '044030653', bankAccount: '40802810755000028174', bankCorrAccount: '30101810500000000653' } });
assert.equal(nested.bank.bankBik, '044030653', 'вложенный банк сохранён');
const flat = fn({ bankBik: '044525225', bank: { bankBik: '044030653' } });
assert.equal(flat.bank.bankBik, '044525225', 'плоские поля формы важнее (новое значение)');
assert.equal(fn({}).bank, undefined, 'без банка — нет поля');
console.log('ok company-nested-bank-kept');
