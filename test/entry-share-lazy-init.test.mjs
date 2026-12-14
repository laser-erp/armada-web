import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const js = readFileSync(path.join(root, 'entry-share.js'), 'utf8');

assert.match(js, /function openShareSheet[\s\S]*initShareSheet/, 'openShareSheet ensures share-sheet DOM');

console.log('entry-share-lazy-init.test.mjs: passed');
