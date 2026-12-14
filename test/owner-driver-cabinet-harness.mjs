import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function ownerDriverCabinetBlockPaths() {
  const bootSrc = readFileSync(path.join(WP, 'boot-loader.js'), 'utf8');
  const m = bootSrc.match(/var OWNER_DRIVER_CABINET = \[([\s\S]*?)\];/);
  if (!m) throw new Error('OWNER_DRIVER_CABINET missing in boot-loader.js');
  return [...m[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]);
}

export function readOwnerDriverCabinetSource() {
  return ownerDriverCabinetBlockPaths()
    .map((f) => readFileSync(path.join(WP, f), 'utf8'))
    .join('');
}
