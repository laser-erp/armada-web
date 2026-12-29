/* Вторая половина cabinets/driver-employee/blocks/driver-cabinet-part02.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ driver-cabinet-part02.js. */
function renderDriverHome(){
  const sumEl=$('driver-home-summary');
  const listEl=$('driver-home-orders');
  const homeEl=$('driver-home');
  if(!sumEl || !listEl || !homeEl) return;
  if(!DRIVER || !document.querySelector('#driver.show')){
    homeEl.style.display='none';
    return;
  }
  homeEl.style.display='flex';
  // 29.12: «Км сегодня» — с сервера (одно число с «Итогом дня»); после ответа — перерисовать.
  if(typeof orderDaySummaryPrefetch==='function'){
    const todayKey=typeof moscowDayKey==='function'?moscowDayKey(new Date()):'';
    if(todayKey) orderDaySummaryPrefetch([todayKey], renderDriverHome);
  }
  const st=driverHomeStats();
  sumEl.innerHTML=`
    <div class="m"><span>Смена</span><b class="${esc(st.shiftCls)}">${esc(st.shiftVal)}</b></div>
    <div class="m"><span>Км сегодня</span>${typeof driverDayKmHtml==='function'?driverDayKmHtml({km:st.km,hint:st.kmHint}):`<b>${esc(st.km!=null?fmt(st.km):'—')}</b>`}</div>
    <div class="m"><span>Заказы</span><b title="Закрытые за смену · активные в работе">${esc(driverHomeOrdersLabel(st.done, st.activeCount))}</b></div>
    <div class="m"><span>Заработок</span><b class="accent">${st.pay?esc(fmt(st.pay))+' ₽':'—'}</b></div>`;
  if(!st.active.length){
    listEl.innerHTML='';
    return;
  }
  listEl.innerHTML=`<div class="driver-home-orders-hint">
    <span>Активных заявок: <b>${st.active.length}</b> — карточки и маршрут во вкладке «Заявки».</span>
    <button type="button" class="secondary" id="driver-home-goto-orders">Открыть заявки</button>
  </div>`;
  const go=$('driver-home-goto-orders');
  if(go) go.onclick=()=>showOrders();
}
function updateDriverChrome(){
  const t=$('driver-title');
  const sub=$('driver-sub');
  const chip=$('driver-shift-chip');
  const buildEl=$('driver-build');
  if(buildEl) buildEl.textContent=driverTodayLabel();
  if(!DRIVER){
    if(t){ t.textContent='Водитель'; t.title=''; }
    if(sub) sub.textContent='';
    if(chip){ chip.hidden=true; chip.textContent=''; chip.className='driver-shift-chip'; }
    renderDriverHome();
    return;
  }
  const firm=typeof driverSessionCompanyLabel==='function'?driverSessionCompanyLabel(DRIVER_COMPANY_ID, DRIVER)
    :(DRIVER_COMPANY_ID?((findCompanyById(DRIVER_COMPANY_ID)||{}).name||''):'');
  if(t){ t.textContent=DRIVER; t.title=firm?`${DRIVER} · ${firm}`:DRIVER; }
  if(sub) sub.textContent=firm||'';
  if(chip){
    const s=driverEtoShift();
    if(s && !s.endedAt){
      const needClose=shiftAwaitingClose();
      const etoOk=isEtoDone(s);
      chip.hidden=false;
      chip.textContent=needClose?'Закройте смену':(etoOk?(s.vehiclePlate?`Смена · ${s.vehiclePlate}`:'Смена открыта'):etoStepLabel(s));
      chip.className='driver-shift-chip '+(needClose?'warn':(etoOk?'ok':'wait'));
    } else {
      chip.hidden=true;
      chip.textContent='';
      chip.className='driver-shift-chip';
    }
  }
  renderDriverHome();
  updateDriverEtoBadge();
  updateDriverNetHint();
}
function driverPickRows(preferName){
  const rows=(state.drivers||[]).filter(d=>(d.name||'').trim());
  const prefer=String(preferName||'').trim();
  rows.sort((a,b)=>{
    const aYou=prefer && samePersonName(a.name, prefer)?0:1;
    const bYou=prefer && samePersonName(b.name, prefer)?0:1;
    if(aYou!==bYou) return aYou-bYou;
    const fa=a.companyName||'', fb=b.companyName||'';
    const c=fa.localeCompare(fb,'ru');
    if(c) return c;
    return String(a.name).localeCompare(String(b.name),'ru');
  });
  return rows;
}
let driverLoginStep='phone';
let driverLoginCandidates=[];
let driverLoginSelected=null;
function driverLoginPhoneEl(){ return $('drv-login-phone'); }
function driverLoginPinWrap(){ return $('drv-login-pin-wrap'); }
function driverLoginPickPanel(){ return $('driver-pick-panel'); }
function resetDriverLoginUi(){
  driverLoginStep='phone';
  driverLoginCandidates=[];
  driverLoginSelected=null;
  const pinWrap=driverLoginPinWrap();
  const pick=driverLoginPickPanel();
  const phoneOk=$('drv-login-phone-ok');
  const loginOk=$('drv-login-ok');
  if(pinWrap) pinWrap.style.display='none';
  if(pick) pick.style.display='none';
  if(phoneOk) phoneOk.style.display='';
  if(loginOk) loginOk.style.display='none';
}
