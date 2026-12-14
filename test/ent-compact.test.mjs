/** «Модули кабинетов» компактно (Евгений 18.11): тестовые кабинеты прогонов — в свёрнутой группе, настоящие — сверху. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sb = vm.createContext({});
vm.runInContext(readFileSync(path.join(root, 'core/admin-entitlements/aent-compact.js'), 'utf8'), sb);
const t = (name) => vm.runInContext(`entIsTestSpace(${JSON.stringify({ name })})`, sb);
for (const n of ['QA Частник 1', 'BW-202611 ТК 3', 'ООО Тема Снимок', 'ИП Смок Тест', 'qa-owner-5', 'RP18 архив']) assert.equal(t(n), true, n);
for (const n of ['ООО «Армада»', 'ИП Наволоцкий Е.Н.', 'ИП Корнилов А. В.', 'ООО «Квадрат»', 'ООО Аква']) assert.equal(t(n), false, n);
console.log('ent-compact.test.mjs: OK');
