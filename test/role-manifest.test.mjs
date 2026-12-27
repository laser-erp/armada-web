/** Ролевые PWA-манифесты /a, /v, /z: имена, тема, иконки, apple-touch-icon, ранний выбор. */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(WP, rel), 'utf8');
const HTML = read('index.html');
const ROLE_JS = read('role-pwa-early.js');
const SW = read('sw.js');
const BUILD = (HTML.match(/<meta name="app-build" content="([^"]+)"/) || [])[1] || '';

const EXPECTED = {
  a: {
    manifest: 'manifest-a.webmanifest',
    icon: '/icons/role/armada-logist-180.png',
    title: 'Армада Логист',
    theme: '#E5242A',
    files: ['icons/role/armada-logist-192.png', 'icons/role/armada-logist-512.png'],
  },
  v: {
    manifest: 'manifest-v.webmanifest',
    icon: '/icons/role/armada-driver-180.png',
    title: 'Армада Водитель',
    theme: '#2A2F33',
    files: ['icons/role/armada-driver-192.png', 'icons/role/armada-driver-512.png'],
  },
  z: {
    manifest: 'manifest-z.webmanifest',
    icon: '/icons/role/armada-customer-180.png',
    title: 'Армада Заказчик',
    theme: '#4A5A68',
    files: ['icons/role/armada-customer-192.png', 'icons/role/armada-customer-512.png'],
  },
};

function makeEl(initial) {
  const attrs = { ...initial };
  return {
    attrs,
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
  };
}

function runRole(pathname) {
  const els = {
    'meta[name="app-build"]': makeEl({ content: BUILD }),
    'link[rel="manifest"]': makeEl({ rel: 'manifest', href: `/manifest.webmanifest?v=${BUILD}` }),
    'link[rel="apple-touch-icon"]': makeEl({ rel: 'apple-touch-icon', href: `/icons/apple-touch-icon.png?v=${BUILD}` }),
    'meta[name="apple-mobile-web-app-title"]': makeEl({ content: 'АРМАДА' }),
    'meta[name="application-name"]': makeEl({ content: 'АРМАДА' }),
    'meta[name="theme-color"]': makeEl({ content: '#EF4444' }),
  };
  const win = {};
  const ctx = {
    window: win,
    location: { pathname },
    document: {
      readyState: 'complete',
      addEventListener() {},
      querySelector(selector) { return els[selector] || null; },
    },
    console,
  };
  vm.runInNewContext(ROLE_JS, ctx, { filename: 'role-pwa-early.js' });
  return { win, els };
}

function pngSize(rel) {
  const file = path.join(WP, rel);
  assert.ok(existsSync(file), `${rel} должен существовать`);
  const b = readFileSync(file);
  assert.equal(b.toString('ascii', 1, 4), 'PNG', `${rel}: PNG-сигнатура`);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bytes: b.length };
}

