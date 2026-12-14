import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

assert.ok(existsSync(path.join(root, 'carrier-register.html')), 'carrier-register.html');
const html = readFileSync(path.join(root, 'carrier-register.html'), 'utf8');
assert.match(html, /logist-register\.css/, 'shared register styles');
assert.match(html, /logist-reg-form/, 'form id');
assert.match(html, /logist-register\.js/, 'register script');
assert.match(html, /транспортной компании/i, 'TK title');

console.log('carrier-register-page.test.mjs: passed');
