/* АРМАДА owner-driver-cabinet — блок 02 (часть 1): меню, день, шапка, таблицы рейсов/контрагентов/ТО. Фаза 7.4: деление owner-driver-cabinet-part02.js, перенос без изменений. */
function ownerDriverSyncMoreMenuModules(){
  const veh=$('od-nav-more-vehicle');
  const cp=$('od-nav-more-counterparties');
  if(veh) veh.hidden=!ownerDriverVehicleNavEnabled();
  if(cp) cp.hidden=!ownerDriverCounterpartyModuleEnabled();
}

const OWNER_DRIVER_DESKTOP_MQ='(min-width: 1024px)';

function ownerDriverIsDesktop(){
  try{ return window.matchMedia(OWNER_DRIVER_DESKTOP_MQ).matches; }catch(_){ return false; }
}

function ownerDriverFormatDay(iso){
  if(!iso) return '—';
  const s=String(iso).slice(0,10);
  const p=s.split('-');
  return p.length===3?`${p[2]}.${p[1]}.${p[0]}`:s;
}

function ownerDriverSyncSidebarHead(){
  const head=$('owner-driver-sidebar-head');
  if(!head) return;
  const co=ownerDriverOwnCompany();
  const fleet=ownerDriverFleetVehicles();
  const vid=ownerDriverResolveVehicleId();
  const veh=fleet.find(v=>v.id===vid)||null;
  const name=typeof DRIVER!=='undefined'&&DRIVER?esc(DRIVER):'—';
  const firm=co?esc(co.name||'—'):'—';
  const brandFirm=firm&&firm!=='—'?firm:'АРМАДА';
  /* Тема «Брендбук 2.0»: официальный белый горизонтальный логотип на тёмном сайдбаре,
     цветной знак — в мобильной шапке. Остальные темы — прежний знак АРМАДЫ. */
  const bbTheme=document.documentElement.getAttribute('data-armada-preset')==='brandbook';
  const sideLogoSrc=bbTheme?'/brand/armada-logo-horizontal-white.svg':'/brand/armada-mark.svg';
  const mobLogoSrc=bbTheme?'/brand/armada-symbol-color.svg':'/brand/armada-mark.svg';
  const vehLine=veh
    ?`${esc(veh.plate||'—')}${veh.makeModel?' · '+esc(veh.makeModel):''}`
    :'—';
  head.innerHTML=`
    <div class="owner-driver-sidebar-brand">
      <span class="owner-driver-sidebar-logo" aria-hidden="true"><img src="${sideLogoSrc}" alt="" width="26" height="26" /></span>
      <div class="owner-driver-sidebar-brandtext">
        <div class="owner-driver-sidebar-firm">${brandFirm}</div>
        <p class="owner-driver-sidebar-role hint">Частный перевозчик</p>
      </div>
    </div>
    <div class="owner-driver-sidebar-user">
      <div class="owner-driver-sidebar-name">${name}</div>
      <div class="owner-driver-sidebar-veh">${vehLine}</div>
    </div>`;
  /* Мобильная тёмно-зелёная шапка /o: фирма + «Частный перевозчик · авто» */
  const mFirm=$('od-m-firm');
  if(mFirm) mFirm.textContent=brandFirm;
  const mSub=$('od-m-sub');
  if(mSub) mSub.textContent='Частный перевозчик'+(veh&&veh.plate?' · '+veh.plate:'');
  const mLogo=document.querySelector('.od-mhead-logo img');
  if(mLogo) mLogo.src=mobLogoSrc;
}

function ownerDriverSetHandoffClass(on){
  const driver=$('driver');
  if(driver) driver.classList.toggle('owner-driver-handoff', !!on);
}

function ownerDriverTripsTableHtml(rows){
  const body=rows.map(o=>{
    const route=typeof routeText==='function'?routeText(o):`${o.loading||''} → ${o.unloading||''}`;
    const st=typeof statusText==='function'?statusText(o):'—';
    const day=ownerDriverFormatDay(ownerDriverOrderDayIso(o)||o.createdAt);
    const cust=esc(o.customer||'—');
    const open=typeof looksClosedOrder==='function'?!looksClosedOrder(o):false;
    const acts=open?`<button type="button" class="primary od-trip-continue" data-id="${esc(o.id)}">Продолжить</button>`:'';
    return `<tr class="owner-driver-trip-row" data-order-id="${esc(o.id)}">
      <td><b>№${esc(o.sequentialNumber)}</b></td>
      <td>${esc(day)}</td>
      <td>${esc(route)}</td>
      <td>${cust}</td>
      <td>${esc(ownerDriverOrderPriceLabel(o))}</td>
      <td><span class="st">${esc(st)}</span></td>
      <td class="owner-driver-td-docs">${ownerDriverTripDocsHtml(o)}${acts}</td>
    </tr>`;
  }).join('');
  return `<table class="owner-driver-data-table"><thead><tr>
    <th>№</th><th>Дата</th><th>Маршрут</th><th>Заказчик</th><th>Сумма</th><th>Статус</th><th>Документы</th>
  </tr></thead><tbody>${body}</tbody></table>`;
}

function ownerDriverCounterpartiesTableHtml(list){
  if(!list.length) return '<p class="hint">Пока нет контрагентов.</p>';
  const body=list.map(c=>`<tr class="owner-driver-cp-row" data-cp-id="${esc(c.id)}" tabindex="0" role="button">
    <td><b>${esc(c.name)}</b></td>
    <td>${c.inn?esc(c.inn):'—'}</td>
  </tr>`).join('');
  return `<table class="owner-driver-data-table owner-driver-cp-table"><thead><tr>
    <th>Название</th><th>ИНН</th>
  </tr></thead><tbody>${body}</tbody></table>`;
}

function ownerDriverMaintenanceTableHtml(v){
  const logs=[...(v.maintenanceLogs||[])].sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt)));
  if(!logs.length) return '<p class="hint">Записей ТО/ремонта пока нет.</p>';
  const fmtN=typeof fmt==='function'?fmt:x=>String(x);
  const kl=typeof kindLabel==='function'?kindLabel:k=>k;
  const body=logs.map(l=>`<tr data-log="${esc(l.id)}">
    <td>${esc(l.date)}</td>
    <td>${esc(kl(l.kind))}</td>
    <td>${esc(l.title)}</td>
    <td>${l.odometer!=null?fmtN(l.odometer):'—'}</td>
    <td>${fmtN(l.total)} ₽</td>
    <td><button type="button" class="icon-btn danger od-del-log" data-log-id="${esc(l.id)}" title="Удалить">×</button></td>
  </tr>`).join('');
  return `<table class="owner-driver-data-table owner-driver-maint-table"><thead><tr>
    <th>Дата</th><th>Тип</th><th>Работы</th><th>Одометр</th><th>Сумма</th><th></th>
  </tr></thead><tbody>${body}</tbody></table>`;
}

