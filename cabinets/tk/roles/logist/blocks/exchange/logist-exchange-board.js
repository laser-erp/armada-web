/* АРМАДА logist / exchange — доска биржи (фаза 3 C.1) */
function renderAdminExchangeBoard(orders){
  const mineCount=orders.filter(o=>isMyFirmOrder(o)).length;
  const head=`<div class="board-head">
    <p class="cat-panel-hint">Свои заявки на бирже: вы заказчик перевозки (свой парк уже занят или не подходит). Чужие — «Забрать» как перевозчик.</p>
    ${adminOrdersBulkBarHtml()}
    <div class="board-metrics">
      <div class="m"><span>На бирже</span><b>${orders.length}</b></div>
      <div class="m"><span>Вы заказчик</span><b>${mineCount}</b></div>
      <div class="m"><span>Забрать</span><b>${Math.max(0, orders.length-mineCount)}</b></div>
    </div>
  </div>`;
  if(!orders.length){
    return `${head}<div class="admin-cards"><div class="empty">На бирже пусто. «+ Заказ» → «На биржу» или кнопка у заявки.</div></div>`;
  }
  const myCo=currentOwnCompany();
  const cards=orders.map(o=>{
    const mine=isMyFirmOrder(o);
    const req=orderReqText(o);
    const firmId=mine?(typeof adminFleetCompanyId==='function'?adminFleetCompanyId(o):(myCo&&myCo.id)):(myCo&&myCo.id);
    const drvList=firmId?fleetDriversForCompany(firmId):[];
    const platePack=adminFleetPlateOptionsForOrder(o, firmId);
    const drvOpts=drvList.map(d=>`<option value="${esc(d.name)}">${esc(d.name)}</option>`).join('');
    const plateOpts=platePack.html;
    return `<div class="ex-card">
      <div class="order-card-head">
        ${adminOrderPickHtml(o)}
        <h3>№${o.sequentialNumber}${esc(orderDayLabelSuffix(o.dayNumber))}</h3>
      </div>
      <p>${esc(dateTime(o.createdAt))}</p>
      <p>Заказчик: <strong style="color:var(--text)">${esc(o.ownCompanyName||'—')}</strong>${mine?' (вы)':''}</p>
      <span class="ex-badge ${mine?'':'other'}">${mine?'вы заказчик':'чужой · забрать как перевозчик'}</span>
      <p class="ex-route">${esc(routeText(o))}</p>
      ${orderScheduleLines(o, false)}
      <p style="margin-top:6px">ТС нужно: <strong style="color:var(--text)">${esc(req||'не указано')}</strong></p>
      ${mine?`
        <div class="ex-assign-box">
          <label for="ex-drv-${o.id}">Водитель</label>
          <select id="ex-drv-${o.id}">${drvOpts||`<option value="">— нет водителей —</option>`}</select>
          <label for="ex-plate-${o.id}">Авто под требования</label>
          <select id="ex-plate-${o.id}">${plateOpts||`<option value="">— нет авто в парке —</option>`}</select>
          ${platePack.hintHtml||''}
          ${platePack.okCount===0&&platePack.allCount?`<p class="hint">${esc(platePack.emptyHint)}</p>`:''}
          <div class="ex-actions">
            <button type="button" class="primary ex-assign" data-id="${o.id}">Назначить</button>
            <div class="row">
              <button type="button" class="secondary ex-unpub" data-id="${o.id}">Снять с биржи</button>
              <button type="button" class="secondary open-rates" data-id="${o.id}">Карточка</button>
            </div>
          </div>
        </div>
      `:`
        <div class="ex-actions">
          <button type="button" class="primary ex-claim" data-id="${o.id}">Забрать как перевозчик</button>
          <button type="button" class="secondary open-rates" data-id="${o.id}">Карточка</button>
        </div>
      `}
    </div>`;
  }).join('');
  return `${head}<div class="admin-cards">${cards}</div>`;
}
