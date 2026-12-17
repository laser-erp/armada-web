/**
 * Мини-разбор index.html без браузера и без зависимостей: стек тегов, родители .screen,
 * баланс <div>/</div>, извлечение функции из исходника.
 * Нужен для регрессионных тестов show()/оверлеев и структуры DOM (см. отчёт 08_регрессия_show.md).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WEB_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

export function readWebFile(rel) {
  return readFileSync(path.join(WEB_ROOT, rel), 'utf8');
}

/**
 * Сканирует HTML: возвращает .screen-элементы (id, родитель), счётчики div и строки закрытия id-элементов.
 * Комментарии, <script> и <style> вырезаются; самозакрывающиеся и void-теги не кладутся в стек.
 */
export function scanHtml(html) {
  const src = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '');
  const stack = [];
  const screens = [];
  const nodes = [];
  const elements = new Map();
  const closes = {};
  let divOpen = 0;
  let divClose = 0;
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let m;
  while ((m = re.exec(src))) {
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const attrStr = m[3] || '';
    const selfClose = /\/\s*$/.test(attrStr);
    if (tag === 'div') {
      if (closing) divClose++;
      else if (!selfClose) divOpen++;
    }
    if (closing) {
      if (VOID.has(tag)) continue;
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].tag === tag) {
          const popped = stack.splice(k);
          for (const el of popped) if (el.id && closes[el.id] == null) closes[el.id] = true;
          break;
        }
      }
      continue;
    }
    const attrs = {};
    const are = / ([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let a;
    while ((a = are.exec(attrStr))) attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? '';
    const cls = String(attrs.class || '').split(/\s+/).filter(Boolean);
    const par = stack[stack.length - 1] || null;
    const node = {
      tag,
      id: attrs.id || '',
      cls: attrs.class || '',
      attrs,
      parent: par,
      parentId: par ? par.id : '',
      parentTag: par ? par.tag : 'html',
    };
    nodes.push(node);
    if (node.id && !elements.has(node.id)) elements.set(node.id, node);
    if (cls.includes('screen')) {
      screens.push({
        id: node.id,
        parent: par ? (par.id || par.tag) : 'html',
        parentId: par ? par.id : '',
        parentTag: par ? par.tag : 'html',
        cls: node.cls,
      });
    }
    if (!VOID.has(tag) && !selfClose) stack.push(node);
  }
  return { screens, nodes, elements, divOpen, divClose, closes, unclosed: stack };
}

/** Вырезает тело функции `function <name>(...) { ... }` из исходника (учитывает строки/шаблоны). */
export function extractFunction(source, name) {
  const start = source.search(new RegExp(`function\\s+${name}\\s*\\(`));
  if (start < 0) throw new Error(`function ${name} not found`);
  const brace = source.indexOf('{', start);
  if (brace < 0) throw new Error(`function ${name}: no body`);
  let depth = 0;
  let quote = null;
  for (let i = brace; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '/' && source[i + 1] === '/') {
      const nl = source.indexOf('\n', i);
      i = nl < 0 ? source.length : nl;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end < 0 ? source.length : end + 1;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`function ${name}: unbalanced braces`);
}

/**
 * Мини-окружение для исполнения реального show(): DOM-модель из списка .screen,
 * заглушки $/document/localStorage/clearEntrySkin/syncAdminNav. Возвращает { visible, run }.
 */
export function makeShowEnv(screens) {
  function makeEl(id, cls, parent) {
    const set = new Set(cls);
    const classList = {
      add: (...c) => c.forEach((x) => set.add(x)),
      remove: (...c) => c.forEach((x) => set.delete(x)),
      toggle: (c, on) => {
        const v = on === undefined ? !set.has(c) : !!on;
        if (v) set.add(c); else set.delete(c);
      },
      contains: (c) => set.has(c),
    };
    return { id, parent, classes: set, classList };
  }
  const els = new Map();
  const order = [];
  for (const s of screens) {
    els.set(s.id, makeEl(s.id, ['screen'], s.parent));
    order.push(s.id);
  }
  const shell = makeEl('shell', ['phone'], 'body');
  const document = {
    querySelectorAll: (sel) => {
      if (sel === '.screen') return order.map((id) => els.get(id));
      if (sel === '.phone > .screen') return screens.filter((s) => s.parentId === 'shell').map((s) => els.get(s.id));
      throw new Error(`unexpected selector: ${sel}`);
    },
  };
  const $ = (id) => (id === 'shell' ? shell : els.get(id) || null);
  const calls = [];
  const sandbox = {
    document, $,
    armadaEntryLoginSwitchAllowed: () => true,
    clearEntrySkin: () => calls.push('clearEntrySkin'),
    syncAdminNav: () => calls.push('syncAdminNav'),
    touchAdminPresence: (id) => calls.push(`presence:${id}`),
    currentAdmin: null,
    LAST_ROLE_KEY: 'armada_last_role_v1',
    localStorage: { setItem() {}, getItem() { return null; } },
    window: {},
  };
  return {
    els, order, shell, calls, sandbox,
    visible: () => order.filter((id) => els.get(id).classes.has('show')),
    buildShow(showSource) {
      const factory = new Function(
        'document', '$', 'armadaEntryLoginSwitchAllowed', 'clearEntrySkin', 'syncAdminNav', 'touchAdminPresence',
        'currentAdmin', 'LAST_ROLE_KEY', 'localStorage', 'window',
        `${showSource}\nreturn show;`
      );
      return factory(
        sandbox.document, sandbox.$, sandbox.armadaEntryLoginSwitchAllowed, sandbox.clearEntrySkin,
        sandbox.syncAdminNav, sandbox.touchAdminPresence, sandbox.currentAdmin, sandbox.LAST_ROLE_KEY,
        sandbox.localStorage, sandbox.window
      );
    },
  };
}
