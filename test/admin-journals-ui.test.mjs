import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { esc: (s) => String(s ?? ''), state: {}, console };
vm.createContext(ctx);
vm.runInContext(movedFullSource('admin-journals-ui.js'), ctx);

assert.match(ctx.formatJournalDateTime('2026-10-18T07:45:00.000Z'), /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
assert.match(ctx.formatJournalPlate('а123вс750'), /А123ВС 750/);

console.log('admin-journals-ui.test.mjs: passed');
