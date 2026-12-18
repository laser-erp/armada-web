/* Функции из order-documents.js (orderDriverVehicleDocsTextData, normalizeCustomerDriverDocsText, buildCustomerDriverDocsTextSnapshot, customerDriverDocsConfirmContentSig …) — перенесено без изменений, фаза 7.4. Грузится ДО order-documents.js. */
function orderDriverVehicleDocsTextData(o, snap){
  const s=snap||o||{};
  const firmId=o&&o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o&&o.ownCompanyId;
  const licenseIssued=String(s.driverLicenseIssuedAt||'').trim()
    ||(snap?'':((driverRecordForOrder(o, firmId)||{}).licenseIssuedAt||''));
  const passportIssued=snap&&s.passportIssued!=null?s.passportIssued
    :formatPassportIssuedText(o)||formatPassportIssuedText(driverRecordForOrder(o, firmId));
  return {
    driverName:(snap&&s.driverName!=null?s.driverName:(o.driverName||'')).trim(),
    driverPhone:(snap&&s.driverPhone!=null?s.driverPhone:(typeof orderDriverPhone==='function'?orderDriverPhone(o):'')).trim(),
    passport:(snap&&s.passport!=null?s.passport:orderPassportText(o)).trim(),
    passportIssued:String(passportIssued||'').trim(),
    license:(snap&&s.license!=null?s.license:orderLicenseNo(o)).trim(),
    licenseIssued,
    plate:(snap&&s.plate!=null?s.plate:orderVehiclePlate(o)).trim(),
    sts:(snap&&s.sts!=null?s.sts:orderStsText(o)).trim()
  };
}
function normalizeCustomerDriverDocsText(t){
  const s=v=>String(v==null?'':v).trim();
  const phoneRaw=s(t&&t.driverPhone);
  const phone=typeof formatPhone==='function'&&phoneRaw?formatPhone(phoneRaw):phoneRaw;
  return {
    driverName:s(t&&t.driverName),
    driverPhone:phone,
    passport:s(t&&t.passport),
    passportIssued:s(t&&t.passportIssued),
    license:s(t&&t.license),
    licenseIssued:s(t&&t.licenseIssued),
    plate:s(t&&t.plate),
    sts:s(t&&t.sts)
  };
}
function buildCustomerDriverDocsTextSnapshot(o){
  return normalizeCustomerDriverDocsText(orderDriverVehicleDocsTextData(o));
}
function customerDriverDocsConfirmContentSig(text, photosSig){
  return JSON.stringify({ text: normalizeCustomerDriverDocsText(text||{}), photosSig: String(photosSig||'') });
}
function orderDocsAssignComparableSnap(o){
  if(!o) return '';
  const text=buildCustomerDriverDocsTextSnapshot(o);
  const photosSig=orderDriverVehicleDocPhotos(o).map(p=>p.label).join('|');
  const contentSig=customerDriverDocsConfirmContentSig(text, photosSig);
  const docs=typeof ensureOrderDocs==='function'?ensureOrderDocs(o):o.docs||{};
  const docBits={};
  ['application','transportApp'].forEach(k=>{
    const c=docs[k];
    docBits[k]=c?{status:String(c.status||'')}:{status:''};
  });
  const confirmSig=String(o.customerDriverDocsConfirmContentSig||'');
  return JSON.stringify({contentSig, confirmSig, docBits});
}
function publishCustomerDriverDocsConfirm(o){
  if(!o||typeof orderHasDriverVehicleAssigned!=='function'||!orderHasDriverVehicleAssigned(o)) return false;
  const text=buildCustomerDriverDocsTextSnapshot(o);
  const photos=orderDriverVehicleDocPhotos(o);
  const hasText=Object.values(text).some(v=>String(v||'').trim());
  const hasCore=String(text.driverName||'').trim()&&String(text.plate||'').trim()&&text.plate!=='—';
  if(!hasText&&!photos.length&&!hasCore) return false;
  const photosSig=photos.map(p=>p.label).join('|');
  const sig=customerDriverDocsConfirmContentSig(text, photosSig);
  if(sig===String(o.customerDriverDocsConfirmContentSig||'') && o.customerDriverDocsConfirm&&o.customerDriverDocsConfirm.text){
    return false;
  }
  o.customerDriverDocsConfirm={
    at:o.customerDriverDocsConfirm&&o.customerDriverDocsConfirm.at?o.customerDriverDocsConfirm.at:new Date().toISOString(),
    text
  };
  o.customerDriverDocsConfirmPhotosSig=photosSig;
  o.customerDriverDocsConfirmContentSig=sig;
  o.customerDriverDocsConfirmRev=(+(o.customerDriverDocsConfirmRev||0))+1;
  return true;
}
function orderDriverVehicleDocsTextRowsHtml(t){
  if(!t) return '';
  const rows=[];
  if(t.driverName) rows.push(`<div class="m"><span>Водитель</span><b>${esc(t.driverName)}${t.driverPhone?` · ☎ ${esc(t.driverPhone)}`:''}</b></div>`);
  if(t.passport) rows.push(`<div class="m"><span>Паспорт</span><b>${esc(t.passport)}${t.passportIssued?`<br><small style="font-weight:500;color:var(--muted)">${esc(t.passportIssued)}</small>`:''}</b></div>`);
  if(t.license) rows.push(`<div class="m"><span>ВУ</span><b>${esc(t.license)}${t.licenseIssued?` · ${esc(t.licenseIssued)}`:''}</b></div>`);
  if(t.plate) rows.push(`<div class="m"><span>Гос.номер</span><b>${esc(t.plate)}</b></div>`);
  if(t.sts) rows.push(`<div class="m"><span>СТС</span><b>${esc(t.sts)}</b></div>`);
  return rows.join('');
}
function orderDriverVehicleDocsFilesHtml(o, opts){
  opts=opts||{};
  const photos=orderDriverVehicleDocPhotos(o);
  if(!photos.length) return opts.emptyHint?`<div class="hint">${esc(opts.emptyHint)}</div>`:'';
  const items=photos.map(p=>docPhotoThumbHtml(p.src, p.label)).join('');
  return `<div class="doc-photo-gallery order-drv-docs-files">${items}</div>`;
}
function orderDriverVehicleDocsTextHtml(o, opts){
  opts=opts||{};
  if(!o) return '';
  if(!opts.snapshot && typeof orderHasDriverVehicleAssigned==='function'&&!orderHasDriverVehicleAssigned(o)) return '';
  const t=orderDriverVehicleDocsTextData(o, opts.snapshot);
  const rows=orderDriverVehicleDocsTextRowsHtml(t);
  if(!rows) return opts.emptyHint?`<div class="hint">${esc(opts.emptyHint)}</div>`:'';
  return `<div class="metric-strip order-drv-docs-text" style="grid-template-columns:1fr">${rows}</div>`;
}
function orderDriverVehicleDocsSectionHtml(o){
  if(!o||typeof orderHasDriverVehicleAssigned!=='function'||!orderHasDriverVehicleAssigned(o)) return '';
  const firmId=o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId;
  const drvRec=typeof findDriverRecord==='function'?driverRecordForOrder(o, firmId):null;
  const docsWarn=typeof driverDocsWarnBoxHtml==='function'?driverDocsWarnBoxHtml(drvRec, o.driverName):'';
  const textHtml=orderDriverVehicleDocsTextHtml(o, {emptyHint:'Заполните паспорт и ВУ в «Настройки кабинета → Сотрудники», госномер и СТС — в карточке авто.'});
  const filesHtml=orderDriverVehicleDocsFilesHtml(o, {emptyHint:'Снимки документов не загружены — добавьте в справочнике или ниже.'});
  const uploadHtml=drvRec&&typeof docPhotoUploadRow==='function'?`
    <div class="order-drv-docs-upload" id="order-drv-docs-upload">
      <p class="form-section-hint">Фото паспорта и прописку можно добавить прямо здесь.</p>
      ${docPhotoUploadRow('Фото (разворот паспорта)', drvRec.passportPhoto, 'data-order-drv-photo="passportPhoto"', 'data-order-drv-clear="passportPhoto"')}
      ${docPhotoUploadRow('Прописка', drvRec.passportRegPhoto, 'data-order-drv-photo="passportRegPhoto"', 'data-order-drv-clear="passportRegPhoto"')}
    </div>`:'';
  const sentAt=o.customerDriverDocsConfirm&&o.customerDriverDocsConfirm.at;
  return `${docsWarn}<section class="form-section order-drv-docs-text-block" id="order-drv-docs-text">
    <h2 class="form-section-title">Водитель и ТС · данные заявки</h2>
    <p class="form-section-hint">Текстовые реквизиты для документов и заказчика.${sentAt?` Отправлено заказчику ${esc(typeof dateTime==='function'?dateTime(sentAt):sentAt)}.`:' При назначении уходит заказчику вместе со снимками.'}</p>
    ${textHtml}
  </section>
  <section class="form-section order-drv-docs-files-block" id="order-drv-docs-files">
    <h2 class="form-section-title">Водитель и ТС · снимки</h2>
    <p class="form-section-hint">Файлы хранятся отдельно от текста и подтверждают реквизиты для заказчика.</p>
    ${filesHtml}
    ${uploadHtml}
    <button type="button" class="secondary" id="d-sync-drv-docs" style="width:auto;margin-top:8px">Обновить из справочника</button>
  </section>`;
}
function customerDriverDocsConfirmHtml(o){
  if(!o||typeof orderHasDriverVehicleAssigned!=='function'||!orderHasDriverVehicleAssigned(o)) return '';
  if(!o.customerDriverDocsConfirm||!o.customerDriverDocsConfirm.text) return '';
  const t=o.customerDriverDocsConfirm.text;
  const textHtml=orderDriverVehicleDocsTextRowsHtml(t);
  const filesHtml=orderDriverVehicleDocsFilesHtml(o);
  if(!textHtml&&!filesHtml) return '';
  const when=o.customerDriverDocsConfirm.at;
  return `<div class="cust-drv-confirm">
    <h4 class="cust-drv-confirm__title">Водитель и ТС назначены</h4>
    <p class="hint cust-drv-confirm__hint">Снимки документов подтверждают текст из заявки на перевозку${when?` · ${esc(typeof dateTime==='function'?dateTime(when):when)}`:''}.</p>
    ${textHtml?`<div class="cust-drv-confirm__text"><div class="metric-strip" style="grid-template-columns:1fr">${textHtml}</div></div>`:''}
    ${filesHtml?`<div class="cust-drv-confirm__files"><div class="cust-drv-confirm__files-label">Снимки документов</div>${filesHtml}</div>`:''}
  </div>`;
}
function orderHasDriverVehicleAssigned(o){
  if(!o) return false;
  const drv=String(o.driverName||'').trim();
  const plate=String(o.vehiclePlate||'').trim();
  if(!drv||!plate||drv==='Биржа'||drv==='Диспетчер'||drv==='—'||plate==='—') return false;
  if(typeof waitingLogistDriver==='function'&&waitingLogistDriver(drv)) return false;
  return true;
}
function ensureOwnFleetTransportApp(o){
  if(!o||o.executorType==='partner') return;
  if(!orderHasDriverVehicleAssigned(o)) return;
  const customerCo=findCompanyById(o.customerId)||findCompanyByName(o.customer);
  if(!o.transportApp){
    o.transportApp={
      id:uuid(),
      signedAt:null,
      customerCompanyId:o.customerId||(customerCo&&customerCo.id)||null,
      customerCompanyName:o.customer||(customerCo&&customerCo.name)||'',
      carrierCompanyId:o.ownCompanyId||null,
      carrierCompanyName:o.ownCompanyName||'',
      driverPassportSeries:'',
      driverPassportNumber:'',
      driverLicenseNo:'',
      vehicleStsSeries:'',
      vehicleStsNumber:''
    };
  }
  const app=o.transportApp;
  app.customerCompanyId=o.customerId||(customerCo&&customerCo.id)||app.customerCompanyId||null;
  app.customerCompanyName=o.customer||(customerCo&&customerCo.name)||app.customerCompanyName||'';
  app.carrierCompanyId=o.ownCompanyId||app.carrierCompanyId||null;
  app.carrierCompanyName=o.ownCompanyName||app.carrierCompanyName||'';
  app.driverName=o.driverName;
  app.vehiclePlate=o.vehiclePlate;
  app.driverPhone=orderDriverPhone(o)||'';
  app.route=routeText(o);
  app.orderSequentialNumber=o.sequentialNumber;
}
function healTransportAppDriver(o){
  if(!o||!orderHasDriverVehicleAssigned(o)) return false;
  let changed=false;
  if(o.executorType!=='partner'){
    const before=JSON.stringify(o.transportApp||null);
    ensureOwnFleetTransportApp(o);
    if(JSON.stringify(o.transportApp||null)!==before) changed=true;
  }else if(o.transportApp){
    const drv=String(o.driverName||'').trim();
    const plate=String(o.vehiclePlate||'').trim();
    // 14.12 БАГИ №239: при переназначении водителя у перевозчика-партнёра документы оставались со старым
    const phone=typeof orderDriverPhone==='function'?String(orderDriverPhone(o)||'').trim():'';
    if(o.transportApp.driverName!==drv){ o.transportApp.driverName=drv; changed=true; }
    if(o.transportApp.vehiclePlate!==plate){ o.transportApp.vehiclePlate=plate; changed=true; }
    if(phone&&o.transportApp.driverPhone!==phone){ o.transportApp.driverPhone=phone; changed=true; }
  }
  if(syncOrderDriverVehicleDocs(o)) changed=true;
  return changed;
}
