/**
 * Маршрут в шапке/карточке «Рейс» не выходит за рамки; плитка «Документы» обновляется
 * после смены статуса документа (правило «готовы» — все DOC_KINDS signed, не меняется).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = fs.readFileSync(path.join(ROOT, 'styles.part-21-route-overflow.css'), 'utf8');
const STYLES = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
const TILE = fs.readFileSync(path.join(ROOT, 'cabinets/tk/roles/logist/blocks/inbox-kanban/order-detail/lod-docs-tile.js'), 'utf8');
const DOCS_CORE = fs.readFileSync(path.join(ROOT, 'core/order-documents/odoc-order-doc-print-html.js'), 'utf8');
const BOOT = fs.readFileSync(path.join(ROOT, 'boot-loader.js'), 'utf8');

function runTile(docs) {
  const label = { textContent: 'Документы' };
  const value = { textContent: '' };
  const cls = { warn: false };
  const metric = {
    querySelector: (sel) => (sel === 'span' ? label : value),
    classList: { toggle: (name, on) => { if (name === 'warn') cls.warn = !!on; } },
  };
  const card = { querySelectorAll: () => [metric] };
  const ctx = {
    state: { orders: [{ id: 'o1', docs }] },
    DOC_KINDS: [{ id: 'application' }, { id: 'paperTn' }, { id: 'transportApp' }, { id: 'act' }],
    ensureOrderDocs: () => {},
    document: { querySelector: (sel) => (sel.includes('ota-card[data-ota-group="money"]') ? card : null) },
  };
  vm.createContext(ctx);
  vm.runInContext(TILE, ctx);
  ctx.refreshOrderDocsTile('o1');
  return { value: value.textContent, warn: cls.warn };
}

describe('Маршрут: перенос в карточке и рамка шапки', () => {
  it('новый CSS подключён и не даёт тексту выйти за карточку', () => {
    assert.match(STYLES, /#detail-form \.admin-order-head-row\{min-width:0/);
    assert.match(CSS, /#detail-form \.admin-order-head-row\{[^}]*min-width:0/);
    assert.match(CSS, /#detail-form \.admin-order-head-route\{[^}]*min-width:0/);
    assert.match(CSS, /#detail-form \.ota-card\{[^}]*min-width:0/);
    assert.match(CSS, /#detail-form \.ota-card \.form-section-hint\{[^}]*white-space:normal[^}]*overflow-wrap:anywhere/);
    assert.match(CSS, /#detail-form \.ota-card \.form-section-hint\{[^}]*word-break:break-word/);
  });
});

describe('Плитка «Документы» после смены статуса', () => {
  it('все DOC_KINDS signed → «готовы», без warn', () => {
    const r = runTile({ application: { status: 'signed' }, paperTn: { status: 'signed' }, transportApp: { status: 'signed' }, act: { status: 'signed' } });
    assert.equal(r.value, 'готовы');
    assert.equal(r.warn, false);
  });

  it('хотя бы один не signed → «неполные», с warn', () => {
    const r = runTile({ application: { status: 'ready' }, paperTn: { status: 'signed' }, transportApp: { status: 'signed' }, act: { status: 'draft' } });
    assert.equal(r.value, 'неполные');
    assert.equal(r.warn, true);
  });

  it('refreshOrderDocRow вызывает пересчёт плитки, модуль подключён в boot-loader', () => {
    assert.match(DOCS_CORE, /if\(typeof refreshOrderDocsTile==='function'\) refreshOrderDocsTile\(orderId\);/);
    assert.match(BOOT, /order-detail\/lod-docs-tile\.js/);
  });
});
