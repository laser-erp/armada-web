/** 15.12: «оформление само меняется» — при обновлении состояния (sync) на подэкране кабинета
 *  (настройки/оформление/профиль, где у #admin нет .show, а data-armada-entry ещё «admin-pin»)
 *  armadaSyncEntryBranding считал, что открыт экран входа, и сбрасывал тему на дефолтную «Светлую».
 *  Теперь: вошедший админ (currentAdmin) на подэкране — не экран входа, тема кабинета сохраняется. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = movedFullSource('themes.js');

function makeSandbox({ admin, adminShown, entryAttr }) {
  const attrs = { 'data-armada-entry': entryAttr || 'admin-pin' };
  const styleSet = {};
  const rootEl = {
    style: { setProperty(k, v) { styleSet[k] = v; }, removeProperty(k) { delete styleSet[k]; } },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] != null ? attrs[k] : null; },
    removeAttribute(k) { delete attrs[k]; },
  };
  const el = (show) => ({ classList: { contains: (c) => c === 'show' && !!show }, style: {}, add() {}, remove() {} });
  const space = {
    id: 'b713867e-1c60-4391-bf27-8262c1206e11',
    name: 'ООО «Армада»',
    theme: { preset: 'forest', applyTo: { cabinet: true, driver: true, portal: true }, driverTheme: 'same', density: 'normal' },
  };
  const sandbox = {
    URLSearchParams,
    location: { hostname: 'staging.app.armada.sx', search: '', pathname: '/a/' },
    currentAdmin: admin,
    document: {
      documentElement: rootEl,
      body: { classList: { add() {}, remove() {} } },
      createElement() { return { rel: '', href: '', style: {} }; },
      head: { appendChild() {} },
      getElementById(id) {
        if (id === 'admin') return el(adminShown);
        if (id === 'admin-entry-brand-slot') return null;
        return null;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    },
    localStorage: { _: {}, getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = String(v); } },
    findSpaceById: (id) => (id === space.id ? space : null),
    findSpaceByPortalSlug: () => null,
    getPortalScope: () => null,
    currentSpaceId: () => space.id,
    setTimeout: (fn, ms, ...rest) => setTimeout(fn, ms, ...rest),
    Promise,
    console,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  return { sandbox, attrs };
}

// 1) вошёл админ, открыт подэкран (настройки/оформление): тема кабинета НЕ сбрасывается на дефолт
{
  const { sandbox, attrs } = makeSandbox({ admin: { id: 'admin-super', name: 'Наволоцкий Е.Н.' }, adminShown: false, entryAttr: 'admin-pin' });
  assert.equal(sandbox.armadaIsEntryLoginVisible('cabinet'), false, 'вошедший админ на подэкране — не экран входа');
  sandbox.armadaSyncEntryBranding();
  assert.equal(attrs['data-armada-preset'], 'forest', 'тема кабинета (Лес) сохраняется после sync');
}
// 2) не вошёл, экран входа: дефолтная тема (как и было)
{
  const { sandbox, attrs } = makeSandbox({ admin: null, adminShown: false, entryAttr: 'admin-pin' });
  assert.equal(sandbox.armadaIsEntryLoginVisible('cabinet'), true, 'экран входа виден');
  sandbox.armadaSyncEntryBranding();
  assert.equal(attrs['data-armada-preset'], 'light', 'на входе — дефолтная тема');
}
// 3) вошёл админ, главный экран (#admin.show): тема кабинета
{
  const { sandbox, attrs } = makeSandbox({ admin: { id: 'admin-super' }, adminShown: true, entryAttr: 'admin-pin' });
  sandbox.armadaSyncEntryBranding();
  assert.equal(attrs['data-armada-preset'], 'forest', 'главный экран — тема кабинета');
}
console.log('cabinet-theme-no-reset-on-sync.test.mjs passed');
