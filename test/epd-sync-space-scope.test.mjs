/**
 * P0 task-50: bulk-синк документов (syncAdminDocumentsFromState) не шлёт epd и чужие сущности.
 * Не-супер: только свой space, epd из bulk НЕ отправляется вовсе (ЭТрН меняется явным действием).
 * Супер: как задумано — все space и epd (чтобы не сломать супер-администрирование).
 */
import assert from 'node:assert/strict';
import { jsonResponse, loadOrderSaveSandbox } from './order-save-409-harness.mjs';

function fakeJwt(spaceId = 'sp1', isSuper = false) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    role: 'admin',
    adminId: isSuper ? 'adm-super' : 'adm1',
    isSuper,
    spaceId,
    exp: 9999999999,
  };
  if (isSuper) Object.assign(claims, { superCapable: true, superUntil: now + 3600 });
  claims.sub = claims.adminId;
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64');
  return `hdr.${payload}.sig`;
}

/** В VM токен кладём в актуальные ключи (role + :a); legacy-ключ harness'а уже мигрирован. */
function setRoleToken(sb, token) {
  sb.localStorage.setItem('armada_api_token_v1', token);
  sb.localStorage.setItem('armada_api_role_token_v1', token);
  sb.localStorage.setItem('armada_api_role_token_v1:a', token);
}

const EPD_ARM = { status: 'connected', boxId: '6279da7e-a813-4210-bbae-5c929036eb89', orgInn: '7802655283' };
const EPD_MBN = { status: 'pending', boxId: '4703157066', orgInn: '7706478885' };

function makeState() {
  return {
    dataEpoch: 10,
    contracts: [
      { id: 'ctr-own', spaceId: 'sp1', contractNumber: 'Д-1', contractDate: '2026-01-01', status: 'draft' },
      { id: 'ctr-for', spaceId: 'sp2', contractNumber: 'Д-2', contractDate: '2026-01-02', status: 'draft' },
    ],
    invoices: [
      { id: 'inv-own', spaceId: 'sp1', number: '1', amount: 100 },
      { id: 'inv-for', spaceId: 'sp2', number: '2', amount: 200 },
    ],
    docTemplates: {
      spaces: { sp1: { tn_blank: { body: 'a' } }, sp2: { tn_blank: { body: 'b' } } },
      platform: {},
    },
    epdBySpace: { sp1: { ...EPD_ARM }, sp2: { ...EPD_MBN } },
  };
}

function recorder() {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const u = String(url);
    const method = (init && init.method) || 'GET';
    calls.push({ method, url: u });
    const sid = (u.match(/\/spaces\/([^/]+)/) || [])[1] || '';
    if (u.includes('/epd-connection')) {
      return jsonResponse(200, { spaceId: sid, rev: 1, dataEpoch: 96, epd: sid === 'sp2' ? EPD_MBN : EPD_ARM });
    }
    if (u.includes('/documents') && method === 'PATCH') {
      return jsonResponse(200, { spaceId: sid, rev: 1, dataEpoch: 97, docTemplates: { spaces: { [sid]: {} }, platform: {} } });
    }
    if (u.includes('/contracts')) {
      if (u.includes('/spaces/')) return jsonResponse(200, { dataEpoch: 98, rev: 1, contract: { id: 'ctr-x', spaceId: sid } });
      const id = (u.match(/\/contracts\/([^/?]+)/) || [])[1] || '';
      return jsonResponse(200, { dataEpoch: 98, rev: 2, contract: { id, spaceId: sid || 'sp1' } });
    }
    if (u.includes('/invoices')) {
      if (u.includes('/spaces/')) return jsonResponse(200, { dataEpoch: 98, rev: 1, invoice: { id: 'inv-x', spaceId: sid } });
      const id = (u.match(/\/invoices\/([^/?]+)/) || [])[1] || '';
      return jsonResponse(200, { dataEpoch: 98, rev: 2, invoice: { id, spaceId: sid || 'sp1' } });
    }
    return jsonResponse(404, {});
  };
  return { calls, fetchImpl };
}