describe('Ролевые PWA-манифесты: выбор по pathname', () => {
  it('index.html: один manifest, один apple-touch-icon, ранний модуль после них', () => {
    assert.equal((HTML.match(/rel="manifest"/g) || []).length, 1, 'один <link rel="manifest">');
    assert.equal((HTML.match(/rel="apple-touch-icon"/g) || []).length, 1, 'один <link rel="apple-touch-icon">');
    const touchAt = HTML.indexOf('rel="apple-touch-icon"');
    const scriptAt = HTML.indexOf('src="/role-pwa-early.js');
    assert.ok(scriptAt > touchAt && touchAt > 0, 'role-pwa-early.js подключается после manifest/apple-touch-icon');
    assert.ok(BUILD, 'meta app-build найден');
    assert.match(HTML, /<title>АРМАДА — учёт перевозок<\/title>/);
    assert.match(HTML, /rel="icon"[^>]*href="\/icons\/icon-192\.png/);
  });

  it('/a (в т.ч. /a/share), /v, /z — манифест, тема, имя, apple-touch-icon', () => {
    const cases = [
      ['/a/', 'a'], ['/a', 'a'], ['/a/share', 'a'],
      ['/v/', 'v'], ['/v', 'v'], ['/v/route/9', 'v'],
      ['/z/', 'z'], ['/z', 'z'], ['/z/armada/orders', 'z'],
    ];
    for (const [pathname, key] of cases) {
      const exp = EXPECTED[key];
      const { win, els } = runRole(pathname);
      assert.equal(win.__armadaRolePwa.role, key, `${pathname}: роль`);
      assert.equal(win.__armadaRolePwa.manifest, `/${exp.manifest}`, `${pathname}: manifest`);
      assert.equal(els['link[rel="manifest"]'].attrs.href, `/${exp.manifest}?v=${BUILD}`, `${pathname}: href manifest`);
      assert.equal(els['link[rel="apple-touch-icon"]'].attrs.href, `${exp.icon}?v=${BUILD}`, `${pathname}: apple-touch-icon`);
      assert.equal(els['meta[name="apple-mobile-web-app-title"]'].attrs.content, exp.title);
      assert.equal(els['meta[name="application-name"]'].attrs.content, exp.title);
      assert.equal(els['meta[name="theme-color"]'].attrs.content, exp.theme);
    }
  });

  it('хаб / и служебные пути — старый манифест/иконка/имя/тема не меняются', () => {
    for (const pathname of ['/', '/index.html', '/landing.html', '/order.html']) {
      const { win, els } = runRole(pathname);
      assert.equal(win.__armadaRolePwa.role, null, `${pathname}: роль не назначена`);
      assert.equal(els['link[rel="manifest"]'].attrs.href, `/manifest.webmanifest?v=${BUILD}`);
      assert.equal(els['link[rel="apple-touch-icon"]'].attrs.href, `/icons/apple-touch-icon.png?v=${BUILD}`);
      assert.equal(els['meta[name="apple-mobile-web-app-title"]'].attrs.content, 'АРМАДА');
      assert.equal(els['meta[name="theme-color"]'].attrs.content, '#EF4444');
    }
  });
});

describe('Ролевые PWA-манифесты: содержимое и иконки', () => {
  it('name/short_name/start_url/scope/display/theme_color и свои иконки 192+512', () => {
    const ids = new Set();
    for (const [key, exp] of Object.entries(EXPECTED)) {
      const m = JSON.parse(read(exp.manifest));
      assert.equal(m.id, `/${key}/`, `${exp.manifest}: id`);
      ids.add(m.id);
      assert.equal(m.name, exp.title, `${exp.manifest}: name`);
      assert.equal(m.short_name, exp.title, `${exp.manifest}: short_name`);
      assert.equal(m.start_url, `/${key}/`, `${exp.manifest}: start_url`);
      assert.equal(m.scope, '/', `${exp.manifest}: scope`);
      assert.equal(m.display, 'standalone', `${exp.manifest}: display`);
      assert.equal(m.theme_color, exp.theme, `${exp.manifest}: theme_color`);
      assert.equal(m.icons.length, 2, `${exp.manifest}: 2 иконки`);
      assert.deepEqual(m.icons.map((i) => i.sizes), ['192x192', '512x512']);
      assert.deepEqual(m.icons.map((i) => i.src), exp.files.map((f) => '/' + f));
      for (const [i, f] of exp.files.entries()) {
        const size = Number(m.icons[i].sizes.split('x')[0]);
        const png = pngSize(f);
        assert.equal(png.w, size, `${f}: ширина`);
        assert.equal(png.h, size, `${f}: высота`);
        assert.ok(png.bytes > 1000, `${f}: не пустой`);
      }
      const touch = pngSize(exp.icon.replace(/^\//, ''));
      assert.deepEqual([touch.w, touch.h], [180, 180], `${exp.icon}: 180x180`);
    }
    assert.equal(ids.size, 3, 'id манифестов различаются');
  });

  it('share_target — только у Логиста (/a/share); хаб-манифест не сломан', () => {
    const a = JSON.parse(read('manifest-a.webmanifest'));
    const v = JSON.parse(read('manifest-v.webmanifest'));
    const z = JSON.parse(read('manifest-z.webmanifest'));
    assert.equal(a.share_target.action, '/a/share');
    assert.equal(a.share_target.method, 'POST');
    assert.equal(v.share_target, undefined, 'у Водителя нет share_target');
    assert.equal(z.share_target, undefined, 'у Заказчика нет share_target');
    const hub = JSON.parse(read('manifest.webmanifest'));
    assert.equal(hub.name, 'АРМАДА — учёт перевозок');
    assert.equal(hub.short_name, 'АРМАДА');
    assert.equal(hub.share_target.action, '/a/share');
    assert.ok(hub.icons.some((i) => i.src === 'icons/icon-192.png'));
    assert.equal(JSON.parse(read('manifest-a.webmanifest')).name !== hub.name, true);
  });

  it('SW кэширует ролевые манифесты и иконки; sw.js ≤ 200 строк', () => {
    for (const key of Object.keys(EXPECTED)) {
      assert.ok(SW.includes(`./manifest-${key}.webmanifest`), `SHELL: manifest-${key}`);
    }
    assert.ok(SW.includes('./icons/role/armada-logist-192.png'));
    assert.ok(SW.includes('./icons/role/armada-customer-512.png'));
    assert.ok(SW.split('\n').length <= 200, 'sw.js ≤ 200 строк');
  });

  it('bump APP_BUILD обновляет версию раннего ролевого модуля', () => {
    const bump = readFileSync(path.join(WP, '..', 'scripts/bump-app-build.sh'), 'utf8');
    assert.match(bump, /role-pwa-early\\\.js\\\?v=/);
  });
});
