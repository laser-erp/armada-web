import { srcWithModules } from './src-with-modules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store

assert.match(store, /kind==='self_signup'/, 'self_signup kind');
assert.match(store, /function pendingSelfSignupLeads/, 'pendingSelfSignupLeads');
assert.match(store, /function blockSelfSignupLead/, 'blockSelfSignupLead');

console.log('self-signup-leads.test.mjs: passed');
