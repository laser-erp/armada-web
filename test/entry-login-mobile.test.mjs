/**
 * Евгений 28.12.2026: компактный вход на iPhone (<=700px), поля не под клавиатурой,
 * PIN-поля без type=password/current-password (без подсказки сохранённого пароля).
 * Impact map: /a, /v, /z, /o + pin-reset (без формы входа: PIN-создание), super-elevate, recovery-email.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(WP, f), 'utf8');

test('CSS <=700px: .entry-aside скрыт на /a /v /z /o, форма вверху, десктоп не тронут', () => {
  const css = read('entry.part-04.css');
  assert.ok(css.split('\n').length <= 200, 'entry.part-04.css <= 200 строк');
  // В CI entry.css уже развёрнут css-preload: новые правила должны быть в нём (импорт part-04).
  assert.match(read('entry.css'), /#admin-pin\.show \.entry-aside/, 'entry.css отдаёт мобильные правила part-04');
  assert.match(read('entry.css'), /\.auth-pin-masked/, 'entry.css отдаёт CSS-маску PIN');
  const start = css.indexOf('@media (max-width:700px){');
  const end = css.indexOf('\n}', start);
  assert.ok(start >= 0 && end > start, 'есть блок @media (max-width:700px)');
  const block = css.slice(start, end);
  for (const id of ['admin-pin', 'driver-login', 'owner-login', 'customer-login']) {
    assert.ok(block.includes(`#${id}.show .entry-aside`), `aside скрывается: #${id}`);
    assert.ok(block.includes(`#${id}.show .center`), `центр формы: #${id}`);
    assert.ok(block.includes(`#${id}.show .auth-panel`), `панель входа: #${id}`);
  }
  assert.ok(block.includes('display:none!important'), 'aside display:none');
  assert.ok(block.includes('margin-top:0!important'), 'панель не прижата к низу (тёмная тема)');
  assert.ok(block.includes('justify-content:flex-start!important'), 'форма вверху');
  assert.match(css, /\.auth-pin-masked\{[^}]*-webkit-text-security:disc/, 'маска PIN через CSS');
});

test('index.html: PIN-поля без type=password/current-password, reveal не парольный', () => {
  const html = read('index.html');
  const tag = (id) => {
    const m = html.match(new RegExp(`<input[^>]*\\bid="${id}"[^>]*>`));
    assert.ok(m, `index.html: #${id}`);
    return m[0];
  };
  for (const id of ['pin-input', 'owner-login-pin', 'drv-login-pin', 'cust-login-pin', 'admin-super-elevate-pin']) {
    const t = tag(id);
    assert.ok(!/\btype="password"/.test(t), `#${id} не type=password`);
    assert.match(t, /autocomplete="off"/, `#${id} autocomplete=off`);
    assert.match(t, /inputmode="numeric"/, `#${id} inputmode=numeric`);
    assert.match(t, /autocapitalize="off"/, `#${id} autocapitalize=off`);
    assert.match(t, /autocorrect="off"/, `#${id} autocorrect=off`);
    assert.match(t, /spellcheck="false"/, `#${id} spellcheck=false`);
  }
  for (const id of ['pin-input', 'cust-login-pin', 'admin-super-elevate-pin']) {
    assert.match(tag(id), /class="auth-pin-masked"/, `#${id} маскируется CSS`);
  }
  assert.match(tag('admin-login-inn'), /autocomplete="off"/, 'логин (телефон/ИНН) — off');
  assert.match(tag('cust-login-phone'), /autocomplete="off"/, 'телефон/ИНН заказчика — off');
  assert.match(tag('admin-login-inn'), /autocapitalize="off"/, 'логин без автозаглавных');
  assert.equal((html.match(/current-password/g) || []).length, 0, 'в index.html нет current-password');
  assert.equal((html.match(/autocomplete="username"/g) || []).length, 0, 'в index.html нет username');
});

test('recovery-email PIN: без type=password/current-password, маска CSS', () => {
  const src = read('core/admin-profile/aprof-recovery-email.js');
  const t = src.match(/<input[^>]*\bid="recovery-email-pin"[^>]*>/)[0];
  assert.ok(!/\btype="password"/.test(t), 'recovery-email-pin не type=password');
  assert.match(t, /type="text"/);
  assert.match(t, /class="auth-pin-masked"/);
  assert.match(t, /autocomplete="off"/);
  assert.equal((src.match(/current-password/g) || []).length, 0);
});

function fakeClassList(initial = []) {
  const s = new Set(initial);
  return {
    contains: (c) => s.has(c),
    add: (c) => s.add(c),
    remove: (c) => s.delete(c),
    toggle: (c, force) => {
      const on = force === undefined ? !s.has(c) : !!force;
      if (on) s.add(c); else s.delete(c);
      return on;
    },
  };
}

function wireReveal(file) {
  const pin = {
    id: 'pin-input', type: 'text', value: '', classList: fakeClassList(['auth-pin-masked']),
    onkeydown: null,
  };
  const reveal = {
    id: 'pin-input-reveal', textContent: 'Показать', dataset: {}, attrs: {}, onclick: null,
    setAttribute(k, v) { this.attrs[k] = v; },
  };
  const els = {
    'pin-input': pin,
    'pin-input-reveal': reveal,
    'pin-ok': { type: '', onclick: null, disabled: false },
    'admin-login-inn': { id: 'admin-login-inn', value: '', onkeydown: null },
  };
  const sb = { $: (id) => els[id] || null, loginAdmin() {}, console };
  vm.runInNewContext(read(file), sb, { filename: file });
  sb.wireAdminLoginHandlers();
  return { pin, reveal };
}

for (const file of ['core/auth/auth-wire-admin-login-handlers.js', 'core/session/admin-auth/aauth-migrate-admins.js']) {
  test(`«Показать» переключает CSS-маску: ${file}`, () => {
    const { pin, reveal } = wireReveal(file);
    assert.ok(pin.classList.contains('auth-pin-masked'), 'сначала PIN маскирован');
    assert.equal(pin.type, 'text', 'тип остаётся text (не password)');
    reveal.onclick();
    assert.ok(!pin.classList.contains('auth-pin-masked'), 'после «Показать» маска снята');
    assert.equal(reveal.textContent, 'Скрыть');
    assert.equal(reveal.attrs['aria-pressed'], 'true');
    reveal.onclick();
    assert.ok(pin.classList.contains('auth-pin-masked'), 'после «Скрыть» маска снова');
    assert.equal(reveal.textContent, 'Показать');
    assert.equal(reveal.attrs['aria-pressed'], 'false');
    assert.equal(pin.type, 'text', 'повторный клик не возвращает type=password');
  });
}
