/**
 * T1 из «Мои заявки» /z: тестовый режим, КЭП, письмо оператору.
 */
import './g-etrn-epd-env-isolate.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  G_SHIPPER,
  loadGEtrnSandbox,
  makeEtrnOrder,
  seedGWorld,
  setPortalCustomer,
} from './g-etrn-harness.mjs';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const __dir = path.dirname(fileURLToPath(import.meta.url));
const WP = path.join(__dir, '..');

function loadPortalT1Sandbox() {
  const sb = loadGEtrnSandbox();
  const lettersSrc = readFileSync(path.join(WP, 'sign-operator-letters.js'), 'utf8');
  vm.runInNewContext(lettersSrc, sb, { filename: 'sign-operator-letters.js' });
  const epdSrc = movedFullSource('epd-sign.js');
  vm.runInNewContext(epdSrc, sb, { filename: 'epd-sign.js' });
  return sb;
}

{
  const sb = loadPortalT1Sandbox();
  seedGWorld(sb);
  const order = makeEtrnOrder({ shipperSameAsCustomer: true, customerId: G_SHIPPER });
  sb.state.orders = [order];
  sb.ensureEtrnForOrder(order, { silent: true });
  setPortalCustomer(sb, G_SHIPPER, 'ГО G');
  assert.equal(sb.customerCanSignEtrnT1(order), true);
  assert.equal(sb.orderEtrnTestMode(order), true);
  const html = sb.customerEtrnT1SignHtml(order);
  assert.match(html, /Тестовый режим/);
  assert.match(html, /cust-etrn-t1-sign/);
  assert.ok(!html.includes('cust-etrn-t1-letter'), 'sandbox: без блокировки по КЭП');
}

{
  const sb = loadPortalT1Sandbox();
  seedGWorld(sb);
  const order = makeEtrnOrder({ shipperSameAsCustomer: true, customerId: G_SHIPPER });
  sb.state.orders = [order];
  sb.ensureEtrnForOrder(order, { silent: true });
  order.etrn.sandbox = false;
  setPortalCustomer(sb, G_SHIPPER, 'ГО G');
  assert.equal(sb.customerEtrnT1RequiresLiveKep(order), true);
  assert.equal(sb.customerEtrnKepActive(), false);
  const html = sb.customerEtrnT1SignHtml(order);
  assert.ok(!html.includes('cust-etrn-t1-sign'), 'без КЭП — нет кнопки подписи');
  assert.match(html, /Письмо оператору/);
  assert.match(html, /cust-etrn-t1-letter/);
}

{
  const sb = loadPortalT1Sandbox();
  seedGWorld(sb);
  const order = makeEtrnOrder({ shipperSameAsCustomer: true, customerId: G_SHIPPER });
  sb.state.orders = [order];
  sb.ensureEtrnForOrder(order, { silent: true });
  order.etrn.sandbox = false;
  setPortalCustomer(sb, G_SHIPPER, 'ГО G');
  sb.upsertEpdSignProfile('customer', G_SHIPPER, { status: 'active' });
  const html = sb.customerEtrnT1SignHtml(order);
  assert.match(html, /cust-etrn-t1-sign/);
}

{
  const sb = loadPortalT1Sandbox();
  seedGWorld(sb);
  setPortalCustomer(sb, G_SHIPPER, 'ГО G');
  const ctx = sb.portalSignOperatorLetterContext();
  assert.equal(ctx['{{carrier.name}}'], 'ГО G');
  const preview = sb.renderPortalSignOperatorLetterPreviewHtml('signCustomer');
  assert.match(preview, /ЭТрН/);
  assert.match(preview, /ГО G/);
}

console.log('g-etrn-portal-t1-my-orders: OK');
