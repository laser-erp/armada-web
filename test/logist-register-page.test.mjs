import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

assert.ok(existsSync(path.join(root, 'logist-register.html')), 'logist-register.html');
assert.ok(existsSync(path.join(root, 'logist-register.js')), 'logist-register.js');

const html = readFileSync(path.join(root, 'logist-register.html'), 'utf8');
assert.match(html, /redesign-light\.css/, 'redesign-light');
assert.match(html, /themes\.js/, 'themes.js');
assert.match(html, /logist-reg-form/, 'form id');

const js = readFileSync(path.join(root, 'logist-register.js'), 'utf8');
assert.match(js, /register-logist-cabinet/, 'API path');
assert.doesNotMatch(js, /loginAdmin/, 'must not touch loginAdmin');

console.log('logist-register-page.test.mjs: passed');
