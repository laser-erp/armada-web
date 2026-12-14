/**
 * Дубликаты sequentialNumber: repair без рекурсии nextSequentialNumber.
 */
import assert from 'node:assert/strict';

const state = {
  seq: 100,
  orders: [
    { id: 'a', sequentialNumber: 99, createdAt: '2026-01-01' },
    { id: 'b', sequentialNumber: 99, createdAt: '2026-01-02' },
  ],
};

function maxLiveOrderSequentialNumber() {
  let max = 0;
  (state.orders || []).forEach((o) => {
    if (!o || o.sequentialNumber == null) return;
    const n = Number(o.sequentialNumber);
    if (n > max) max = n;
  });
  return max;
}

function repairDuplicateOrderSequentialNumbers() {
  const byNum = new Map();
  (state.orders || []).forEach((o) => {
    if (!o || o.sequentialNumber == null) return;
    const n = Number(o.sequentialNumber);
    if (Number.isNaN(n)) return;
    if (!byNum.has(n)) byNum.set(n, []);
    byNum.get(n).push(o);
  });
  let changed = false;
  byNum.forEach((list) => {
    if (list.length < 2) return;
    list.sort((a, b) => {
      if (a.cancelledAt && !b.cancelledAt) return 1;
      if (b.cancelledAt && !a.cancelledAt) return -1;
      const ea = Number(a.dataEpoch) || Date.parse(a.updatedAt || a.createdAt || 0) || 0;
      const eb = Number(b.dataEpoch) || Date.parse(b.updatedAt || b.createdAt || 0) || 0;
      return eb - ea;
    });
    for (let i = 1; i < list.length; i++) {
      const floor = maxLiveOrderSequentialNumber();
      const seq = Math.max(Number(state.seq) || 0, floor) + 1;
      state.seq = seq;
      list[i].sequentialNumber = seq;
      changed = true;
    }
  });
  return changed;
}

let depth = 0;
function nextSequentialNumber() {
  depth += 1;
  if (depth > 50) throw new RangeError('stack');
  repairDuplicateOrderSequentialNumbers();
  const floor = maxLiveOrderSequentialNumber();
  state.seq = Math.max(Number(state.seq) || 0, floor) + 1;
  return state.seq;
}

repairDuplicateOrderSequentialNumbers();
const n1 = nextSequentialNumber();
assert.ok(n1 > 99);
const nums = state.orders.map((o) => o.sequentialNumber);
assert.equal(new Set(nums).size, nums.length);

console.log('repair-duplicate-seq.test.mjs OK');
