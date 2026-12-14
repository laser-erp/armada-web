/* Вторая половина core/app/app-compress-doc-photo-file.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ app-compress-doc-photo-file.js. */
function docPhotoThumbHtml(src, label){
  if(!docPhotoOrNull(src)) return '';
  const cap=label?esc(label):'Документ';
  return `<button type="button" class="doc-photo-thumb" data-doc-photo-view="1" title="${cap}" aria-label="${cap}"><img src="${esc(src)}" alt="${cap}" loading="lazy" /></button>`;
}
function filePickInputHtml(attrs){
  const a=attrs||'';
  const accept=a.includes('accept=')?'':` accept="image/png,image/jpeg,image/webp"`;
  return `<label class="file-pick-btn"><span class="file-pick-btn__label">Выбрать файл</span><input type="file" class="file-pick-btn__input"${accept} ${a} /></label>`;
}
function docPhotoUploadRow(label, existing, inputAttrs, clearAttrs){
  return `<label class="doc-photo-row"><span>${esc(label)}</span>
    <div class="doc-photo-row__box">
      ${docPhotoThumbHtml(existing, label)}
      ${filePickInputHtml(inputAttrs||'')}
      ${existing?`<button type="button" class="secondary doc-photo-clear" ${clearAttrs||''} title="Удалить">×</button>`:''}
    </div>
  </label>`;
}
function bindDocPhotoInput(input, onLoad, maxKb){
  if(!input||typeof onLoad!=='function') return;
  const limit=maxKb||DOC_PHOTO_MAX_KB;
  input.onchange=async ()=>{
    const file=input.files&&input.files[0];
    if(!file) return;
    const prevDisabled=input.disabled;
    input.disabled=true;
    try{
      let data=null;
      if(file.size<=limit*1024){
        data=await new Promise(res=>{
          const r=new FileReader();
          r.onload=()=>res(String(r.result||''));
          r.onerror=()=>res(null);
          r.readAsDataURL(file);
        });
      }else{
        data=await compressDocPhotoFile(file, limit);
      }
      if(data) onLoad(data);
      else input.value='';
    }finally{
      input.disabled=prevDisabled;
    }
  };
}
/* driverDocPhotoGalleryHtml → cabinets/driver-employee/blocks/driver-order-helpers.js (фаза 7.3) */
function shouldCheckDriverDocs(driverName){
  const drv=String(driverName||'').trim();
  if(!drv||drv==='—'||drv==='Биржа'||drv==='Диспетчер') return false;
  if(typeof waitingLogistDriver==='function'&&waitingLogistDriver(drv)) return false;
  return true;
}
function driverDocsMissingItems(rec){
  if(!rec) return ['нет карточки водителя в справочнике'];
  const miss=[];
  if(!String(rec.passportSeries||'').trim()||!String(rec.passportNumber||'').trim()) miss.push('паспорт: серия и номер');
  if(!String(rec.passportIssuedBy||'').trim()) miss.push('паспорт: кем выдан');
  if(!String(rec.passportIssuedAt||'').trim()) miss.push('паспорт: дата выдачи');
  if(!String(rec.licenseNo||'').trim()) miss.push('номер водительского удостоверения');
  if(!String(rec.licenseIssuedAt||'').trim()) miss.push('ВУ: дата выдачи');
  if(!formatPhone(rec.phone||'')) miss.push('телефон');
  if(!docPhotoOrNull(rec.passportPhoto)) miss.push('снимок паспорта (разворот)');
  if(!docPhotoOrNull(rec.passportRegPhoto)) miss.push('снимок прописки');
  if(!docPhotoOrNull(rec.licensePhotoFront)) miss.push('снимок ВУ (лицевая)');
  if(!docPhotoOrNull(rec.licensePhotoBack)) miss.push('снимок ВУ (оборот)');
  return miss;
}
function driverDocsComplete(rec){
  return driverDocsMissingItems(rec).length===0;
}
function driverDocsWarnBoxHtml(rec, driverName){
  const miss=driverDocsMissingItems(rec);
  if(!miss.length) return '';
  const who=String(driverName||(rec&&rec.name)||'водитель').trim();
  return `<div class="drv-docs-warn claim-box">
    <p class="drv-docs-warn__title">Документы водителя неполные</p>
    <p class="hint" style="margin:0 0 6px">${esc(who)} — заполните в <strong>Сотрудники → водитель → Паспорт и ВУ</strong>:</p>
    <ul class="drv-docs-warn__list">${miss.map(m=>`<li>${esc(m)}</li>`).join('')}</ul>
    <p class="hint" style="margin:8px 0 0">Без этого в заявку, документы и заказчику уйдут неполные данные.</p>
  </div>`;
}
async function confirmIfDriverDocsIncomplete(rec, driverName){
  if(driverDocsComplete(rec)) return true;
  const who=String(driverName||(rec&&rec.name)||'водитель').trim();
  const miss=driverDocsMissingItems(rec);
  const lines=miss.map(m=>'• '+m).join('\n');
  const msg=`У «${who}» не заполнены документы:\n${lines}\n\nЗаполните: Настройки кабинета → Сотрудники → водитель.\n\nВсё равно назначить?`;
  // 14.12 БАГИ №235: наше окно вместо нативного confirm (мобильный en-US OK/Cancel)
  if(typeof armadaConfirm==='function'){
    try{
      return await armadaConfirm({ title:'Документы водителя', message:msg, okLabel:'Назначить', cancelLabel:'Отмена' });
    }catch(_){}
  }
  return confirm(msg);
}
/* refreshDriverDocsWarnBox → cabinets/tk/roles/logist/blocks/inbox-kanban/logist-order-form-helpers.js (фаза 7.3) */
function canEditDriverRecord(d){
  if(!d||!currentAdmin) return false;
  if(typeof adminSuperUiActive==='function'&&adminSuperUiActive()) return true;
  const myCo=typeof currentOwnCompany==='function'?currentOwnCompany():null;
  return d.ownerAdminId===currentAdmin.id || (myCo&&d.companyId===myCo.id);
}
