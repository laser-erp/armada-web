/* АРМАДА owner-driver-cabinet — блок 06 */
function renderOwnerDriverExchange(){
  const el=$('owner-driver-view');
  if(!el) return;
  el.classList.remove('owner-driver-narrow');
  if(!ownerDriverExchangeModuleEnabled()){
    ownerDriverWireExchangeLockedPanel(el);
    return;
  }
  const board=ownerDriverOpenExchangeOrders();
  const mineOn=ownerDriverMyOrdersOnExchange();
  const toPub=ownerDriverPublishableOrders();
  const boardHtml=board.length?board.map(o=>{
    const route=typeof routeText==='function'?routeText(o):`${o.loading||''} → ${o.unloading||''}`;
    return `<article class="owner-driver-trip">
      <div class="owner-driver-trip-head"><b>№${esc(o.sequentialNumber)}</b><span class="st">На бирже</span></div>
      <div class="meta">${esc(route)}</div>
      <div class="meta">${o.vehicleAt&&typeof formatRuDateTimeAt==='function'?`Подача ${esc(formatRuDateTimeAt(o.vehicleAt))}`:''}</div>
      <button type="button" class="primary od-ex-claim" data-id="${esc(o.id)}">Взять</button>
    </article>`;
  }).join(''):'<p class="hint">Сейчас нет чужих заявок на бирже.</p>';
  const mineHtml=mineOn.length?mineOn.map(o=>{
    const route=typeof routeText==='function'?routeText(o):'';
    return `<article class="owner-driver-trip"><div class="meta"><b>№${esc(o.sequentialNumber)}</b> · ${esc(route)} — ждём перевозчика</div></article>`;
  }).join(''):'<p class="hint">Ваших заявок на бирже нет.</p>';
  const pubHtml=toPub.length?`<ul class="owner-driver-mod-list">${toPub.map(o=>{
    const route=typeof routeText==='function'?routeText(o):'';
    return `<li><b>№${esc(o.sequentialNumber)}</b> ${esc(route)}
      <button type="button" class="secondary od-ex-publish" data-id="${esc(o.id)}" style="margin-top:6px">Выставить на биржу</button></li>`;
  }).join('')}</ul>`:'<p class="hint">Нет своих открытых рейсов для биржи — создайте заказ.</p>';
  el.innerHTML=`<h2 class="owner-driver-h2">Биржа</h2>
    <p class="hint">Чужие заявки — «Взять». Свои открытые рейсы — «Выставить на биржу».</p>
    <h3 class="owner-driver-h3">Открытые заказы</h3>${boardHtml}
    <h3 class="owner-driver-h3">Мои на бирже</h3>${mineHtml}
    <h3 class="owner-driver-h3">Выставить мой заказ</h3>${pubHtml}`;
  el.querySelectorAll('.od-ex-claim').forEach(b=>{ b.onclick=()=>ownerDriverClaimExchangeOrder(b.dataset.id); });
  el.querySelectorAll('.od-ex-publish').forEach(b=>{ b.onclick=()=>ownerDriverPublishOrderToExchange(b.dataset.id); });
}

