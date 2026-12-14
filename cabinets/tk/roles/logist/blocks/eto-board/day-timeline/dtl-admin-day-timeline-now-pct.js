/* Функции из cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js (adminDayTimelineNowPct, adminDayTimelineScrollToNow, updateDayTlNowLines, adminDayTimelineOrderDraggable …) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js. */

function adminDayTimelineNowPct(ymd) {
  if (ymd !== adminDayTimelineTodayYmd()) return null;
  return msToTimelineLeftPct(Date.now(), ymd);
}

function adminDayTimelineScrollToNow(root) {
  if (!root) return;
  const ymd = adminDayTimelineSelectedYmd();
  if (ymd !== adminDayTimelineTodayYmd()) return;
  const scroll = root.querySelector('.day-tl-scroll');
  const nowEl = root.querySelector('.day-tl-now');
  const track = nowEl && nowEl.closest('.day-tl-track');
  if (!scroll || !nowEl || !track) return;
  const pct = parseFloat(nowEl.style.left);
  if (!Number.isFinite(pct)) return;
  const leftPx = (pct / 100) * track.offsetWidth;
  const vehCol = root.querySelector('.day-tl-veh');
  const vehW = vehCol ? vehCol.offsetWidth : 120;
  const target = leftPx + vehW - scroll.clientWidth * 0.35;
  scroll.scrollLeft = Math.max(0, target);
}

function updateDayTlNowLines(root) {
  if (!root) return;
  const pct = adminDayTimelineNowPct(adminDayTimelineSelectedYmd());
  if (pct == null) return;
  root.querySelectorAll('.day-tl-now').forEach((el) => {
    el.style.left = `${pct}%`;
  });
}

function adminDayTimelineOrderDraggable(o) {
  if (!o || o.cancelledAt) return false;
  if (typeof looksClosedOrder === 'function' && looksClosedOrder(o)) return false;
  if (typeof orderNeverStartedTrip === 'function' && !orderNeverStartedTrip(o)) return false;
  if (o.executorType === 'partner' || String(o.partnerSpaceId || '').trim()) return false;
  if (o.onExchange && typeof orderHasDriverVehicleAssigned === 'function' && !orderHasDriverVehicleAssigned(o)) {
    return false;
  }
  return true;
}

function adminDayTimelineSnapMs(ms, ymd) {
  const w = dayWindowMs(ymd);
  const step = DAY_TL_SNAP_MINUTES * 60000;
  let t = Math.round((ms - w.start) / step) * step + w.start;
  if (t < w.start) t = w.start;
  if (t > w.end - step) t = Math.max(w.start, w.end - step);
  return t;
}

function adminDayTimelineMsFromTrackClientX(clientX, trackEl, ymd) {
  if (!trackEl) return NaN;
  const rect = trackEl.getBoundingClientRect();
  if (!rect.width) return NaN;
  const pct = ((clientX - rect.left) / rect.width) * 100;
  const w = dayWindowMs(ymd);
  const ms = w.start + (pct / 100) * w.span;
  return adminDayTimelineSnapMs(ms, ymd);
}

function adminDayTimelineMoveOverlapMinutes(vehicle, order, dayOrders, atMs) {
  if (!vehicle || !order || !Number.isFinite(atMs)) return 0;
  const draft = Object.assign({}, order, { vehicleAt: new Date(atMs).toISOString() });
  const aStart = dayTlOrderScheduleStartMs(draft);
  const aEnd = adminDayTimelineBarEndMs(draft);
  let total = 0;
  ordersOnVehicle(dayOrders, vehicle)
    .filter((o) => o.id !== order.id)
    .forEach((o) => {
      const bStart = dayTlOrderScheduleStartMs(o);
      const bEnd = dayTlOrderScheduleEndMs(o);
      total += scheduleOverlapMinutes(aStart, aEnd, bStart, bEnd);
    });
  return total;
}

function resolveDayTlVehicles() {
  const co = typeof currentOwnCompany === 'function' ? currentOwnCompany() : null;
  const firmId = co && co.id;
  return firmId && typeof fleetVehiclesForCompany === 'function'
    ? fleetVehiclesForCompany(firmId)
    : typeof myCatalogVehicles === 'function'
      ? myCatalogVehicles()
      : [];
}

function findVehicleByRow(rowEl, vehicles) {
  const id = rowEl && rowEl.dataset ? rowEl.dataset.vehicleId : '';
  if (!id) return null;
  return (vehicles || []).find((v) => v && String(v.id || '') === id) || null;
}

function clearDayTlUndoBanner(root) {
  if (dayTlUndoTimer) {
    clearTimeout(dayTlUndoTimer);
    dayTlUndoTimer = null;
  }
  const host = root || $('admin-list');
  if (!host) return;
  host.querySelectorAll('.day-tl-undo-banner').forEach((el) => el.remove());
}

function showDayTlUndoBanner(undo, root) {
  const host = root || $('admin-list');
  if (!host || !undo) return;
  clearDayTlUndoBanner(host);
  const bar = document.createElement('div');
  bar.className = 'day-tl-undo-banner';
  bar.setAttribute('role', 'status');
  bar.innerHTML = `<span class="day-tl-undo-text">Заказ перенесён</span><button type="button" class="secondary day-tl-undo-btn">Вернуть как было</button>`;
  const wrap = host.querySelector('.day-tl-wrap');
  if (wrap) wrap.insertAdjacentElement('afterbegin', bar);
  else host.prepend(bar);
  bar.querySelector('.day-tl-undo-btn').onclick = async () => {
    const order = (state.orders || []).find((o) => o && o.id === undo.orderId);
    if (!order) return;
    if (undo.snap) Object.assign(order, undo.snap);
    else if (undo.vehicleAt) order.vehicleAt = undo.vehicleAt;
    if (typeof applyOrderSchedule === 'function') applyOrderSchedule(order);
    if (typeof syncOrderDocsOnAssign === 'function') syncOrderDocsOnAssign(order);
    if (typeof upsertOrder === 'function') await upsertOrder(order);
    clearDayTlUndoBanner(host);
    if (typeof renderAdmin === 'function') renderAdmin();
  };
  dayTlUndoTimer = setTimeout(() => clearDayTlUndoBanner(host), DAY_TL_UNDO_MS);
}

function ensureDayTlMoveOverlay() {
  let el = document.getElementById('day-tl-move-overlay');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'day-tl-move-overlay';
  el.className = 'kanban-assign-overlay day-tl-move-overlay';
  el.hidden = true;
  el.innerHTML = `<div class="kanban-assign-modal day-tl-move-modal" role="dialog" aria-modal="true" aria-labelledby="day-tl-move-title">
    <header class="kanban-assign-modal-head">
      <h2 id="day-tl-move-title">Перенос заказа</h2>
      <button type="button" class="kanban-assign-close day-tl-move-close" aria-label="Закрыть">×</button>
    </header>
    <div class="kanban-assign-modal-body day-tl-move-body"></div>
  </div>`;
  document.body.appendChild(el);
  el.querySelector('.day-tl-move-close').onclick = () => {
    el.hidden = true;
    document.body.classList.remove('day-tl-move-open');
  };
  el.onclick = (e) => {
    if (e.target === el) {
      el.hidden = true;
      document.body.classList.remove('day-tl-move-open');
    }
  };
  return el;
}

function closeDayTlMoveModal() {
  const el = document.getElementById('day-tl-move-overlay');
  if (el) el.hidden = true;
  document.body.classList.remove('day-tl-move-open');
}
