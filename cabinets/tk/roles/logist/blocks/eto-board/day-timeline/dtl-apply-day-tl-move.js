/* Функции из cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js (applyDayTlMove, openDayTlMoveConfirm) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js. */

async function applyDayTlMove(ctx) {
  const { order, vehicle, atMs, ymd } = ctx;
  if (!order || !vehicle || !Number.isFinite(atMs)) return { ok: false };
  const undo = {
    orderId: order.id,
    vehicleAt: order.vehicleAt,
    snap: typeof orderAssignmentSnapshot === 'function' ? orderAssignmentSnapshot(order) : null,
  };
  const drv = typeof primaryDriverForVehicle === 'function' ? primaryDriverForVehicle(vehicle) : null;
  const driverName = drv && drv.name;
  const plate = vehicle.plate;
  const firmId =
    typeof adminFleetCompanyId === 'function'
      ? adminFleetCompanyId(order)
      : (typeof currentOwnCompany === 'function' && currentOwnCompany() || {}).id;
  const samePlate = String(order.vehiclePlate || '').trim() === String(plate || '').trim();
  if (driverName && plate && !samePlate && typeof applyOwnFleetAssignment === 'function') {
    const res = await applyOwnFleetAssignment(order, driverName, plate, firmId, {
      allowMismatch: true,
      skipDocsConfirm: true,
    });
    if (!res.ok) {
      if (!res.overloadShown) alert(res.message || 'Не удалось назначить машину');
      return { ok: false };
    }
  }
  order.vehicleAt = new Date(atMs).toISOString();
  if (typeof applyOrderSchedule === 'function') applyOrderSchedule(order);
  if (typeof syncOrderDocsOnAssign === 'function') syncOrderDocsOnAssign(order);
  if (typeof upsertOrder !== 'function') return { ok: false };
  const r = await upsertOrder(order);
  if (!r || !r.ok) {
    alert((r && r.message) || 'Не удалось сохранить заказ');
    return { ok: false };
  }
  showDayTlUndoBanner(undo);
  if (typeof renderAdmin === 'function') renderAdmin();
  return { ok: true };
}

function openDayTlMoveConfirm(ctx) {
  const { order, vehicle, atMs, ymd } = ctx;
  if (!order || !vehicle || !Number.isFinite(atMs)) return;
  const dayOrders = adminDayTimelineOrdersPool(ymd);
  const overlap = adminDayTimelineMoveOverlapMinutes(vehicle, order, dayOrders, atMs);
  const hm = formatHmFromMs(atMs);
  const vehLabel = driverNameForVehicle(vehicle);
  const overlay = ensureDayTlMoveOverlay();
  const body = overlay.querySelector('.day-tl-move-body');
  const title = overlay.querySelector('#day-tl-move-title');
  if (title) title.textContent = adminDayTimelineOrderHeadLabel(order);
  const overlapHtml = overlap > 0
    ? `<p class="day-tl-move-warn">Накладка с другими заказами: ${overlap} мин. Можно перенести, если так задумано.</p>`
    : '';
  if (body) {
    body.innerHTML = `<p class="day-tl-move-q">Перенести на машину <strong>${esc(vehLabel)}</strong>, <strong>${esc(hm)}</strong>?</p>${overlapHtml}
      <div class="day-tl-move-actions">
        <button type="button" class="secondary day-tl-move-cancel">Отмена</button>
        <button type="button" class="primary day-tl-move-ok">Перенести</button>
      </div>`;
    body.querySelector('.day-tl-move-cancel').onclick = () => closeDayTlMoveModal();
    body.querySelector('.day-tl-move-ok').onclick = async () => {
      closeDayTlMoveModal();
      await applyDayTlMove(ctx);
    };
  }
  overlay.hidden = false;
  document.body.classList.add('day-tl-move-open');
}
