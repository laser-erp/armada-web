import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(path.join(root, 'owner-register.html'), 'utf8');

assert.doesNotMatch(html, /owner-reg-plate/, 'госномер не в регистрации');
assert.doesNotMatch(html, /owner-reg-body/, 'тип кузова не в регистрации');
assert.match(html, /id="owner-reg-name"/, 'ФИО в форме');
assert.match(html, /owner-register\.js/, 'скрипт регистрации');
assert.doesNotMatch(html, /fleet-body-height\.js/, 'высоты только в кабинете');

console.log('owner-register-form.test.mjs: ok');
