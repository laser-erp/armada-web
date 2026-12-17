/**
 * 16.12 (фиксы по ревью, S8): «Заполнить по ИНН» в «Профиле компании» не затирает полный адрес регионом
 * и не вводит в заблуждение подсказкой. Если полный адрес в поле сохранён — подсказка «полный адрес сохранён»;
 * если адрес пустой/регион — «адрес — только регион, впишите улицу и дом».
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = fs.readFileSync(path.join(ROOT, 'web-preview/cabinets/tk/shared/catalogs/company-editor/cce-wire.js'), 'utf8');
const REGION = { name: 'ООО «Панорама. Оконный завод»', inn: '7806478885', kpp: '780601001', ogrn: '1127847294651', address: 'Г.Санкт-Петербург' };
const FULL_ADDR = '195160, г. Санкт-Петербург, пр-кт Среднеохтинский, д. 44, корп. 1 литера А';
const FULL = { ...REGION, address: FULL_ADDR };

function runScenario({ curAddr, party }) {
  const ids = ['co-role-c', 'co-role-r', 'co-role-o', 'co-customer-fields', 'co-carrier-fields', 'co-own-fleet', 'co-own-kind',
    'co-add-contact', 'co-add-veh', 'co-add-drv', 'co-cancel', 'co-inn-lookup', 'co-inn', 'co-inn-status', 'co-name',
    'co-ogrn', 'co-kpp', 'co-address', 'co-portal-invite'];
  const els = {};
  for (const id of ids) els[id] = { id, value: '', checked: false, style: {}, hidden: false, disabled: false, textContent: '', onclick: null, onchange: null };
  els['co-role-c'].checked = true;
  els['co-inn'].value = '7806478885';
  els['co-address'].value = curAddr == null ? '' : curAddr;
  const sandbox = {
    console, Date, JSON, Math, Object, String, Number, Array, RegExp, Error, Promise,
    setTimeout: (fn) => { try { fn(); } catch (_) {} return 0; },
    $: (id) => els[id] || null,
    lookupPartyByInn: async () => party,
    findCompanyByInn: () => null,
    uuid: () => 'u1',
    alert: () => {},
    esc: (s) => String(s == null ? '' : s),
    catalogActiveCompanyId: null,
    setCatalogEditorOpen: () => {},
    openCatalogs: () => {},
    window: {},
  };
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox, { filename: 'cce-wire.js' });
  const c = { id: 'c1', name: 'ООО Тест', inn: '7814717600' };
  const box = { classList: { remove() {} }, innerHTML: '' };
  const f = { isOwn: false, isCust: false, isCarr: false };
  const noop = () => {};
  const p = { paintContacts: noop, paintOwnDrivers: noop, paintOwnVehicles: noop, paintVehicles: noop, paintDrivers: noop };
  sandbox.catalogCompanyEditorWire(c, box, f, { contacts: [], vehicles: [], drivers: [] }, p);
  return { els, sandbox };
}

// 1) Полный адрес уже введён, ЕГРЮЛ вернул только регион → адрес сохранён, подсказка честная
{
  const { els } = runScenario({ curAddr: FULL_ADDR, party: REGION });
  await els['co-inn-lookup'].onclick();
  assert.equal(els['co-address'].value, FULL_ADDR, 'полный адрес не затёрт регионом');
  assert.equal(els['co-name'].value, REGION.name, 'остальные реквизиты подставлены');
  assert.match(els['co-inn-status'].textContent, /полный адрес сохранён/, 'подсказка: полный адрес сохранён');
  assert.doesNotMatch(els['co-inn-status'].textContent, /только регион/, 'подсказка не врёт про регион');
}
// 2) Адрес пуст, ЕГРЮЛ вернул регион → адрес заполнен регионом, подсказка просит вписать улицу и дом
{
  const { els } = runScenario({ curAddr: '', party: REGION });
  await els['co-inn-lookup'].onclick();
  assert.equal(els['co-address'].value, 'Г.Санкт-Петербург', 'пустой адрес заполнен регионом');
  assert.match(els['co-inn-status'].textContent, /только регион, впишите улицу и дом/, 'подсказка про неполный адрес');
}
// 3) Свежий полный адрес (checko сработал) перезаписывает старый/регион
{
  const { els } = runScenario({ curAddr: 'Г.Санкт-Петербург', party: FULL });
  await els['co-inn-lookup'].onclick();
  assert.equal(els['co-address'].value, FULL_ADDR, 'полный адрес из checko подставлен');
  assert.equal(els['co-inn-status'].textContent, 'Реквизиты загружены', 'обычная подсказка');
}
console.log('cce-wire-address-hint.test.mjs ok');
