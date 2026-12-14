/* Функции из cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js (renderAdminDayTimelineBoard, shiftYmd, disposeAdminDayTimeline, wireAdminDayTimeline) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/tk/roles/logist/blocks/eto-board/logist-day-timeline.js. */

function renderAdminDayTimelineBoard() {
  const ymd = adminDayTimelineSelectedYmd();
  const orders = adminDayTimelineOrdersPool(ymd);
  const co = typeof currentOwnCompany === 'function' ? currentOwnCompany() : null;
  const firmId = co && co.id;
  const vehicles = firmId && typeof fleetVehiclesForCompany === 'function'
    ? fleetVehiclesForCompany(firmId)
    : typeof myCatalogVehicles === 'function'
      ? myCatalogVehicles()
      : [];
  const hours = adminDayTimelineHourLabels();
  const nowPct = adminDayTimelineNowPct(ymd);
  const headCells = hours.map((h) => `<div class="day-tl-hour">${esc(h)}</div>`).join('');

  const bodyRows = vehicles.map((v) => {
    const vehOrdersAll = ordersOnVehicle(orders, v);
    const vehOrders = adminDayTimelineActiveOrders(vehOrdersAll);
    vehOrders.sort((a, b) => dayTlOrderScheduleStartMs(a) - dayTlOrderScheduleStartMs(b));
    const overlaps = adminDayTimelineOverlapSegments(v, vehOrders);
    const freeLbl =
      vehOrdersAll.length && (!vehOrders || !vehOrders.length)
        ? ''
        : adminDayTimelineFreeLabel(v, vehOrders, ymd);
    const bars = vehOrdersAll.map((o) => dayTimelineBarHtml(o, ymd)).join('');
    const overlapHtml = overlaps
      .map((seg) => {
        const left = msToTimelineLeftPct(seg.from, ymd);
        const width = msToTimelineWidthPct(seg.from, seg.to, ymd);
        if (width <= 0) return '';
        return `<div class="day-tl-overlap" style="left:${left}%;width:${width}%"><span class="day-tl-overlap-label">пересечение ${seg.mins} мин</span></div>`;
      })
      .join('');
    const freeHtml = freeLbl ? `<span class="day-tl-free">${esc(freeLbl)}</span>` : '';
    return `<div class="day-tl-row" data-vehicle-id="${esc(v.id || '')}">
      <div class="day-tl-veh"><div class="day-tl-veh-text">${vehicleRowLabelHtml(v)}</div>${freeHtml}</div>
      <div class="day-tl-track">
        ${nowPct != null ? `<div class="day-tl-now" style="left:${nowPct}%"></div>` : ''}
        ${bars}
        ${overlapHtml}
      </div>
    </div>`;
  });

  const partner = partnerOrdersOnDay(orders);
  const partnerBars = partner.length ? partner.map((o) => dayTimelineBarHtml(o, ymd)).join('') : '';
  bodyRows.push(`<div class="day-tl-row day-tl-row--partner">
      <div class="day-tl-veh"><span class="day-tl-veh-text">Партнёры с биржи</span></div>
      <div class="day-tl-track">${partnerBars || '<span class="day-tl-partner-empty">нет</span>'}</div>
    </div>`);

  const unassigned = orders.filter((o) => {
    if (adminDayTimelineOrderIsCancelled(o)) return false;
    if (o.executorType === 'partner') return false;
    if (typeof isLogistInboxOrder === 'function' && isLogistInboxOrder(o)) return true;
    if (typeof orderHasDriverVehicleAssigned === 'function' && !orderHasDriverVehicleAssigned(o)) {
      return true;
    }
    return false;
  });

  const unassignedHtml = unassigned.length
    ? `<section class="day-tl-unassigned">
      <h3>Не распределены</h3>
      <ul>${unassigned
        .map((o) => {
          const hint = adminDayTimelineFitsHint(o);
          const when =
            o.vehicleAt && typeof formatRuDateTimeAt === 'function'
              ? formatRuDateTimeAt(o.vehicleAt)
              : '';
          const fitsCls = hint.indexOf('успевает:') === 0 ? 'day-tl-fits' : 'day-tl-fits day-tl-fits--warn';
          const unLbl = adminDayTimelineOrderHeadLabel(o);
          return `<li><button type="button" class="day-tl-unassigned-item" data-day-tl-order="${esc(o.id)}">${esc(unLbl)}${when ? ` · ${esc(when)}` : ''}</button><span class="${fitsCls}">${esc(hint)}</span></li>`;
        })
        .join('')}</ul>
    </section>`
    : '';

  const dp = ymd.split('-').map(Number);
  const d = new Date(dp[0], dp[1] - 1, dp[2]);
  const title = Number.isNaN(d.getTime())
    ? ymd
    : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' });

  const todayYmd = adminDayTimelineTodayYmd();
  const navOn = (shift) => {
    if (shift === 0) return ymd === todayYmd;
    if (shift === -1) return ymd === shiftYmd(todayYmd, -1);
    if (shift === 1) return ymd === shiftYmd(todayYmd, 1);
    return false;
  };
  const navCls = (shift) => (navOn(shift) ? ' on' : '');

  return `<div class="day-tl-wrap">
    <div class="day-tl-toolbar">
      <div class="day-tl-day-nav admin-view-toggle" role="group" aria-label="День ленты">
        <button type="button" data-day-tl-shift="-1" class="${navCls(-1).trim()}">вчера</button>
        <button type="button" data-day-tl-shift="0" class="${navCls(0).trim()}">сегодня</button>
        <button type="button" data-day-tl-shift="1" class="${navCls(1).trim()}">завтра</button>
        <label class="day-tl-cal-embed"><input type="text" id="day-tl-date" lang="ru" inputmode="numeric" maxlength="10" placeholder="ДД.ММ.ГГГГ" value="${esc(ruDateFromYmd(ymd))}" aria-label="Дата ленты" autocomplete="off" /></label>
      </div>
      <p class="day-tl-day-title">${esc(title)} · ${DAY_START_H}:00–${DAY_END_H}:00</p>
    </div>
    <div class="day-tl-scroll">
      <div class="day-tl-head">
        <div class="day-tl-veh day-tl-veh--head">Машина</div>
        <div class="day-tl-track day-tl-track--head">
          <div class="day-tl-grid">${headCells}</div>
        </div>
      </div>
      <div class="day-tl-body">${bodyRows.join('') || '<p class="empty">Нет машин в парке</p>'}</div>
    </div>
    ${unassignedHtml}
  </div>`;
}

