/**
 * Назначение на партнёра-П2: partnerSpaceId и executorType carrier.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { srcWithModules } from './src-with-modules.mjs'; // после разделения кода функции — в core/ и cabinets/

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const admin = srcWithModules('admin.js');
assert.match(admin, /function applyCarrierDirectoryAssignment\(/);
assert.match(admin, /partnerSpaceIdForCarrierCard/);
assert.match(admin, /adminExternalCarrierCard/);
