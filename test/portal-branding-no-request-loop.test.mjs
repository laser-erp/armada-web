/** БАГИ №167: брендинг входа /z/<код>/ не должен бесконечно слать GET /public/transport-orders/bootstrap
 *  (раньше .then(armadaSyncEntryBranding) заново запрашивал каталог, пока у пространства нет logo или при 429/503). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = movedFullSource('themes.js');

function makeSandbox({ space, ok }) {
  const st = { calls: 0, longTimers: [], resolveOk: ok };
  const sandbox = {
    URLSearchParams,
    location: { hostname: 'staging.app.armada.sx', search: '', pathname: '/z/pb713867e/' },
    document: {
      documentElement: { style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; } },
      createElement() { return { rel: '', href: '', style: {} }; },
      head: { appendChild() {} },
      getElementById() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    },
    findSpaceById: () => null,
    findSpaceByPortalSlug: () => space,
    getPortalScope: () => ({ portalSlug: 'pb713867e' }),
    // ответ каталога с задержкой 5 мс (как сеть)
    ensurePublicTransportCatalogFromApi: () => {
      st.calls += 1;
      return new Promise((r) => setTimeout(() => r(st.resolveOk), 5));
    },
    // таймеры повтора (≥30 с) перехватываем, остальные — настоящие
    setTimeout: (fn, ms, ...rest) => {
      if (ms >= 30000) { const t = { fn, ms, unref() { this.unrefed = true; } }; st.longTimers.push(t); return t; }
      return setTimeout(fn, ms, ...rest);
    },
    Promise,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  return { sandbox, st };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 1) нет пространства, ответ неуспешный (429/503/сеть): не больше 2 запросов за 300 мс, повтор — один и не раньше 30 с
{
  const { sandbox, st } = makeSandbox({ space: null, ok: false });
  sandbox.armadaSyncEntryBranding();
  await wait(300);
  assert.ok(st.calls <= 2, `запросов за 300 мс: ${st.calls}`);
  assert.equal(st.calls, 1, 'до таймера повтора — ровно один запрос');
  assert.equal(st.longTimers.length, 1, 'запланирован один повтор');
  assert.ok(st.longTimers[0].ms >= 30000, 'повтор не раньше чем через 30 с');
  assert.equal(st.longTimers[0].unrefed, true, 'таймер повтора с unref (правило 17)');
  st.longTimers[0].fn(); // «прошло 30 с»
  await wait(100);
  assert.equal(st.calls, 2, 'один повтор');
  assert.equal(st.longTimers.length, 1, 'второго повтора нет');
  sandbox.armadaSyncEntryBranding(); // повторные вызовы sync (смена экрана) запросов не добавляют
  await wait(100);
  assert.equal(st.calls, 2);
}
// 2) пространство без logo, ответ 200: один запрос, цикла нет
{
  const { sandbox, st } = makeSandbox({ space: { id: 's1', theme: {} }, ok: true });
  sandbox.armadaSyncEntryBranding();
  await wait(300);
  assert.equal(st.calls, 1, `без logo, 200: запросов ${st.calls}`);
  assert.equal(st.longTimers.length, 0, 'при успехе повтора нет');
}
// 3) пространство с logo: запросов нет
{
  const { sandbox, st } = makeSandbox({ space: { id: 's1', theme: { logo: 'data:image/png;base64,AAAA' } }, ok: true });
  sandbox.armadaSyncEntryBranding();
  await wait(300);
  assert.equal(st.calls, 0);
}
console.log('portal-branding-no-request-loop.test.mjs passed');
process.exit(0);
