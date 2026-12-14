/** №214: сообщение «Выехал · заказ №N» из старой смены не делает новую заявку с тем же номером «в пути». */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const mk = () => {
  const sb = vm.createContext({ mergeOrderFields: () => false, canHydrateCloseFromShiftMessage: () => false, ensureOrderTimeStamps: (o) => o, save: () => {}, saveState: () => {}, state: {} });
  for (const f of ['core/app/app-hydrate-msg-after-order.js', 'core/app/app-hydrate-orders-from-messages.js']) vm.runInContext(readFileSync(path.join(root, f), 'utf8'), sb);
  return sb;
};
const oldShift = { orders: [], messages: [
  { author: 'driver', text: 'Выехал · заказ №999893772 · 1500 км', at: '2026-11-24T20:15:00.000Z' },
  { author: 'bot', text: 'Выезд зафиксирован. Заказ №999893772. Одометр выезда: 1500', at: '2026-11-24T20:15:01.000Z' },
] };
// новая заявка с повторившимся номером, создана утром — не «в пути»
let sb = mk();
sb.state.orders = [{ id: 'new', sequentialNumber: 999893772, createdAt: '2026-11-25T04:44:00.000Z', startOdometer: null }];
sb.state.shifts = [oldShift];
vm.runInContext('hydrateOrdersFromMessages()', sb);
assert.equal(sb.state.orders[0].departOdometer, undefined, 'старое сообщение не применяется к новой заявке');
assert.equal(sb.state.orders[0].departAt, undefined);
// та же заявка, созданная до сообщения, — выезд восстанавливается как раньше
sb = mk();
sb.state.orders = [{ id: 'old', sequentialNumber: 999893772, createdAt: '2026-11-24T20:10:00.000Z', startOdometer: null }];
sb.state.shifts = [oldShift];
vm.runInContext('hydrateOrdersFromMessages()', sb);
assert.equal(sb.state.orders[0].departOdometer, 1500, 'своё сообщение по-прежнему восстанавливает выезд');
// нет даты создания — поведение как раньше
assert.equal(vm.runInContext("hydrateMsgAfterOrder({}, {at:'2026-01-01T00:00:00Z'})", sb), true);
console.log('depart-msg-reused-seq-214: OK');