// ===================== 1. Не-супер админ sp1 =====================
{
  const { calls, fetchImpl } = recorder();
  const sb = loadOrderSaveSandbox(fetchImpl);
  setRoleToken(sb, fakeJwt('sp1', false));
  sb.currentAdmin = { id: 'adm1', name: 'Руководитель', isSuper: false, spaceId: 'sp1' };
  const st = makeState();
  sb.state.contracts = st.contracts;
  sb.state.invoices = st.invoices;
  sb.state.docTemplates = st.docTemplates;
  sb.state.epdBySpace = st.epdBySpace;
  sb.state.dataEpoch = 10;

  assert.equal(typeof sb.syncAdminDocumentsFromState, 'function', 'syncAdminDocumentsFromState доступна в VM');
  const r = await sb.syncAdminDocumentsFromState();
  assert.equal(r.ok, true, `sync ok: ${JSON.stringify(r)}`);
  const urls = calls.map((c) => c.url);
  // epd из bulk-синка не шлётся вовсе
  assert.ok(!urls.some((u) => u.includes('/epd-connection')), `не-супер не шлёт epd-connection: ${urls.join(' | ')}`);
  // чужие space не трогаем
  assert.ok(!urls.some((u) => u.includes('/spaces/sp2')), `не шлёт запросы в чужой sp2: ${urls.join(' | ')}`);
  assert.ok(!urls.some((u) => u.includes('ctr-for')), 'чужой договор не PATCH-ится');
  assert.ok(!urls.some((u) => u.includes('inv-for')), 'чужой счёт не PATCH-ится');
  // свой space синкается
  assert.ok(urls.some((u) => u.includes('/contracts/ctr-own')), 'свой договор PATCH-ится');
  assert.ok(urls.some((u) => u.includes('/invoices/inv-own')), 'свой счёт PATCH-ится');
  assert.ok(urls.some((u) => /\/spaces\/sp1\/documents/.test(u)), 'свои шаблоны/счётчики PATCH-ятся');
  // ЭТрН не тронут (и в state не применился чужой)
  assert.equal(sb.state.epdBySpace.sp1.status, 'connected', 'свой ЭТрН остался connected');
  assert.equal(sb.state.epdBySpace.sp2.status, 'pending', 'чужой ЭТрН не применялся локально');
  console.log('epd-sync-space-scope: не-супер — ok');
}

// ===================== 2. Супер-админ (как задумано: все space + epd) =====================
{
  const { calls, fetchImpl } = recorder();
  const sb = loadOrderSaveSandbox(fetchImpl);
  setRoleToken(sb, fakeJwt('sp1', true));
  sb.currentAdmin = { id: 'adm-super', name: 'Супер', isSuper: true, spaceId: 'sp1' };
  const st = makeState();
  sb.state.contracts = st.contracts;
  sb.state.invoices = st.invoices;
  sb.state.docTemplates = st.docTemplates;
  sb.state.epdBySpace = st.epdBySpace;
  sb.state.dataEpoch = 10;

  const r = await sb.syncAdminDocumentsFromState();
  assert.equal(r.ok, true, `super sync ok: ${JSON.stringify(r)}`);
  const urls = calls.map((c) => c.url);
  assert.ok(urls.some((u) => u.includes('/epd-connection') && u.includes('/spaces/sp1/')), 'супер: epd sp1');
  assert.ok(urls.some((u) => u.includes('/epd-connection') && u.includes('/spaces/sp2/')), 'супер: epd sp2');
  assert.ok(urls.some((u) => u.includes('ctr-for')), 'супер: чужой договор синкается');
  assert.ok(urls.some((u) => u.includes('/spaces/sp2/documents')), 'супер: шаблоны sp2 синкаются');
  console.log('epd-sync-space-scope: супер — ok');
}

console.log('epd-sync-space-scope tests passed');
