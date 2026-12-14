import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function driverCabinetBlockPaths() {
  const bootSrc = readFileSync(path.join(WP, 'boot-loader.js'), 'utf8');
  const m = bootSrc.match(/var DRIVER_EMPLOYEE = \[([\s\S]*?)\];/);
  if (!m) throw new Error('DRIVER_EMPLOYEE missing in boot-loader.js');
  return [...m[1].matchAll(/'([^']+\.js)'/g)].map((x) => x[1]);
}

export function readDriverCabinetSource() {
  return driverCabinetBlockPaths()
    .map((f) => readFileSync(path.join(WP, f), 'utf8'))
    .join('');
}
