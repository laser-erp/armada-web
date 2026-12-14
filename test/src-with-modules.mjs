/**
 * Исходник для проверок по тексту после разделения кода (02.11): старый файл (admin.js, store.js, app.js…)
 * + все модули core/, cabinets/, platform/ — функция находится, куда бы её ни перенесли.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

export const WEB_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out) {
  // пачка 37: «x-b.js» (вторая половина x.js) — сразу после x.js, как в загрузчике
  const key = (n) => n.replace(/-b\.js$/, '.js\u0001');
  for (const name of readdirSync(dir).sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

let modulesCache = null;
export function modulesSource() {
  if (modulesCache == null) {
    const files = [];
    for (const d of ['core', 'cabinets', 'platform']) {
      try { walk(path.join(WEB_ROOT, d), files); } catch (_) {}
    }
    modulesCache = files.map((f) => `\n/* ${path.relative(WEB_ROOT, f)} */\n${readFileSync(f, 'utf8')}`).join('');
  }
  return modulesCache;
}

/** Файл web-preview + модули (после него). */
export function srcWithModules(rel) {
  return movedFullSource(rel) + modulesSource();
}

/** Текст одной функции по имени — из файла или модулей. */
export function functionSource(name) {
  const all = ['admin.js', 'store.js', 'app.js', 'auth.js'].map((f) => { try { return movedFullSource(f); } catch (_) { return ''; } }).join('\n') + modulesSource();
  const i = all.search(new RegExp(`(async\\s+)?function\\s+${name}\\s*\\(`));
  if (i < 0) return '';
  const next = all.slice(i + 10).search(/\n(async\s+)?function\s+\w+\s*\(/);
  return next < 0 ? all.slice(i) : all.slice(i, i + 10 + next);
}

/** Фаза 7.4: вырезка из srcWithModules не должна переходить в следующий файл (метка конца могла остаться в другом файле). */
export function cutAtFileBoundary(text) {
  const m = text.slice(1).search(/\n\/\* (?:core|cabinets|platform)\/[^\n]*?\.js \*\/\n/);
  return m < 0 ? text : text.slice(0, m + 1);
}
