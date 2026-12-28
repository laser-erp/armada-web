/** Обёртки глобальных функций ставятся независимо от порядка скриптов. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');
const HELP = read('core/boot/armada-late-wrap.js');

function makeEnv() {
  const elements = {};
  const listeners = { document: {}, window: {} };
  const add = (bag) => (type, fn) => { (bag[type] ||= []).push(fn); };
  const remove = (bag) => (type, fn) => { bag[type] = (bag[type] || []).filter((x) => x !== fn); };
  const sb = {
    console, Date, Math, JSON, String, Number, Array, Object, RegExp, Set, Map, URL,
    setTimeout, clearTimeout,
    elements,
    esc: (s) => String(s == null ? '' : s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
    state: { orders: [], vehicles: [] },
    document: {
      addEventListener: add(listeners.document),
      removeEventListener: remove(listeners.document),
      getElementById: (id) => elements[id] || null,
    },
  };
  sb.addEventListener = add(listeners.window);
  sb.removeEventListener = remove(listeners.window);
  sb.window = sb;
  return {
    sb,
    fireLoad() {
      for (const fn of (listeners.document.load || []).slice()) fn({ target: { tagName: 'SCRIPT' } });
      for (const fn of (listeners.window.load || []).slice()) fn({});
    },
  };
}

function load(env, rel) {
  vm.createContext(env.sb);
  vm.runInContext(HELP, env.sb, { filename: 'armada-late-wrap.js' });
  vm.runInContext(read(rel), env.sb, { filename: rel });
}

describe('doc-intake-ui: обёртка renderAdminDocsBody', () => {
  it('admin-docs раньше: обёртка ставится сразу и блок вызывается после рендера', () => {
    const env = makeEnv();
    let origCalls = 0;
    env.sb.window.renderAdminDocsBody = function () { origCalls += 1; return 'ok'; };
    load(env, 'core/doc-intake/doc-intake-ui.js');
    assert.equal(env.sb.window.renderAdminDocsBody.__docIntakeWrapped, true);
    let renders = 0;
    env.sb.docIntakeOnDocsRender = () => { renders += 1; };
    assert.equal(env.sb.window.renderAdminDocsBody(), 'ok');
    assert.equal(origCalls, 1);
    assert.equal(renders, 1);
  });

  it('doc-intake-ui раньше admin-docs: обёртка ставится после появления глобала', () => {
    const env = makeEnv();
    load(env, 'core/doc-intake/doc-intake-ui.js');
    assert.equal(env.sb.window.renderAdminDocsBody, undefined);
    let origCalls = 0;
    env.sb.window.renderAdminDocsBody = function () { origCalls += 1; };
    let renders = 0;
    env.sb.docIntakeOnDocsRender = () => { renders += 1; };
    env.fireLoad();
    assert.equal(env.sb.window.renderAdminDocsBody.__docIntakeWrapped, true);
    env.sb.window.renderAdminDocsBody();
    assert.equal(origCalls, 1);
    assert.equal(renders, 1);
  });

  it('экран уже открыт: блок вставляется при поздней установке обёртки', () => {
    const env = makeEnv();
    env.sb.elements['admin-docs-screen'] = { classList: { contains: (c) => c === 'show' } };
    load(env, 'core/doc-intake/doc-intake-ui.js');
    let renders = 0;
    env.sb.docIntakeOnDocsRender = () => { renders += 1; };
    env.sb.window.renderAdminDocsBody = function () {};
    env.fireLoad();
    assert.equal(env.sb.window.renderAdminDocsBody.__docIntakeWrapped, true);
    assert.equal(renders, 1);
  });

  it('исключение в renderAdminDocsBody не отменяет вставку блока', () => {
    const env = makeEnv();
    env.sb.window.renderAdminDocsBody = function () { throw new Error('render failed'); };
    load(env, 'core/doc-intake/doc-intake-ui.js');
    let renders = 0;
    env.sb.docIntakeOnDocsRender = () => { renders += 1; };
    assert.throws(() => env.sb.window.renderAdminDocsBody(), /render failed/);
    assert.equal(renders, 1);
  });
});

describe('остальные обёртки: порядок скриптов не важен', () => {
  it('doc-intake-share: routeAdminAfterLogin появляется позже', () => {
    const env = makeEnv();
    load(env, 'core/doc-intake/doc-intake-share.js');
    let calls = 0;
    env.sb.window.routeAdminAfterLogin = function () { calls += 1; };
    env.sb.docIntakeShareProcess = () => { calls += 100; };
    env.fireLoad();
    assert.equal(env.sb.window.routeAdminAfterLogin.__docIntakeShareWrapped, true);
    env.sb.window.routeAdminAfterLogin();
    assert.equal(calls, 101);
  });

  it('role-preview: applySuperAdminOwnerFilter появляется позже', () => {
    const env = makeEnv();
    load(env, 'platform/role-preview.js');
    let calls = 0;
    env.sb.applySuperAdminOwnerFilter = function () { calls += 1; };
    env.fireLoad();
    assert.equal(env.sb.applySuperAdminOwnerFilter.__rolePreviewWrapped, true);
    env.sb.applySuperAdminOwnerFilter('all', () => {});
    assert.equal(calls, 1);
  });
});
