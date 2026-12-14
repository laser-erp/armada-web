import { srcWithModules } from './src-with-modules.mjs';
/**
 * Регистрация заказчика: не показывать кабинет медработника без .show; сброс чужих ролей.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCustomerCabinetSource } from './customer-boot-harness.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const styles = readFileSync(path.join(root, 'styles.css'), 'utf8');
assert.match(
  styles,
  /#staff-mechanic\.show,#staff-medical\.show\{display:flex/,
  'staff cabinets must not use display:flex without .show'
);
assert.doesNotMatch(
  styles,
  /#staff-mechanic,#staff-medical\{display:flex/,
  'legacy staff display:flex without .show'
);

const store = srcWithModules('store.js'); // фаза 7.4: функции — в core/store
assert.match(store, /function armadaClearRoleSessionsExcept\(/, 'armadaClearRoleSessionsExcept');
assert.match(store, /armadaDedicatedCustomerEntryUrl\(\)\) return false/, 'no admin auto-restore on /z/');

const invite = readFileSync(path.join(root, 'customer-invite.js'), 'utf8');
assert.match(invite, /armadaClearRoleSessionsExcept\('customer'\)/, 'invite clears other roles');
assert.match(invite, /REGISTER_TIMEOUT_MS/, 'invite register timeout');

const customer = readCustomerCabinetSource();
assert.match(customer, /bootDedicatedCustomerEntry/, 'customer dedicated boot');
assert.match(customer, /clearSession:false/, 'login keeps pending customer session');

console.log('customer-invite-role-isolation.test.mjs OK');
