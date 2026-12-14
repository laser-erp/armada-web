/** БАГИ №163: F5 на /z/<код>/ с сохранённой сессией — каталог перевозчика грузится до проверки «сессия от этой ссылки». */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(WP, 'cabinets/customer/blocks/portal/customer-portal-part11.js'), 'utf8');
const fn = src.slice(src.indexOf('async function bootDedicatedCustomerEntry'), src.indexOf('function showCustomerPortal'));
const pend = fn.slice(fn.indexOf('if(!pendingRaw){'));
const afterNoSession = pend.slice(pend.indexOf('return;\n  }') + 1);
const iCat = afterNoSession.indexOf('armadaPortalEntryLoadCarrierCatalog(scope0)');
const iMatch = afterNoSession.indexOf('let portalMatch=customerPendingMatchesPortalLink()');
assert.ok(iCat > 0 && iMatch > iCat, 'с сессией: каталог по ссылке — до проверки совпадения');
assert.match(afterNoSession, /!portalLinkRequiredSpaceId\(\)/, 'только когда кабинет ссылки не известен');
console.log('customer-link-resume-163.test.mjs: passed');
