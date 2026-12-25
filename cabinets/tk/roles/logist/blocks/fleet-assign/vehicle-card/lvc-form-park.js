/* Карточка ТС: секция «Парк / водители / доступность» — экипаж и график работы. */
function vccParkSectionHtml(v,d){
  const {crewHtml}=d;
  const crew=typeof vehicleCrewSummary==='function'?vehicleCrewSummary(v):'';
  const avail=vccVehicleAvailability(v);
  const summary=[crew||'водитель не указан',avail.label].filter(Boolean).join(' · ');
  return `${vccSecOpen('park','Парк / водители / доступность',false,summary)}
      <div class="vcc-sub">
        <h4>Экипаж / водители</h4>
        <p class="form-section-hint">Привяжите любого своего водителя или нескольких — экипаж на это авто.</p>
        <label>Название экипажа (необязательно)<input id="vc-crew-name" value="${esc(v.crewName||'')}" placeholder="Например: смена А" /></label>
        ${crewHtml}
        <button type="button" class="primary cat-add-btn" id="vc-save-crew" style="margin-top:8px">Сохранить экипаж</button>
      </div>
      <div class="vcc-sub">
        <h4>Доступность</h4>
        <p class="hint">Статус: <b>${esc(avail.label)}</b>. Машина считается занятой, пока по ней есть открытый заказ или бронь на это время.</p>
      </div>
      <div class="vcc-sub vcc-sched-sub">
        ${typeof vccScheduleHtml==='function'?vccScheduleHtml(v):(typeof scheduleTabHtml==='function'?scheduleTabHtml(v):'')}
      </div>
    ${vccSecClose()}`;
}
