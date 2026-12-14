/* Функции из cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js (wireDayTlDrag, dayTimelineBarHtml) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js. */

function wireDayTlDrag(root) {
  if (!root) return;
  const ymd = adminDayTimelineSelectedYmd();
  const dragState = {
    active: false,
    orderId: null,
    pendingOrderId: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    moved: false,
    longPressTimer: null,
    ghost: null,
  };

  const cleanupDragVisual = () => {
    if (dragState.ghost && dragState.ghost.parentNode) dragState.ghost.parentNode.removeChild(dragState.ghost);
    dragState.ghost = null;
    root.querySelectorAll('.day-tl-row--drop-target').forEach((el) => el.classList.remove('day-tl-row--drop-target'));
    root.querySelectorAll('.day-tl-bar--dragging').forEach((el) => el.classList.remove('day-tl-bar--dragging'));
  };

  const endDrag = () => {
    if (dragState.longPressTimer) {
      clearTimeout(dragState.longPressTimer);
      dragState.longPressTimer = null;
    }
    dragState.active = false;
    dragState.orderId = null;
    dragState.pointerId = null;
    dragState.moved = false;
    cleanupDragVisual();
  };

  const startDrag = (bar, orderId, pointerId) => {
    dragState.pendingOrderId = null;
    dragState.active = true;
    dragState.orderId = orderId;
    dragState.pointerId = pointerId;
    dragState.moved = false;
    bar.classList.add('day-tl-bar--dragging');
    const ghost = bar.cloneNode(true);
    ghost.classList.add('day-tl-drag-ghost');
    ghost.classList.remove('day-tl-bar--dragging');
    document.body.appendChild(ghost);
    dragState.ghost = ghost;
    if (typeof bar.setPointerCapture === 'function') {
      try {
        bar.setPointerCapture(pointerId);
      } catch (_) {}
    }
  };

  root.querySelectorAll('.day-tl-bar--draggable').forEach((bar) => {
    bar.onpointerdown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      const orderId = bar.dataset.dayTlOrder;
      if (!orderId) return;
      dragState.pendingOrderId = orderId;
      dragState.startX = e.clientX;
      dragState.startY = e.clientY;
      dragState.pointerId = e.pointerId;
      const isTouch = e.pointerType === 'touch';
      const begin = () => startDrag(bar, orderId, e.pointerId);
      if (isTouch) dragState.longPressTimer = setTimeout(begin, DAY_TL_DRAG_LONG_PRESS_MS);
      else begin();
    };
  });

  const onMove = (e) => {
    if (dragState.longPressTimer) {
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      if (dx * dx + dy * dy > DAY_TL_DRAG_MOVE_PX * DAY_TL_DRAG_MOVE_PX) {
        clearTimeout(dragState.longPressTimer);
        dragState.longPressTimer = null;
      }
    }
    if (!dragState.active || e.pointerId !== dragState.pointerId) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    if (!dragState.moved && dx * dx + dy * dy > DAY_TL_DRAG_MOVE_PX * DAY_TL_DRAG_MOVE_PX) dragState.moved = true;
    if (!dragState.moved) return;
    if (dragState.ghost) {
      dragState.ghost.style.left = `${e.clientX + 8}px`;
      dragState.ghost.style.top = `${e.clientY + 8}px`;
    }
    root.querySelectorAll('.day-tl-row--drop-target').forEach((el) => el.classList.remove('day-tl-row--drop-target'));
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.day-tl-row');
    if (row && !row.classList.contains('day-tl-row--partner')) row.classList.add('day-tl-row--drop-target');
  };

  const onUp = (e) => {
    if (e.pointerId !== dragState.pointerId) return;
    if (dragState.longPressTimer) {
      clearTimeout(dragState.longPressTimer);
      dragState.longPressTimer = null;
    }
    if (!dragState.active && dragState.pendingOrderId) {
      const oid = dragState.pendingOrderId;
      dragState.pendingOrderId = null;
      if (typeof openDetail === 'function') openDetail(oid);
      return;
    }
    if (!dragState.active) return;
    const wasClick = !dragState.moved;
    const orderId = dragState.orderId;
    dragState.pendingOrderId = null;
    endDrag();
    if (wasClick) {
      if (typeof openDetail === 'function') openDetail(orderId);
      return;
    }
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.day-tl-row');
    const track = row?.querySelector('.day-tl-track');
    if (!row || row.classList.contains('day-tl-row--partner') || !track) return;
    const atMs = adminDayTimelineMsFromTrackClientX(e.clientX, track, ymd);
    if (!Number.isFinite(atMs)) return;
    const vehicles = resolveDayTlVehicles();
    const vehicle = findVehicleByRow(row, vehicles);
    const order = (state.orders || []).find((o) => o && o.id === orderId);
    if (!order || !vehicle) return;
    openDayTlMoveConfirm({ order, vehicle, atMs, ymd });
  };

  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', endDrag);
}

function dayTimelineBarHtml(o, ymd) {
  const start = dayTlOrderScheduleStartMs(o);
  const end = adminDayTimelineBarEndMs(o);
  const left = msToTimelineLeftPct(start, ymd);
  const width = msToTimelineWidthPct(start, end, ymd);
  if (width <= 0) return '';
  const cancelled = adminDayTimelineOrderIsCancelled(o);
  let stCls = cancelled ? 'cancelled' : (typeof orderStatusClass === 'function' ? orderStatusClass(o) : '') || 'assigned';
  const route = shortRouteLabel(o);
  const headTitle = adminDayTimelineOrderHeadLabel(o);
  const dragOk = !cancelled && adminDayTimelineOrderDraggable(o);
  const dragCls = dragOk ? ' day-tl-bar--draggable' : ' day-tl-bar--locked';
  const lockHint = dragOk ? '' : ' · перенос недоступен';
  return `<button type="button" class="day-tl-bar order-status ${esc(stCls)}${dragCls}" data-day-tl-order="${esc(o.id)}" style="left:${left}%;width:${width}%" title="${esc(headTitle)}${lockHint}">
    <span class="day-tl-bar-num">${adminDayTimelineOrderBarNumHtml(o)}</span>
    ${route ? `<span class="day-tl-bar-route">${esc(route)}</span>` : ''}
  </button>`;
}
