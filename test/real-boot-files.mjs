/**
 * Список файлов страницы так, как его строит boot-loader.js (02.11): после разделения кода загрузчик
 * сам вставляет ядро (core/) и блоки кабинетов — тестам нельзя собирать список вручную.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(WP, f), 'utf8');

export function realBootFiles(pathname = '/a/') {
  const sb = {
    console,
    location: { pathname, search: '', hostname: 'staging.app.armada.sx' },
    document: { currentScript: null, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener() {} },
    setTimeout: () => 0,
    URLSearchParams,
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  for (const f of ['cabinets/boot/boot-shell-base.js', 'cabinets/boot/boot-hub.js', 'cabinets/boot/boot-tk.js', 'cabinets/boot/boot-driver.js', 'cabinets/boot/boot-owner.js', 'cabinets/boot/boot-customer.js', 'cabinets/boot/boot-invite.js']) {
    try { vm.runInContext(read(f), sb, { filename: f }); } catch (_) {}
  }
  const src = read('boot-loader.js');
  const cut = src.indexOf('  function finishBoot()');
  if (cut < 0) throw new Error('boot-loader: finishBoot не найден');
  vm.runInContext(`${src.slice(0, cut)}\n globalThis.__bootFiles = scriptBundle();\n})();`, sb, { filename: 'boot-loader.js' });
  return sb.__bootFiles.slice();
}
