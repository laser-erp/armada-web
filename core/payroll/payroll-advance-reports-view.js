/* «Бухгалтерия → Авансовые отчёты»: макет экрана — сводка, подотчётные лица (карточки/таблица),
   чеки за сегодня, детали отчёта и модалка «Выдать аванс» (Евгений 28.12.2026). */
function payrollArMoney(v){ return typeof payrollMoney==='function'?payrollMoney(Number(v)||0):String(Math.round((Number(v)||0)*100)/100); }
function payrollArDate(v){ const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v||'')); return m?`${m[3]}.${m[2]}.${m[1]}`:''; }
function payrollArDayMonth(v){ const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v||'')); return m?`${m[3]}.${m[2]}`:''; }
function payrollArRole(kind,id){
  try{
    if(kind==='driver') return 'водитель';
    if(typeof state!=='undefined'&&state){
      const sid=(typeof payrollAcctSpaceId==='function')?payrollAcctSpaceId():'';
      const sp=(state.spaces||[]).find(x=>x&&x.id===sid);
      const adm=(state.admins||[]).find(a=>a&&String(a.id)===String(id));
      if(adm){
        if(sp&&sp.adminId&&String(sp.adminId)===String(adm.id)) return 'руководитель';
        const sr=String(adm.staffRole||'logist').toLowerCase();
        return sr==='mechanic'?'механик':sr==='medical'?'медик':sr==='accountant'?'бухгалтер':'логист';
      }
    }
  }catch(_){}
  return kind==='driver'?'водитель':'сотрудник';
}
function payrollArStyles(){
  if(document.getElementById('pr-ar-style')) return;
  const st=document.createElement('style'); st.id='pr-ar-style';
  st.textContent=
    '.pr-ar{display:flex;flex-direction:column;gap:10px}'+
    '.pr-ar-summary{border:1px solid var(--border,#E4E2DD);border-radius:14px;padding:14px;background:var(--surface,#fff)}'+
    '.pr-ar-summary small{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#555F70);font-weight:700}'+
    '.pr-ar-summary b{display:block;font-size:26px;margin:6px 0 6px}.pr-ar-summary span{display:block;font-size:12px;line-height:1.5;color:var(--muted,#555F70)}'+
    '.pr-ar-cards3{display:none;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}'+
    '.pr-ar-card3{border:1px solid var(--border,#E4E2DD);border-radius:14px;padding:12px 14px;background:var(--surface,#fff)}'+
    '.pr-ar-card3 small{display:block;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#555F70);font-weight:700}'+
    '.pr-ar-card3 b{display:block;font-size:22px;margin:5px 0 3px}.pr-ar-card3 span{font-size:11px;color:var(--muted,#555F70)}'+
    '.pr-ar-people-cards{display:flex;flex-direction:column;gap:8px}'+
    '.pr-ar-person{border:1px solid var(--border,#E4E2DD);border-radius:14px;padding:12px 14px;background:var(--surface,#fff);cursor:default}'+
    '.pr-ar-person[data-pr-ar-open]{cursor:pointer}'+
    '.pr-ar-person-top{display:flex;gap:8px;align-items:flex-start;justify-content:space-between}'+
    '.pr-ar-person-top b{font-size:16px}.pr-ar-person small{display:block;font-size:12px;color:var(--muted,#555F70);margin-top:2px}'+
    '.pr-ar-pill{white-space:nowrap;border-radius:999px;padding:4px 9px;font-size:11px;font-weight:700}'+
    '.pr-ar-pill-open{background:#fff3df;color:#8a5a00}.pr-ar-pill-closed{background:#e8f7ee;color:#0e7a43}.pr-ar-pill-reimb{background:#eef4ff;color:#1d4ed8}'+
    '.pr-ar-dl{margin:10px 0 4px}.pr-ar-dl div{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--muted,#555F70);padding:3px 0}'+
    '.pr-ar-dl b{color:var(--text,#1D2433);font-size:14px;white-space:nowrap}'+
    '.pr-ar-line{font-size:12px;color:var(--muted,#555F70);margin:10px 0 2px;line-height:1.5}'+
    '.pr-ar-person>button{width:100%;margin-top:10px;min-height:42px}'+
    '.pr-ar-table-wrap{display:none}'+
    '.pr-ar-title{font-size:17px;margin:4px 0 2px}'+
    '.pr-ar-check{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--border,#E4E2DD)}.pr-ar-check:first-child{border-top:0}'+
    '.pr-ar-check-ico{flex:0 0 auto;width:38px;height:38px;border-radius:10px;background:#fdeceb;display:flex;align-items:center;justify-content:center;font-size:17px}'+
    '.pr-ar-check-main{flex:1;min-width:0}.pr-ar-check-main b{display:block;font-size:14px}'+
    '.pr-ar-check-main small{display:block;font-size:12px;color:var(--muted,#555F70);margin-top:2px;line-height:1.45}'+
    '.pr-ar-badge{white-space:nowrap;border-radius:999px;padding:3px 8px;font-size:11px;font-weight:700}'+
    '.pr-ar-badge-ok{background:#e8f7ee;color:#0e7a43}.pr-ar-badge-wait{background:#fff3df;color:#8a5a00}'+
    '.pr-ar table.pr-ledger th{white-space:nowrap;padding:8px 8px}.pr-ar table.pr-ledger td{padding:8px 8px;vertical-align:middle}'+
    'button.pr-ar-new{width:100%;min-height:46px;font-weight:700}'+
    '.pr-ar-detail{border:1px solid var(--border,#E4E2DD);border-radius:14px;padding:12px 14px;background:var(--surface,#fff)}'+
    '.pr-ar-detail-head{display:flex;justify-content:space-between;align-items:center;gap:8px}.pr-ar-detail-head b{font-size:15px}'+
    '.pr-ar-detail-head button{width:auto;min-height:34px;padding:0 10px}'+
    '.pr-ar-detail h4{margin:12px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted,#555F70)}'+
    '.pr-ar-detail-row{display:flex;gap:8px;align-items:center;padding:7px 0;border-top:1px solid var(--border,#E4E2DD);font-size:13px}'+
    '.pr-ar-detail-row:first-of-type{border-top:0}.pr-ar-detail-row .who{flex:1;min-width:0}.pr-ar-detail-row .who small{display:block;color:var(--muted,#555F70);font-size:11px;margin-top:2px}'+
    '.pr-ar-detail-row button{width:auto;min-height:32px;padding:0 9px;font-size:12px}'+
    '.pr-ar-detail-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.pr-ar-detail-acts button{width:auto;min-height:38px;padding:0 12px}'+
    '.pr-ar-modal{position:fixed;inset:0;z-index:9999;background:rgba(29,36,51,.45);display:flex;align-items:center;justify-content:center;padding:16px}'+
    '.pr-ar-modal-panel{width:min(440px,100%);max-height:90vh;overflow:auto;border-radius:16px;background:var(--surface,#fff);padding:16px;box-shadow:0 18px 60px rgba(0,0,0,.28)}'+
    '.pr-ar-modal-panel h3{margin:0 0 10px;font-size:17px}.pr-ar-modal-panel label{display:block;font-size:12px;color:var(--muted,#555F70);margin-top:10px}'+
    '.pr-ar-modal-panel input,.pr-ar-modal-panel select{width:100%;min-height:40px;margin-top:4px}'+
    '.pr-ar-modal-acts{display:flex;gap:8px;margin-top:14px}.pr-ar-modal-acts button{flex:1;min-height:42px}'+
    '@media(min-width:900px){.pr-ar-summary,.pr-ar-people-cards,.pr-ar-more{display:none}.pr-ar-cards3{display:grid}.pr-ar-table-wrap{display:block}'+
    'button.pr-ar-new{width:auto;min-height:40px;padding:0 18px;align-self:flex-end}.pr-ar-checks-mobile{display:none}}';
  document.head.appendChild(st);
}
function payrollArPill(p){
  if(p.status==='closed') return '<span class="pr-ar-pill pr-ar-pill-closed">закрыт</span>';
  if(p.status==='reimburse') return `<span class="pr-ar-pill pr-ar-pill-reimb">к возмещению ${esc(payrollArMoney(p.reimburse))}</span>`;
  return `<span class="pr-ar-pill pr-ar-pill-open">остаток ${esc(payrollArMoney(p.remainder))}</span>`;
}
function payrollArPillShort(p){
  if(p.status==='closed') return '<span class="pr-ar-pill pr-ar-pill-closed">закрыт</span>';
  if(p.status==='reimburse') return '<span class="pr-ar-pill pr-ar-pill-reimb">к возмещению</span>';
  return '<span class="pr-ar-pill pr-ar-pill-open">остаток</span>';
}
function payrollArPersonCardsHtml(report,openKey){
  const cards=(report.people||[]).map(p=>{
    const open=p.key===openKey;
    const role=payrollArRole(p.personKind,p.personId);
    if(p.status==='closed'){
      return `<article class="pr-ar-person" data-pr-ar-open="${esc(p.key)}"><div class="pr-ar-person-top"><div><b>${esc(p.personName)}</b><small>${esc(role)} · аванс ${esc(payrollArMoney(p.issued))} · чеки ${esc(payrollArMoney(p.confirmed))} · остаток 0</small></div>${payrollArPill(p)}</div></article>`;
    }
    const last=p.status==='reimburse'?'К возмещению':(p.status==='open'?'Остаток':'Остаток');
    const third=p.status==='reimburse'?p.reimburse:p.remainder;
    return `<article class="pr-ar-person"><div class="pr-ar-person-top"><div><b>${esc(p.personName)}</b><small>подотчётное лицо · ${esc(role)}</small></div>${payrollArPill(p)}</div>
      <div class="pr-ar-dl"><div><span>Аванс</span><b>${esc(payrollArMoney(p.issued))}</b></div><div><span>Чеками подтверждено</span><b>${esc(payrollArMoney(p.confirmed))}</b></div><div><span>${esc(last)}</span><b>${esc(payrollArMoney(third))}</b></div></div>
      <button type="button" class="secondary" data-pr-ar-open="${esc(p.key)}">${open?'Скрыть':'Открыть авансовый отчёт'}</button></article>`;
  }).join('');
  return cards||'<p class="hint">Подотчётных лиц с авансами пока нет.</p>';
}
function payrollArPeopleTableHtml(report,openKey){
  const rows=(report.people||[]).map(p=>{
    const role=payrollArRole(p.personKind,p.personId);
    const rem=p.status==='reimburse'?p.reimburse:p.remainder;
    return `<tr><td><b>${esc(p.personName)}</b></td><td>${esc(role)}</td><td>${esc(payrollArMoney(p.issued))}</td><td>${esc(payrollArMoney(p.confirmed))}</td><td><b>${esc(payrollArMoney(rem))}</b></td><td>${payrollArPillShort(p)}</td><td><button type="button" class="secondary" data-pr-ar-open="${esc(p.key)}">${p.key===openKey?'Скрыть':'Открыть отчёт'}</button></td></tr>`;
  }).join('');
  return `<div class="pr-ar-table-wrap"><table class="pr-ledger"><thead><tr><th>Сотрудник</th><th>Роль</th><th>Аванс</th><th>Чеками</th><th>Остаток</th><th>Статус</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="7"><span class="hint">Подотчётных лиц с авансами пока нет.</span></td></tr>'}</tbody></table></div>`;
}
function payrollArCheckStatus(c){ return c.bankLinked?'<span class="pr-ar-badge pr-ar-badge-ok">подтверждён</span>':(c.linked?'<span class="pr-ar-badge pr-ar-badge-ok">привязан</span>':'<span class="pr-ar-badge pr-ar-badge-wait">в расход</span>'); }
function payrollArCheckSub(c){
  const d=payrollArDayMonth(c.receiptDate||c.date);
  return `расход от ${esc(d||'—')}${c.bankLinked?' · подтверждён выпиской р/с':(c.paymentMethod==='cash'?' · наличные':'')}`;
}
function payrollArChecksSectionHtml(report){
  const today=String(report.today||'');
  const list=(Array.isArray(report.checks)?report.checks:[]).filter(c=>(c.receiptDate||c.date)===today);
  const cards=list.map(c=>`<div class="pr-ar-check"><div class="pr-ar-check-ico">🧾</div><div class="pr-ar-check-main"><b>Чек: ${esc(c.title)} · ${esc(payrollArMoney(c.amount))}</b><small>${payrollArCheckSub(c)}${c.personName?' · '+esc(c.personName):''}</small></div>${payrollArCheckStatus(c)}</div>`).join('');
  const rows=list.map(c=>`<tr><td>Чек: ${esc(c.title)}</td><td>${esc(payrollArDate(c.receiptDate||c.date))}</td><td>${esc(payrollArMoney(c.amount))}</td><td>${esc(payrollArCheckSub(c))}${c.personName?' · '+esc(c.personName):''}</td><td>${payrollArCheckStatus(c)}</td></tr>`).join('');
  return `<section class="pr-ar-checks"><h2 class="pr-ar-title">Чеки за сегодня</h2>
    <div class="pr-ar-checks-mobile">${cards||'<p class="hint">Чеков за сегодня нет.</p>'}</div>
    <div class="pr-ar-table-wrap"><table class="pr-ledger"><thead><tr><th>Чек</th><th>Дата</th><th>Сумма</th><th>Привязка</th><th>Статус</th></tr></thead><tbody>${rows||'<tr><td colspan="5"><span class="hint">Чеков за сегодня нет.</span></td></tr>'}</tbody></table></div>
    <p class="hint">Чеки — из существующего списка расходов (приём документов), данные не дублируются.</p></section>`;
}
function payrollArDetailHtml(person,report,openKey){
  if(!person) return '';
  const advances=(report.advances||[]).filter(a=>a.personKind===person.personKind&&a.personId===person.personId);
  const checks=Array.isArray(report.checks)?report.checks:[];
  const mine=checks.filter(c=>c.personKind===person.personKind&&c.personId===person.personId);
  const free=checks.filter(c=>!c.linked);
  const advRows=advances.length?advances.map(a=>`<div class="pr-ar-detail-row"><div class="who"><b>${esc(payrollArDate(a.date))} · ${esc(payrollArMoney(a.amount))}</b><small>${esc(a.comment||'выдача аванса')}${a.cancelledAt?' · отменён':a.closedAt?' · закрыт':''}</small></div>${a.cancelledAt?`<button type="button" class="secondary" data-pr-ar-delete="${esc(a.id)}">Удалить</button>`:(a.closedAt?'':`<button type="button" class="secondary" data-pr-ar-cancel="${esc(a.id)}">Отменить</button>`)}</div>`).join(''):'<p class="hint">Выдач нет.</p>';
  const mineRows=mine.length?mine.map(c=>`<div class="pr-ar-detail-row"><div class="who"><b>Чек: ${esc(c.title)} · ${esc(payrollArMoney(c.amount))}</b><small>от ${esc(payrollArDate(c.receiptDate||c.date))}</small></div><button type="button" class="secondary" data-pr-ar-unlink="${esc(c.expenseId)}" data-pr-ar-section="${esc(c.section)}">Отвязать</button></div>`).join(''):'<p class="hint">Чеков пока нет.</p>';
  const freeRows=free.length?free.map(c=>`<div class="pr-ar-detail-row"><div class="who"><b>Чек: ${esc(c.title)} · ${esc(payrollArMoney(c.amount))}</b><small>от ${esc(payrollArDate(c.receiptDate||c.date))} · ${esc(c.personName||'не привязан')}</small></div><button type="button" class="secondary" data-pr-ar-link="${esc(c.expenseId)}" data-pr-ar-section="${esc(c.section)}">Привязать</button></div>`).join(''):'<p class="hint">Свободных чеков нет.</p>';
  const rem=person.status==='reimburse'?person.reimburse:person.remainder;
  return `<section class="pr-ar-detail" data-pr-ar-detail><div class="pr-ar-detail-head"><b>Авансовый отчёт · ${esc(person.personName)}</b><button type="button" class="secondary" data-pr-ar-open="${esc(openKey)}">Закрыть</button></div>
    <div class="pr-ar-dl"><div><span>Выдано авансом</span><b>${esc(payrollArMoney(person.issued))}</b></div><div><span>Подтверждено чеками</span><b>${esc(payrollArMoney(person.confirmed))}</b></div><div><span>${person.status==='reimburse'?'К возмещению':'Остаток'}</span><b>${esc(payrollArMoney(rem))}</b></div></div>
    <h4>Выдачи аванса</h4>${advRows}
    <h4>Чеки, привязанные к отчёту</h4>${mineRows}
    <h4>Свободные чеки</h4>${freeRows}
    <div class="pr-ar-detail-acts"><button type="button" class="primary" data-pr-ar-close="${esc(person.key)}">Закрыть авансовый отчёт</button></div></section>`;
}
function payrollArModalHtml(form,people,today){
  const opts=(people||[]).map(p=>`<option value="${esc(p.kind+':'+p.id)}"${form.person===p.kind+':'+p.id?' selected':''}>${esc(p.name)} · ${esc(p.role)}</option>`).join('');
  return `<div class="pr-ar-modal" data-pr-ar-modal><div class="pr-ar-modal-panel" role="dialog" aria-modal="true" aria-label="Выдать аванс"><h3>Выдать аванс</h3>
    <label>Человек<select id="pr-ar-person"><option value="">Выберите человека</option>${opts}</select></label>
    <label>Сумма, ₽<input id="pr-ar-amount" inputmode="decimal" value="${esc(form.amount||'')}" placeholder="0"/></label>
    <label>Дата<input id="pr-ar-date" type="date" value="${esc(form.date||today||'')}"/></label>
    <label>Комментарий<input id="pr-ar-comment" value="${esc(form.comment||'')}" placeholder="необязательно"/></label>
    <div class="error" id="pr-ar-err">${esc(form.err||'')}</div>
    <div class="pr-ar-modal-acts"><button type="button" class="primary" data-pr-ar-save="1">Выдать</button><button type="button" class="secondary" data-pr-ar-modal-close="1">Отмена</button></div></div></div>`;
}
function payrollArPageHtml(report,openKey,form,people){
  const person=openKey?((report.people||[]).find(p=>p.key===openKey)||null):null;
  const s=report.summary||{};
  const advTotal=s.issued||0, advConfirmed=s.confirmed||0, advRemainder=s.remainder||0;
  return `<div class="pr-ar">
    <section class="pr-ar-summary"><small>Подотчёт</small><b>${esc(payrollArMoney(advTotal))}</b><span>выдано авансом · подтверждено чеками ${esc(payrollArMoney(advConfirmed))} · остаток ${esc(payrollArMoney(advRemainder))}</span></section>
    <div class="pr-ar-cards3">
      <div class="pr-ar-card3"><small>Подотчёт — выдано</small><b>${esc(payrollArMoney(advTotal))}</b><span>авансы подотчётным лицам</span></div>
      <div class="pr-ar-card3"><small>Подтверждено чеками</small><b>${esc(payrollArMoney(advConfirmed))}</b><span>чеки привязаны к расходам</span></div>
      <div class="pr-ar-card3"><small>Остаток подотчёта</small><b>${esc(payrollArMoney(advRemainder))}</b><span>к возврату / закрытию</span></div>
    </div>
    <h2 class="pr-ar-title">Подотчётные лица</h2>
    <div class="pr-ar-people-cards">${payrollArPersonCardsHtml(report,openKey)}</div>
    ${payrollArPeopleTableHtml(report,openKey)}
    ${person?payrollArDetailHtml(person,report,openKey):''}
    ${payrollArChecksSectionHtml(report)}
    <button type="button" class="primary pr-ar-new" data-pr-ar-new="1">Выдать аванс</button>
    ${form.open?payrollArModalHtml(form,people,report.today):''}
  </div>`;
}
