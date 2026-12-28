import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const boot = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'boot-loader.js'), 'utf8');
assert.match(boot, /SCRIPT_LOAD_BATCH/, 'batched script load');
assert.match(boot, /nextBatch/, 'sequential batches');
assert.match(boot, /SCRIPT_LOAD_TIMEOUT_MS/, 'per-script timeout');
assert.match(boot, /\.catch\(function \(err\) \{ console\.error\('АРМАДА boot-loader', err\); \}\);/, 'падение скрипта не обрывает следующие батчи');
assert.match(boot, /ROUTE_BOOT_MANIFEST/, 'shellScripts lists in boot-*.js');
// 15.12: data-mode читается синхронно (иначе /z/invite/<token> грузил shell и висел на «Загрузка…»)
assert.match(boot, /var BOOT_MODE = '';/, 'режим страницы запоминается синхронно');
assert.match(boot, /BOOT_MODE = \(bootTagNow/, 'data-mode берётся из document.currentScript при исполнении');
assert.match(boot, /var mode = \(tag && tag\.getAttribute\('data-mode'\)\) \|\| BOOT_MODE;/, 'scriptBundle использует сохранённый режим');

console.log('boot-loader-script-batch.test.mjs: passed');
