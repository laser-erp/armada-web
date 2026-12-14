import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { movedFullSource } from './app-core-parts.mjs'; // фаза 7.4: части + остаток

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = movedFullSource('onboarding.js');

assert.match(src, /userSuffix/, 'per-user suffix');
assert.match(src, /persistOnboardingDone/, 'server persist hook');
assert.match(src, /onboardingDoneAt/, 'onboarding timestamp');
assert.match(src, /onboard-tooltip--mobile-dock/, 'mobile dock layout');
assert.match(src, /openRoleHelpMenu/, 'help menu with tour replay');
assert.match(src, /maybeCustomer\(\)\{[\s\S]*done\(KEYS\.customer\)/, 'customer tour respects done flag');

console.log('onboarding-user-key.test.mjs: passed');