function renderOwnerDriverTariff(){
  const el=$('owner-driver-view');
  if(!el) return;
  el.classList.add('owner-driver-narrow');
  const sp=ownerDriverSpaceForSession();
  const ent=ownerDriverEntitlementsForSession();
  const tariffId=ent.tariffId||'';
  const tariff=typeof platformTariffById==='function'?platformTariffById(tariffId):null;
  const tariffLabel=(tariff&&tariff.labelRu)||tariffId||'—';
  const maxV=ent.maxVehicles!=null?ent.maxVehicles:'—';
  const fleet=ownerDriverFleetVehicles();
  const vehCount=fleet.length;
  const modList=SPACE_MODULE_IDS.map(mid=>{
    const on=ent.modules[mid]!==false;
    const lab=SPACE_MODULE_LABELS[mid]||mid;
    return `<li class="${on?'':'off'}">${esc(lab)} — ${on?'включён':'нет'}</li>`;
  }).join('');
  let paidBlock='<p class="hint">Оплата: не задана (уточните у администратора).</p>';
  if(sp&&typeof ownerSubscriptionStatusForSpace==='function'){
    const st=ownerSubscriptionStatusForSpace(sp);
    const iso=typeof ownerPaidUntilIsoFromSpace==='function'?ownerPaidUntilIsoFromSpace(sp):null;
    const fmt=iso&&typeof formatBillingDate==='function'?formatBillingDate(iso):(iso?iso.slice(0,10):'—');
    if(st.phase==='active') paidBlock=`<p><span class="lbl">Оплачено до:</span> <b>${esc(fmt)}</b> (осталось ${esc(String(st.daysLeft))} дн.)</p>`;
    else if(st.phase==='grace') paidBlock=`<p class="owner-driver-save-notice">Оплачено до ${esc(fmt)} — льготный период, осталось ${esc(String(st.daysLeft))} дн.</p>`;
    else if(st.phase==='expired') paidBlock=`<p class="error">Подписка закончилась ${esc(fmt)}. Обратитесь к администратору.</p>`;
  }
  el.innerHTML=`<h2 class="owner-driver-h2">Мой тариф</h2>
    <p><b>${esc(tariffLabel)}</b></p>
    <p class="hint">Машин: <b>${esc(String(vehCount))}</b> из <b>${esc(String(maxV))}</b></p>
    ${paidBlock}
    <h3 class="owner-driver-h3">Модули</h3>
    <ul class="owner-driver-mod-list">${modList}</ul>
    <button type="button" class="secondary" id="od-tariff-change">Сменить тариф</button>
    <div id="od-tariff-change-hint" class="hint" hidden style="margin-top:10px">
      <p>Чтобы сменить тариф, обратитесь к администратору.</p>
      ${ownerDriverSupportContactsHtml()}
    </div>`;
  const btn=$('od-tariff-change');
  const hint=$('od-tariff-change-hint');
  if(btn&&hint) btn.onclick=()=>{ hint.hidden=false; };
}

function renderOwnerDriverProfile(){
  const el=$('owner-driver-view');
  if(!el) return;
  el.classList.add('owner-driver-narrow');
  const name=typeof DRIVER!=='undefined'&&DRIVER?esc(DRIVER):'—';
  el.innerHTML=`<h2 class="owner-driver-h2">Профиль</h2>
    <p class="hint">${name}</p>
    <div class="owner-driver-list">
      <button type="button" class="owner-driver-list-row" id="od-prof-tariff">Мой тариф</button>
      <button type="button" class="owner-driver-list-row" id="od-prof-branding">Оформление кабинета</button>
      <button type="button" class="owner-driver-list-row" id="od-prof-requisites">Реквизиты</button>
      <button type="button" class="owner-driver-list-row" id="od-prof-settings">Настройки расчёта</button>
      <button type="button" class="owner-driver-list-row" id="od-prof-doc-expiry">Сроки документов</button>
    </div>`;
  $('od-prof-tariff').onclick=()=>ownerDriverShowView('tariff');
  const br=$('od-prof-branding');
  if(br) br.onclick=()=>ownerDriverShowView('theme');
  $('od-prof-requisites').onclick=()=>ownerDriverShowView('requisites');
  $('od-prof-settings').onclick=()=>ownerDriverShowView('settings');
  const de=$('od-prof-doc-expiry');
  if(de) de.onclick=()=>ownerDriverShowView('doc-expiry');
  /* «Забыли PIN?» для частника (Евгений 15.11) */
  if(typeof mountRecoveryEmailBlock==='function') mountRecoveryEmailBlock(el);
}

function renderOwnerDriverDocExpiry(){
  const el=$('owner-driver-view');
  if(!el) return;
  el.classList.add('owner-driver-narrow');
  const sid=typeof ownerDriverSpaceId==='function'?ownerDriverSpaceId():null;
  const sp=sid&&typeof findSpaceById==='function'?findSpaceById(sid):null;
  if(typeof renderCabinetDocExpirySettings==='function'){
    renderCabinetDocExpirySettings(el);
    return;
  }
  el.innerHTML='<h2 class="owner-driver-h2">Сроки документов</h2><p class="hint">Модуль напоминаний не загружен.</p>';
}

