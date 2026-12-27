/* 24.12: «Документы водителя: полные/неполные» для полосы карточки заказа (/a).
   Раньше статус брали из поля формы #d-driver-name через DOM: у закрытого заказа поле к моменту
   сборки карточки могло быть пустым (закрытие/блокировка перерисовывает форму) → «неполные»,
   хотя документы водителя заполнены. Теперь сначала по заказу (id/ФИО), поле формы — как раньше. */
function orderDriverDocsRec(o){
  try{
    const firmId=o&&(o.executorType==='partner'?(o.carrierCompanyId||o.ownCompanyId):o.ownCompanyId);
    if(typeof adminDetailDriverPickFromField==='function'){
      const pick=adminDetailDriverPickFromField(firmId);
      if(pick&&pick.rec) return pick.rec;
    }
    const list=typeof fleetDriversForCompany==='function'?(fleetDriversForCompany(firmId)||[]):[];
    const did=o&&(o.ownFleetDriverId||o.driverId);
    let rec=(did&&list.find(d=>d&&String(d.id)===String(did)))||null;
    if(!rec&&o&&o.driverName&&typeof findDriverRecord==='function') rec=findDriverRecord(String(o.driverName),firmId)||null;
    return rec;
  }catch(_){ return null; }
}
function orderDriverDocsStatus(o){
  const rec=orderDriverDocsRec(o);
  // 27.12: водитель не назначен — не показываем «неполные» (документов ещё нет вообще)
  const hasDriver=!!(o&&(o.ownFleetDriverId||o.driverId||String(o.driverName||'').trim()));
  if(!rec&&!hasDriver) return '';
  if(!rec) return 'неполные';
  const miss=typeof driverDocsMissingItems==='function'?driverDocsMissingItems(rec):[];
  return miss.length?'неполные':'полные';
}
