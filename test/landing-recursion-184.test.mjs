// БАГИ №184: armadaGoPublicLanding без guest-landing-redirect.js не должна вызывать сама себя (invite.html, customer-invite.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const F = 'core/store/store-path-entry-login-screen-id.js';
const src = readFileSync(path.join(WP, F), 'utf8');
const fn = src.match(/function armadaGoPublicLanding\(\)\{[\s\S]*?\n\}/)[0];

test('№184: без подмены — переход на /landing.html, без бесконечного вызова', () => {
  const sb = { replaced: null };
  sb.location = { replace: (u) => { sb.replaced = u; } };
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(fn, sb);
  sb.armadaGoPublicLanding();
  assert.equal(sb.replaced, '/landing.html');
});

test('№184: guest-landing-redirect подменил глобальную функцию — вызов идёт в подмену, без рекурсии', () => {
  const sb = { called: 0, location: { replace() { throw new Error('не должно'); } } };
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(fn, sb);
  vm.runInContext('globalThis.armadaGoPublicLanding = function goPublicLanding(){ globalThis.called++; };', sb);
  vm.runInContext('armadaGoPublicLanding();', sb);
  assert.equal(sb.called, 1);
});
