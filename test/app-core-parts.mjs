/**
 * Фаза 7.4: функции app.js перенесены в core/app/* (boot-loader APP_CORE_PARTS — сразу перед app.js).
 * Песочницы, которые грузят app.js сами, грузят эти файлы перед ним.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BOOT = readFileSync(path.join(WP, 'boot-loader.js'), 'utf8');
const m = BOOT.match(/var APP_CORE_PARTS = \[([\s\S]*?)\];/);
const APP_BASE_PARTS = m ? [...m[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]) : [];
/** + остаток app.js (APP_REST_PARTS, фаза 7.4 09.11, пачка 25) — тоже сразу перед app.js */
const mapp = BOOT.match(/var APP_REST_PARTS = \[([\s\S]*?)\];/);
export const APP_CORE_PARTS = APP_BASE_PARTS.concat(mapp ? [...mapp[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]) : []).filter((f) => !/-head-\d+\.js$/.test(f)); // куски-начала app.js — только вместе с app.js

/** run(code, filename) — например (c, f) => vm.runInNewContext(c, sandbox, { filename: f }) */
export function loadAppCoreParts(run) {
  for (const f of APP_CORE_PARTS) run(readFileSync(path.join(WP, f), 'utf8'), f);
}

/** Фаза 7.4: функции store.js перенесены в core/store/* (boot-loader STORE_PARTS — сразу ПЕРЕД store.js). */
const ms = BOOT.match(/var STORE_PARTS = \[([\s\S]*?)\];/);
const STORE_BASE_PARTS = ms ? [...ms[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]) : [];
/** + остаток store.js (STORE_REST_PARTS, фаза 7.4 09.11) — тоже сразу перед store.js */
const mrest = BOOT.match(/var STORE_REST_PARTS = \[([\s\S]*?)\];/);
export const STORE_PARTS = STORE_BASE_PARTS.concat(mrest ? [...mrest[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]) : []).filter((f) => !/-head-\d+\.js$/.test(f)); // куски-начала store.js (пачка 33) — только вместе с store.js (movedFullSource)

/** run(code, filename) — грузить перед store.js */
export function loadStoreParts(run) {
  for (const f of STORE_PARTS) run(readFileSync(path.join(WP, f), 'utf8'), f);
}

/** Фаза 7.4: функции order-documents.js → core/order-documents/* (boot-loader ORDER_DOCS_PARTS — сразу ПЕРЕД order-documents.js). */
const mo = BOOT.match(/var ORDER_DOCS_PARTS = \[([\s\S]*?)\];/);
export const ORDER_DOCS_PARTS = mo ? [...mo[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]) : [];

/** run(code, filename) — грузить перед order-documents.js */
export function loadOrderDocsParts(run) {
  for (const f of ORDER_DOCS_PARTS) run(readFileSync(path.join(WP, f), 'utf8'), f);
}

/** Фаза 7.4: функции etrn.js → core/etrn/* (boot-loader ETRN_PARTS — сразу ПЕРЕД etrn.js). */
const me = BOOT.match(/var ETRN_PARTS = \[([\s\S]*?)\];/);
export const ETRN_PARTS = me ? [...me[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]) : [];

/** run(code, filename) — грузить перед etrn.js */
export function loadEtrnParts(run) {
  for (const f of ETRN_PARTS) run(readFileSync(path.join(WP, f), 'utf8'), f);
}

/** Исходник etrn.js целиком, как раньше: части + остаток (для песочниц, режущих по функциям). */
export function etrnFullSource() {
  return [...ETRN_PARTS, 'etrn.js'].map((f) => readFileSync(path.join(WP, f), 'utf8')).join('\n');
}

/** Фаза 7.4: функции admin-runs.js → core/admin-runs/* (boot-loader ADMIN_RUNS_PARTS — сразу ПЕРЕД admin-runs.js). */
const mr = BOOT.match(/var ADMIN_RUNS_PARTS = \[([\s\S]*?)\];/);
export const ADMIN_RUNS_PARTS = mr ? [...mr[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]) : [];

/** Исходник admin-runs.js целиком: части + остаток (для песочниц). */
export function adminRunsFullSource() {
  return [...ADMIN_RUNS_PARTS, 'admin-runs.js'].map((f) => readFileSync(path.join(WP, f), 'utf8')).join('\n');
}

/** Фаза 7.4: все пары [исходный файл, список частей] из boot-loader MOVED_PARTS. */
export const MOVED_PARTS = [...BOOT.matchAll(/\['([^']+\.js)', ([A-Z_]+_PARTS)\]/g)].map((x) => {
  const mm = BOOT.match(new RegExp(`var ${x[2]} = \\[([\\s\\S]*?)\\];`));
  return [x[1], mm ? [...mm[1].matchAll(/'([^']+\.js)'/g)].map((y) => y[1]) : []];
});

/** Исходник файла целиком: его части + остаток (для песочниц и проверок по тексту). */
export function movedFullSource(file) {
  const e = MOVED_PARTS.find((x) => x[0] === file);
  return [...(e ? e[1] : []), file].map((f) => readFileSync(path.join(WP, f), 'utf8')).join('\n');
}

/** run(code, filename) — грузить части файла перед ним */
export function loadMovedParts(file, run) {
  const e = MOVED_PARTS.find((x) => x[0] === file);
  for (const f of e ? e[1] : []) run(readFileSync(path.join(WP, f), 'utf8'), f);
}

/** Вставить STORE_PARTS перед store.js и APP_CORE_PARTS перед app.js в списке файлов (как boot-loader). */
export function withMovedParts(files) {
  const out = [];
  for (const f of files) {
    // как boot-loader: STORE_PARTS / APP_CORE_PARTS, затем части из MOVED_PARTS (в т.ч. куски-начала) — сразу перед файлом
    if (f === 'store.js') out.push(...STORE_PARTS.filter((p) => !files.includes(p)));
    if (f === 'app.js') out.push(...APP_CORE_PARTS.filter((p) => !files.includes(p)));
    for (const [src, parts] of MOVED_PARTS) if (f === src) out.push(...parts.filter((p) => !files.includes(p) && !out.includes(p)));
    out.push(f);
  }
  return out;
}