function shiftYmd(ymd, deltaDays) {
  const p = ymd.split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2] + deltaDays);
  return ymdFromDate(d);
}

function disposeAdminDayTimeline() {
  if (dayTlNowTimer) {
    clearInterval(dayTlNowTimer);
    dayTlNowTimer = null;
  }
  clearDayTlUndoBanner();
}

function wireAdminDayTimeline() {
  const root = $('admin-list');
  if (!root) return;
  root.querySelectorAll('[data-day-tl-shift]').forEach((btn) => {
    btn.onclick = () => {
      const shift = +btn.dataset.dayTlShift;
      let ymd = adminDayTimelineSelectedYmd();
      if (shift === 0) ymd = adminDayTimelineTodayYmd();
      else ymd = shiftYmd(ymd, shift);
      setAdminDayTimelineYmd(ymd);
      renderAdmin();
    };
  });
  const cal = root.querySelector('#day-tl-date');
  if (cal) {
    cal.oninput = () => {
      if (typeof globalThis.maskRuDateInput === 'function') cal.value = globalThis.maskRuDateInput(cal.value);
    };
    const applyDayTlDate = () => {
      let v = cal.value;
      if (typeof globalThis.formatRuDateInput === 'function') v = globalThis.formatRuDateInput(v);
      cal.value = v;
      const next = ymdFromRuDateText(v);
      if (!next) return;
      setAdminDayTimelineYmd(next);
      renderAdmin();
    };
    cal.onchange = applyDayTlDate;
    cal.onblur = applyDayTlDate;
  }
  root.querySelectorAll('[data-day-tl-order]').forEach((el) => {
    if (el.classList.contains('day-tl-bar')) return;
    el.onclick = (e) => {
      e.preventDefault();
      if (typeof openDetail === 'function') openDetail(el.dataset.dayTlOrder);
    };
  });
  wireDayTlDrag(root);
  if (dayTlNowTimer) {
    clearInterval(dayTlNowTimer);
    dayTlNowTimer = null;
  }
  if (adminDayTimelineSelectedYmd() === adminDayTimelineTodayYmd()) {
    requestAnimationFrame(() => adminDayTimelineScrollToNow(root));
    dayTlNowTimer = setInterval(() => updateDayTlNowLines(root), 60000);
  }
}
