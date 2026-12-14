/* Карточка водителя openDriverCard — перенесена из admin.js без изменений, фаза 7.4. */
function openDriverCard(driverKey){
  if(!currentAdmin){ fillAdminLoginSelect(); show('admin-pin'); return; }
  const i=resolveDriverCardIndex(driverKey);
  if(i<0){ alert('Водитель не найден'); catalogTab='drivers'; openCatalogs(); return; }
  const d=state.drivers[i];
  if(!d){ alert('Водитель не найден'); catalogTab='drivers'; openCatalogs(); return; }
  if(typeof canEditDriverRecord==='function'&&!canEditDriverRecord(d)){ alert('Нет доступа к этому водителю'); return; }
  if(!d.id) d.id=uuid();
  state._driverCardIndex=i;
  state._driverCardId=d.id;
  const firm=typeof driverCompanyLabel==='function'?driverCompanyLabel(d):(d.companyName||(findCompanyById(d.companyId)||{}).name||'');
  const veh=typeof vehicleForDriver==='function'?vehicleForDriver(d):null;
  const miss=typeof driverDocsMissingItems==='function'?driverDocsMissingItems(d):[];
  const titleEl=$('drv-card-title');
  if(titleEl) titleEl.textContent=d.name||'Водитель';
  const box=$('driver-card-form');
  if(!box) return;
  const metaBits=[
    firm?`Компания: ${firm}`:null,
    d.id?`ID: ${d.id}`:null,
    veh&&veh.plate?`Госномер: ${veh.plate}`:null,
    formatPhone(d.phone||'')||null
  ].filter(Boolean);
  box.innerHTML=`
    <p class="cat-panel-hint">${esc(metaBits.join(' · ')||'Карточка водителя')}</p>
    ${miss.length?`<div class="drv-card-warn"><strong>Заполните для заявок:</strong><ul>${miss.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}
    <section class="form-section">
      <h2 class="form-section-title">Основное</h2>
      <div class="fin-grid">
        <label>Телефон<input id="dc-phone" type="tel" inputmode="tel" value="${esc(formatPhone(d.phone||''))}" placeholder="+79990000000" /></label>
        <label>PIN<input id="dc-pin" inputmode="numeric" maxlength="8" value="${esc(d.pin||resolveDriverPin(d)||'')}" placeholder="PIN входа" /></label>
        ${typeof driverPayModuleOn==='function'&&driverPayModuleOn()?'':`<label>ЗП, %<input id="dc-pct" inputmode="decimal" value="${esc(d.salaryPercent??30)}" /></label>`}
        <label class="check svc-full" style="align-self:end;padding:8px 0"><input type="checkbox" id="dc-ex" ${d.exchangeEnabled?'checked':''}/> Биржа</label>
      </div>
    </section>
    ${typeof driverCardPayrollHtml==='function'?driverCardPayrollHtml(d):''}
    <section class="form-section">
      <h2 class="form-section-title">Водительское удостоверение</h2>
      <p class="form-section-hint">Номер, дата выдачи и обе стороны документа — в одном блоке.</p>
      <div class="fin-grid">
        <label class="svc-full">Номер ВУ<input id="dc-lic-num" inputmode="numeric" value="${esc(d.licenseNo||'')}" placeholder="Серия и номер" /></label>
        <label>Дата выдачи<input id="dc-lic-at" placeholder="ДД.ММ.ГГГГ" value="${esc(d.licenseIssuedAt||'')}" /></label>
        ${typeof docExpiryDriverFieldsHtml==='function'?docExpiryDriverFieldsHtml(d):''}
        ${driverCardPhotoField('Скан · лицевая сторона', d.licensePhotoFront, 'dc-lic-front', 'dc-lic-front-clear')}
        ${driverCardPhotoField('Скан · оборотная сторона', d.licensePhotoBack, 'dc-lic-back', 'dc-lic-back-clear')}
      </div>
    </section>
    <section class="form-section">
      <h2 class="form-section-title">Паспорт</h2>
      <p class="form-section-hint">Реквизиты и снимки разворота с фото и страницы с пропиской.</p>
      <div class="fin-grid">
        <label>Серия<input id="dc-pass-ser" inputmode="numeric" maxlength="4" value="${esc(d.passportSeries||'')}" placeholder="1234" /></label>
        <label>Номер<input id="dc-pass-num" inputmode="numeric" maxlength="6" value="${esc(d.passportNumber||'')}" placeholder="567890" /></label>
        <label class="svc-full">Кем выдан<input id="dc-pass-by" value="${esc(d.passportIssuedBy||'')}" placeholder="УФМС / МВД…" /></label>
        <label>Дата выдачи<input id="dc-pass-at" value="${esc(d.passportIssuedAt||'')}" placeholder="ДД.ММ.ГГГГ" /></label>
        <label>Дата рождения<input id="dc-birth" value="${esc(d.birthDate||'')}" placeholder="ДД.ММ.ГГГГ" title="Для проверки дублей по ФИО" /></label>
        ${driverCardPhotoField('Скан · разворот с фото', d.passportPhoto, 'dc-pass-photo', 'dc-pass-photo-clear')}
        ${driverCardPhotoField('Скан · страница с пропиской', d.passportRegPhoto, 'dc-pass-reg', 'dc-pass-reg-clear')}
      </div>
    </section>
    <p class="hint">Снимки с телефона сжимаются до ${DOC_PHOTO_MAX_KB} КБ. Поля — кнопкой «Сохранить» внизу экрана.</p>
  `;
  show('admin-driver-card');
  const okEl=$('drv-card-ok');
  if(okEl) okEl.style.display='none';
  const refresh=()=>openDriverCard(i);
  const bindPhoto=(inputId, clearId, key)=>{
    const inp=$(inputId);
    if(inp) bindDocPhotoInput(inp, data=>{
      d[key]=data;
      bumpDataEpoch('drv-card-photo');
      persist();
      refresh();
    });
    const clr=$(clearId);
    if(clr) clr.onclick=()=>{
      d[key]=null;
      bumpDataEpoch('drv-card-photo-clear');
      persist();
      refresh();
    };
  };
  bindPhoto('dc-lic-front','dc-lic-front-clear','licensePhotoFront');
  bindPhoto('dc-lic-back','dc-lic-back-clear','licensePhotoBack');
  bindPhoto('dc-pass-photo','dc-pass-photo-clear','passportPhoto');
  bindPhoto('dc-pass-reg','dc-pass-reg-clear','passportRegPhoto');
  $('drv-card-back').onclick=()=>{ catalogTab='drivers'; openCatalogs(); };
  const saveBtn=$('dc-save');
  if(saveBtn){
    saveBtn.disabled=false;
    saveBtn.textContent='Сохранить';
    saveBtn.onclick=async ()=>{
      const prevPin=String(d.pin||'').trim();
      if(!readDriverCardFieldsInto(d)) return;
      const dupOk=await guardDriverDuplicateBeforeSave({
        name:d.name, phone:d.phone, licenseNo:d.licenseNo, birthDate:d.birthDate,
      }, { companyId:d.companyId, excludeId:d.id });
      if(!dupOk) return;
      const prevPlainPins={};
      if(d.id) prevPlainPins['driver:'+d.id]=prevPin;
      saveBtn.disabled=true;
      saveBtn.textContent='Сохранение…';
      bumpDataEpoch('drv-card-save');
      let saveResult={ ok:navigator.onLine!==false, offline:navigator.onLine===false };
      if(typeof persistDriverCardImmediate==='function'){
        saveResult=await persistDriverCardImmediate(prevPlainPins);
      } else {
        persist();
        saveResult={ ok:true };
      }
      if(saveResult.ok&&d.payScheme&&typeof persistAdminFleetEntityImmediate==='function'){ try{ await persistAdminFleetEntityImmediate('driver', d.id); }catch(_){} } // способ оплаты — и в запись водителя на сервере (18.11)
      updateDriverCardWarn(d);
      if(saveResult.ok){
        flashDriverCardOk('Водитель сохранён');
        saveBtn.textContent='Сохранено ✓';
      } else {
        flashDriverCardOk(saveResult.message||'Сервер не принял изменение PIN водителя', true);
        saveBtn.textContent='Сохранить';
      }
      saveBtn.disabled=false;
      setTimeout(()=>{ if(saveBtn) saveBtn.textContent='Сохранить'; }, 2000);
    };
  }
  const inviteBtn=$('dc-invite');
  if(inviteBtn) inviteBtn.onclick=async ()=>{
    const cardKey=state._driverCardId||d.id||i;
    let idx=typeof resolveDriverCardIndex==='function'?resolveDriverCardIndex(cardKey):i;
    const drv=(state.drivers||[])[idx]||d;
    if(!drv){ alert('Водитель не найден'); return; }
    if(!readDriverCardFieldsInto(drv)) return;
    persist();
    const res=await createDriverInvite(cardKey);
    if(!res.ok){ alert(res.message||'Не удалось создать ссылку'); return; }
    const exp=res.invite&&res.invite.expiresAt?new Date(res.invite.expiresAt).toLocaleDateString('ru-RU'):'7 дней';
    const co=findCompanyById(drv.companyId)||currentOwnCompany();
    openShareSheet({
      kind:'driverInvite',
      url:res.url,
      title:'Приглашение водителя',
      carrier:(co&&co.name)||'АРМАДА',
      phone:drv.phone,
      expires:exp
    });
  };
  const deleteBtn=$('dc-delete');
  if(deleteBtn) deleteBtn.onclick=async ()=>{
    if(!adminSuperUiActive() && (!currentAdmin || (d.ownerAdminId!==currentAdmin.id && d.companyId!==(currentOwnCompany()||{}).id))){ alert('Нет доступа'); return; }
    const name=d.name||'';
    const firmName=d.companyName||(findCompanyById(d.companyId)||{}).name||'фирмы';
    const adm=d.ownerAdminId?(state.admins||[]).find(a=>a.id===d.ownerAdminId):null;
    const isAdminMirror=adm&&samePersonName(adm.name, name);
    const warn=isAdminMirror
      ? `\n\nЭто зеркало администратора «${adm.name}» — после удаления не будет входа в «Водитель» под этим ФИО.`
      : '';
    const okDelDrv=await armadaConfirmFleet({
      title:'Удалить водителя?',
      message:`Удалить водителя ${name} из «${firmName}»?${warn}`,
      okLabel:'Удалить',
      cancelLabel:'Отмена'
    });
    if(!okDelDrv) return;
    if(!await armadaDeleteFleetItemOrAlert('drivers', d.id)) return;
    if(typeof markDriverDeleted==='function') markDriverDeleted(d);
    if(isAdminMirror) adm.skipDriverMirror=true;
    const di=state.drivers.indexOf(d);
    if(di>=0) state.drivers.splice(di,1);
    bumpDataEpoch('del-driver');
    persist();
    catalogTab='drivers';
    openCatalogs();
  };
}
