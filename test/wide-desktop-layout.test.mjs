/**
 * Широкий экран: CSS-якоря раскладки (1024 / 1280).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(path.join(root, 'styles.css'), 'utf8');
const theme = readFileSync(path.join(root, 'redesign-light.css'), 'utf8');
const html = readFileSync(path.join(root, 'index.html'), 'utf8');
const admin = srcWithModules('admin.js');
const catalogCss = readFileSync(path.join(root, 'redesign-catalog.css'), 'utf8');

assert.match(css, /@media \(min-width:1024px\)[\s\S]*\.phone\.wide[\s\S]*max-width:100%/, 'admin shell full width at 1024');
assert.match(css, /\.kanban-col[\s\S]*flex:1 1 0/, 'kanban columns grow on desktop');
assert.match(css, /@media \(min-width:1280px\)[\s\S]*grid-template-columns:minmax\(0,2fr\) minmax\(0,1fr\)/, 'order grid 2/3 + 1/3 at 1280');
assert.match(theme, /#admin-detail \.admin-form-scroll[\s\S]*1400px/, 'theme: order card up to 1400px');
assert.match(html, /admin-order-wide-cols/, 'create order wide columns in index.html');
assert.match(html, /admin-order-wide-main/, 'create main column (single column after 25.12)');
assert.match(admin, /admin-order-wide-aside/, 'detail order aside column');
assert.match(admin, /detailAsideHtml/, 'detail bundles assign/docs aside');
assert.match(catalogCss, /adm-catalog-editor-open/, 'catalog split editor layout');
assert.match(catalogCss, /#co-customer-fields/, 'customer card wide columns');
assert.match(admin, /setCatalogEditorOpen/, 'catalog editor open class');
assert.match(html, /adm-catalog-ui-v2/, 'catalog screen v2 class');
assert.match(html, /redesign-catalog\.css/, 'catalog wide css linked');

console.log('wide-desktop-layout.test.mjs: ok');
