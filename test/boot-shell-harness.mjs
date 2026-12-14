/**
 * Реестр shellScripts из cabinets/boot/boot-*.js (фаза 5.1).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const BOOT_FILES = [
  'cabinets/boot/boot-shell-base.js',
  'cabinets/boot/boot-owner.js',
  'cabinets/boot/boot-driver.js',
  'cabinets/boot/boot-tk.js',
  'cabinets/boot/boot-customer.js',
  'cabinets/boot/boot-hub.js',
  'cabinets/boot/boot-invite.js',
];

export function loadBootShellRegistry() {
  const src = BOOT_FILES.map((f) => readFileSync(path.join(WP, f), 'utf8')).join('\n');
  const sandbox = { globalThis: {} };
  vm.runInNewContext(src, sandbox, { filename: 'boot-shell-registry.js' });
  const reg = sandbox.globalThis.ARMADA_BOOT_SHELL;
  if (!reg) throw new Error('ARMADA_BOOT_SHELL missing after boot-*.js');
  return reg;
}

/** Маршрут без injectCoreModules (как shellScripts до хвоста). */
export function shellRouteFiles(route) {
  const reg = loadBootShellRegistry();
  const files = reg.head.slice();
  const extra =
    route === 'owner'
      ? reg.routes.owner
      : route === 'driver'
        ? reg.routes.driver
        : route === 'tk'
          ? reg.routes.tk
          : route === 'customer'
            ? reg.routes.customer
            : reg.routes.hub;
  if (!extra) throw new Error(`unknown route ${route}`);
  return files.concat(extra, reg.tail);
}
