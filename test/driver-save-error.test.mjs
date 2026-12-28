/**
 * Клиент: отказ сохранения карточки водителя не должен считаться успехом.
 * PATCH /drivers вернул ошибку → persistAdminPinImmediate отдаёт ok:false и сообщение
 * «Не сохранилось…», карточка показывает его пользователю (а не «изменение PIN»).
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readWebFile } from './html-dom-lite.mjs';

const syncSrc = readWebFile('core/sync/entity/sent-persist-admin-fleet-entity-immediate.js');
const ctx = vm.createContext({
  navigator: { onLine: true },
  setTimeout: (fn) => { fn(); return 1; },
  clearTimeout: () => {},
  persistLocalOnly: () => {},
  updateDriverNetHint: () => {},
  updateSyncHint: () => {},
  console: { warn: () => {} },
  syncStatus: '',
  persistTimer: null,
  isPushServerStateSuccess: (res) => !!(res && res.ok === true),
  pushServerStateFailureMessage: (res, err) =>
    'Не сохранилось на сервере, повторим автоматически' +
    (err && err.message ? `: ${err.message}` : ''),
  applySyncPushSuccess: () => {},
  applySyncPushFailure: (err, tag) => { ctx.failure = { message: err.message, tag }; },
  pushServerState: async () => {
    ctx.pushCalls = (ctx.pushCalls || 0) + 1;
    throw new Error('Не сохранилось: общая запись не обновлена');
  },
});
vm.runInContext(syncSrc, ctx, { filename: 'sent-persist-admin-fleet-entity-immediate.js' });

const result = await ctx.persistAdminPinImmediate({});
assert.equal(result.ok, false, 'отказ PATCH — не успех');
assert.match(result.message, /Не сохранилось/, 'понятное сообщение об ошибке');
assert.match(result.message, /общая запись не обновлена/, 'ошибка сервера дошла до клиента');
assert.equal(ctx.pushCalls, 3, 'было три попытки, затем ошибка');
assert.equal(ctx.failure && ctx.failure.tag, 'admin pin push');

const card = readWebFile('cabinets/tk/roles/logist/blocks/driver-card/logist-driver-card.js');
assert.match(card, /flashDriverCardOk\(saveResult\.message\|\|'Не сохранилось:/, 'карточка показывает сообщение сервера');
assert.ok(!card.includes('Сервер не принял изменение PIN водителя'), 'прежний неверный текст про PIN убран');

const helpers = readWebFile('cabinets/tk/roles/logist/blocks/driver-card/logist-driver-card-helpers.js');
const el = { textContent: '', style: {}, classes: {}, classList: { toggle: (c, on) => { el.classes[c] = on; } } };
const hctx = vm.createContext({
  $: (id) => (id === 'drv-card-ok' ? el : null),
  setTimeout: () => 1,
  clearTimeout: () => {},
});
vm.runInContext(helpers, hctx, { filename: 'logist-driver-card-helpers.js' });
hctx.flashDriverCardOk('Не сохранилось: тест', true);
assert.equal(el.textContent, 'Не сохранилось: тест');
assert.equal(el.style.display, 'block');
assert.equal(el.classes['toast-err'], true, 'ошибка подсвечена красным');

console.log('driver-save-error: ok');
