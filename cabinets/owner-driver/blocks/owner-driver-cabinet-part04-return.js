/* АРМАДА owner-driver-cabinet — возврат из рабочего процесса водителя, форма создания заказа, контрагенты. Фаза 7.4: деление owner-driver-cabinet-part04.js, перенос без изменений. */
function ownerDriverEnsureReturnBar(){
  const driver=$('driver');
  if(!driver||$('od-return-cabinet')) return;
  const bar=document.createElement('div');
  bar.id='od-return-cabinet';
  bar.className='owner-driver-return-bar';
  bar.hidden=true;
  bar.innerHTML='<button type="button" class="secondary" id="od-return-cabinet-btn">← Кабинет частного перевозчика</button>';
  driver.insertBefore(bar, driver.firstChild);
  $('od-return-cabinet-btn').onclick=()=>ownerDriverReturnToCabinet();
}

function ownerDriverSyncReturnBar(){
  const bar=$('od-return-cabinet');
  if(!bar) return;
  const show=ownerDriverHandoffToClassicUi&&isOwnerDriverCabinetActive()&&document.querySelector('#driver.show');
  bar.hidden=!show;
}

function ownerDriverEnterDriverWorkflow(orderId){
  if(!orderId) return;
  ownerDriverHandoffToClassicUi=true;
  ownerDriverSetHandoffClass(true);
  ownerDriverDeactivateUi();
  ownerDriverSyncReturnBar();
  if(typeof showOrders==='function') showOrders();
  else if(typeof showDriverHome==='function') showDriverHome();
  const card=document.querySelector(`#orders-list [data-order-id="${orderId}"]`)||document.querySelector(`#orders-list .drv-order-card`);
  if(card&&card.scrollIntoView) card.scrollIntoView({block:'nearest'});
}

function ownerDriverReturnToCabinet(){
  ownerDriverHandoffToClassicUi=false;
  ownerDriverSetHandoffClass(false);
  ownerDriverSyncReturnBar();
  if(typeof hideDriverPanels==='function') hideDriverPanels();
  ownerDriverActivateUi();
}

function ownerDriverSetFormError(msg){
  const e=$('od-form-error');
  if(e) e.textContent=msg||'';
}

function renderOwnerDriverCreateForm(){
  const el=$('owner-driver-view');
  if(!el) return;
  const choices=ownerDriverCounterparties();
  const opts=choices.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  el.classList.add('owner-driver-narrow');
  el.innerHTML=`
    <h2 class="owner-driver-h2">Создать заказ</h2>
    <p class="hint">Как у водителя: нужна открытая смена и завершённое ЕТО.</p>
    <form id="owner-driver-create-form" class="owner-driver-form">
      <label class="fld"><span>Заказчик из справочника</span>
        <select id="od-customer-select"><option value="">— новый —</option>${opts}</select></label>
      <label class="fld"><span>Или новый заказчик</span>
        <input id="od-customer-new" type="text" placeholder="Название" autocomplete="organization"/></label>
      <label class="fld"><span>Цена, ₽</span>
        <input id="od-price" type="text" inputmode="decimal" placeholder="15000"/></label>
      <label class="fld"><span>Адрес загрузки</span>
        <input id="od-loading" type="text" placeholder="Город, улица, дом"/></label>
      <label class="fld"><span>Адрес выгрузки</span>
        <input id="od-unloading" type="text" placeholder="Город, улица, дом"/></label>
      <div id="od-form-error" class="error" aria-live="polite"></div>
      <button type="submit" class="primary">Создать заказ</button>
    </form>`;
  const form=$('owner-driver-create-form');
  if(form) form.onsubmit=e=>{ e.preventDefault(); ownerDriverSubmitCreateOrder(); };
}

function renderOwnerDriverCounterparties(){
  const el=$('owner-driver-view');
  if(!el) return;
  const list=ownerDriverCounterparties();
  const rows=list.map(c=>`
    <button type="button" class="owner-driver-list-row" data-cp-id="${esc(c.id)}">
      <b>${esc(c.name)}</b>
      ${c.inn?`<span class="meta">ИНН ${esc(c.inn)}</span>`:''}
    </button>`).join('');
  el.classList.remove('owner-driver-narrow');
  el.innerHTML=`
    ${ownerDriverDirectoryNoticeHtml()}
    <h2 class="owner-driver-h2">Контрагенты</h2>
    <p class="hint">Только ваша фирма. Чужие кабинеты не показываются.</p>
    <button type="button" class="primary" id="od-cp-add">Добавить</button>
    <div class="owner-driver-list owner-driver-only-mobile">${rows||'<p class="hint">Пока нет контрагентов.</p>'}</div>
    <div class="owner-driver-table-wrap owner-driver-only-desktop">${ownerDriverCounterpartiesTableHtml(list)}</div>`;
  $('od-cp-add').onclick=()=>{ ownerDriverEditCounterpartyId=null; ownerDriverShowView('counterparty-edit'); };
  const openCp=(id)=>{ ownerDriverEditCounterpartyId=id; ownerDriverShowView('counterparty-edit'); };
  el.querySelectorAll('[data-cp-id]').forEach(b=>{
    b.onclick=()=>openCp(b.dataset.cpId);
  });
  el.querySelectorAll('.owner-driver-cp-row').forEach(row=>{
    row.onclick=()=>openCp(row.dataset.cpId);
    row.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openCp(row.dataset.cpId); } };
  });
}

