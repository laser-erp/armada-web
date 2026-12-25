/* Карточка ТС: секция «Владение» — тип владения машиной/прицепом, договор-основание (аренда/лизинг/безвозмездное),
   собственник по ПТС и его ИНН. Печатается в разделе 7 транспортной накладной и в путевом листе. */
function vccOwnTypeLabel(t){
  const T={'1':'собственность','2':'совместная собственность супругов','3':'аренда','4':'лизинг','5':'безвозмездное пользование'};
  return T[String(t||'')]||'';
}
function vccOwnSummary(v){
  const o=(v&&v.ownership)||{}; const lbl=vccOwnTypeLabel(o.type);
  if(!lbl) return 'не указано';
  const need=(typeof vehicleOwnershipNeedsDoc==='function')&&vehicleOwnershipNeedsDoc(o.type);
  const num=o.doc&&o.doc.number?String(o.doc.number).trim():'';
  if(need&&num) return lbl+' · договор № '+num;
  if(need) return lbl+' · договор не указан';
  return lbl;
}
function vccOwnSectionHtml(v){
  if(typeof vehicleOwnershipBodyHtml!=='function'||typeof vccSecOpen!=='function') return '';
  return `${vccSecOpen('own','Владение (для ТН и путевого листа)',false,vccOwnSummary(v))}
      <p class="form-section-hint">Печатается в разделе 7 транспортной накладной. Для аренды, лизинга и безвозмездного пользования нужен договор-основание.</p>
      <div class="fin-grid">${vehicleOwnershipBodyHtml(v)}</div>
    ${vccSecClose()}`;
}