function renderOwnerDriverSettings(){
  const el=$('owner-driver-view');
  if(!el) return;
  const co=ownerDriverOwnCompany();
  if(!co){
    el.innerHTML='<h2 class="owner-driver-h2">Настройки</h2><p class="hint">Не найдена «наша фирма» для вашего кабинета.</p>';
    return;
  }
  const fin=typeof financeForCompanyId==='function'?financeForCompanyId(co.id):normalizeFinance(state.finance);
  el.classList.add('owner-driver-narrow');
  el.innerHTML=`
    <h2 class="owner-driver-h2">Настройки расчёта</h2>
    <p class="hint">Только фирма <b>${esc(co.name)}</b>. Тарифы других кабинетов здесь не меняются.</p>
    <form id="owner-driver-settings-form" class="owner-driver-form">
      <label class="fld"><span>₽/км сверх пакета</span><input id="od-fin-km" inputmode="decimal" value="${esc(String(fin.defaultRatePerKmCash??''))}" /></label>
      <label class="fld"><span>₽/час работы</span><input id="od-fin-hour" inputmode="decimal" value="${esc(String(fin.defaultRatePerHourWork??''))}" /></label>
      <label class="fld"><span>Мин. часы работы</span><input id="od-fin-hours" inputmode="decimal" value="${esc(String(fin.minWorkHours??''))}" /></label>
      <label class="fld"><span>Часы подачи</span><input id="od-fin-podacha" inputmode="decimal" value="${esc(String(fin.podachaHours??''))}" /></label>
      <label class="fld"><span>Пакет, км</span><input id="od-fin-citykm" inputmode="decimal" value="${esc(String(fin.cityKmThreshold??''))}" /></label>
      <label class="fld"><span>Наценка, %</span><input id="od-fin-markup" inputmode="decimal" value="${esc(String(fin.markupPercent??''))}" /></label>
      <div id="od-fin-error" class="error" aria-live="polite"></div>
      <button type="submit" class="primary">Сохранить</button>
    </form>
    <p class="hint">Тарифы по типам кузова — в кабинете логиста (/a), раздел «Тариф».</p>`;
  $('owner-driver-settings-form').onsubmit=e=>{
    e.preventDefault();
    ownerDriverSaveSettings();
  };
}

function ownerDriverSaveSettings(){
  const err=$('od-fin-error');
  const setErr=m=>{ if(err) err.textContent=m||''; };
  const co=ownerDriverOwnCompany();
  if(!co){ setErr('Нет своей фирмы'); return; }
  const sid=ownerDriverSpaceId();
  if(co.spaceId!==sid){ setErr('Фирма не из вашего кабинета'); return; }
  const prev=typeof financeForCompanyId==='function'?financeForCompanyId(co.id):normalizeFinance(state.finance);
  const next=normalizeFinance(Object.assign({}, prev, {
    defaultRatePerKmCash:ownerDriverParseNum($('od-fin-km')&&$('od-fin-km').value)||prev.defaultRatePerKmCash,
    defaultRatePerHourWork:ownerDriverParseNum($('od-fin-hour')&&$('od-fin-hour').value),
    minWorkHours:ownerDriverParseNum($('od-fin-hours')&&$('od-fin-hours').value)||prev.minWorkHours,
    podachaHours:ownerDriverParseNum($('od-fin-podacha')&&$('od-fin-podacha').value)||prev.podachaHours,
    cityKmThreshold:ownerDriverParseNum($('od-fin-citykm')&&$('od-fin-citykm').value)||prev.cityKmThreshold,
    markupPercent:ownerDriverParseNum($('od-fin-markup')&&$('od-fin-markup').value)||prev.markupPercent
  }));
  const idx=(state.companies||[]).findIndex(c=>c.id===co.id);
  if(idx<0){ setErr('Компания не найдена'); return; }
  state.companies[idx].finance=next;
  state.finance=Object.assign({}, next);
  if(typeof recalculateOrderTariffsForCompany==='function') recalculateOrderTariffsForCompany(co.id);
  if(typeof bumpDataEpoch==='function') bumpDataEpoch('owner-driver-finance');
  ownerDriverPersistDirectoryLocalOnly();
  if(err){
    err.textContent=OWNER_DRIVER_DIR_LOCAL_MSG;
    err.classList.remove('error');
    err.classList.add('owner-driver-save-notice');
  }
  renderOwnerDriverSettings();
}

