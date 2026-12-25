/* Карточка водителя: помощники (сообщение, предупреждение, поля, фото) — перенесены из admin.js без изменений, фаза 7.4. */
function flashDriverCardOk(msg, isErr){
  const el=$('drv-card-ok');
  if(!el) return;
  el.textContent=msg||'Сохранено';
  el.classList.toggle('toast-err', !!isErr);
  el.style.display='block';
  clearTimeout(flashDriverCardOk._t);
  flashDriverCardOk._t=setTimeout(()=>{ if(el){ el.style.display='none'; el.classList.remove('toast-err'); } }, 3200);
}
function updateDriverCardWarn(d){
  const box=$('driver-card-form');
  if(!box||!d) return;
  const miss=typeof driverDocsMissingItems==='function'?driverDocsMissingItems(d):[];
  const slot=$('drv-card-warn-slot');
  if(slot){
    slot.innerHTML=miss.length
      ?`<div class="drv-card-warn"><strong>Заполните для заявок:</strong><ul>${miss.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`
      :`<div class="drv-ready"><span aria-hidden="true">✓</span> Всё заполнено — водителя можно ставить в заявки.</div>`;
    return;
  }
  let warn=box.querySelector('.drv-card-warn');
  if(!miss.length){
    if(warn) warn.remove();
    return;
  }
  const html=`<strong>Заполните для заявок:</strong><ul>${miss.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
  if(warn) warn.innerHTML=html;
  else{
    warn=document.createElement('div');
    warn.className='drv-card-warn';
    warn.innerHTML=html;
    const hint=box.querySelector('.cat-panel-hint');
    if(hint&&hint.nextSibling) box.insertBefore(warn, hint.nextSibling);
    else box.insertBefore(warn, box.firstChild);
  }
}
function readDriverCardFieldsInto(d){
  if(!d) return false;
  d.phone=formatPhone((($('dc-phone')||{}).value||'').trim());
  const pin=(($('dc-pin')||{}).value||'').trim();
  if(pin && pin.length<4){ alert('PIN — от 4 цифр'); return false; }
  if(pin) d.pin=pin;
  else if(!d.pin) d.pin=resolveDriverPin(d);
  const pctEl=$('dc-pct'); // при модуле «ЗП и выплаты» поля нет — % в блоке «Оплата водителя»
  const pct=pctEl?+String(pctEl.value||'').replace(',','.'):NaN;
  if(pctEl && String(pctEl.value||'').trim()!=='' && !Number.isNaN(pct) && pct>=0){
    d.salaryPercent=pct;
    (state.orders||[]).filter(o=>o&&d.id&&String(o.driverId||o.ownFleetDriverId||'')===String(d.id)).forEach(o=>{ o.driverPercent=pct; });
  }
  if(typeof readDriverCardPayrollInto==='function'&&!readDriverCardPayrollInto(d)) return false; // ЗП: способ оплаты (18.11)
  d.exchangeEnabled=!!(($('dc-ex')||{}).checked);
  d.licenseNo=String((($('dc-lic-num')||{}).value||'').trim());
  d.licenseIssuedAt=String((($('dc-lic-at')||{}).value||'').trim());
  d.inn=String((($('dc-inn')||{}).value||'').trim()).replace(/\D/g,'');
  if(typeof readDriverDocExpiryFromDom==='function'&&typeof applyDocExpiryFieldsToDriver==='function'){
    applyDocExpiryFieldsToDriver(d, readDriverDocExpiryFromDom($('driver-card-form')));
  }
  d.passportSeries=String((($('dc-pass-ser')||{}).value||'').trim());
  d.passportNumber=String((($('dc-pass-num')||{}).value||'').trim());
  d.passportIssuedBy=String((($('dc-pass-by')||{}).value||'').trim());
  d.passportIssuedAt=String((($('dc-pass-at')||{}).value||'').trim());
  d.birthDate=String((($('dc-birth')||{}).value||'').trim());
  if(!d.companyId){
    const co=typeof catalogDriverCompany==='function'?catalogDriverCompany():currentOwnCompany();
    if(co){ d.companyId=co.id; d.companyName=co.name; d.spaceId=currentSpaceId(); }
  }
  return true;
}
function resolveDriverCardIndex(key){
  const drivers=state.drivers||[];
  if(key==null||key==='') return -1;
  if(typeof key==='number' && drivers[key]) return key;
  const s=String(key);
  let i=drivers.findIndex(d=>d.id&&String(d.id)===s);
  if(i>=0) return i;
  const n=parseInt(s,10);
  return Number.isFinite(n)&&drivers[n]?n:-1;
}
function driverCardPhotoField(label, existing, inputId, clearId){
  return `<label class="drv-field drv-photo-field">${esc(label)}
    <div class="doc-photo-row__box drv-card-photo-box">
      ${docPhotoThumbHtml(existing, label)}
      ${typeof filePickInputHtml==='function'?filePickInputHtml(`id="${inputId}"`):`<input type="file" accept="image/png,image/jpeg,image/webp" id="${inputId}" />`}
      ${docPhotoOrNull(existing)?`<button type="button" class="secondary doc-photo-clear" id="${clearId}" title="Удалить">×</button>`:''}
    </div>
  </label>`;
}