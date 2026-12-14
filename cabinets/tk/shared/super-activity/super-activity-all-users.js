/* Суперадмин «Активность» → «Все пользователи» (макет 16.11, одобрен): все, кто может войти, по всем кабинетам —
   сотрудники ТК, водители, частники, заказчики с порталом. Поиск по ФИО / телефону / кабинету. PIN не показываем. */
function superAllUsersRows(){
  const spaceName=id=>{ const sp=id&&typeof findSpaceById==='function'?findSpaceById(id):null; return sp&&sp.name?sp.name:'—'; };
  const rows=[];
  (state.admins||[]).forEach(a=>{
    if(!a||!a.id) return;
    const sr=String(a.staffRole||'logist').toLowerCase();
    const role=a.isSuper?'Суперадмин':sr==='mechanic'?'Механик':sr==='medical'?'Медик':sr==='accountant'?'Бухгалтер':'Логист';
    rows.push({name:a.name||'', role, cab:spaceName(a.spaceId), phone:a.phone||'', entry:'/a/'});
  });
  (state.drivers||[]).forEach(d=>{
    if(!d||!d.id) return;
    const owner=String(d.accountKind||'')==='owner_driver';
    rows.push({name:d.name||'', role:owner?'Частник':'Водитель', cab:spaceName(d.spaceId), phone:d.phone||'', entry:owner?'/o/':'/v/'});
  });
  (state.companies||[]).forEach(c=>{
    if(!c||!c.id||!c.portalEnabled) return;
    rows.push({name:c.name||'', role:'Заказчик (портал)', cab:spaceName(c.spaceId), phone:c.portalPhone||'', entry:'/z/'});
  });
  return rows.sort((x,y)=>String(x.name).localeCompare(String(y.name),'ru'));
}
function superAllUsersHtml(){
  const rows=superAllUsersRows();
  const fmt=p=>p?(typeof formatPhone==='function'?formatPhone(p):p):'—';
  const body=rows.map(r=>{
    const hay=`${r.name} ${r.phone} ${String(r.phone).replace(/\D/g,'')} ${r.cab} ${r.role}`.toLowerCase();
    return `<tr data-su-hay="${esc(hay)}"><td class="cab-staff-name">${esc(r.name)}</td><td>${esc(r.role)}</td><td>${esc(r.cab)}</td><td>${esc(fmt(r.phone))}</td><td>${esc(r.entry)}</td></tr>`;
  }).join('');
  return `<details class="form-section super-all-users">
    <summary class="form-section-title" style="cursor:pointer">Все пользователи · ${rows.length}</summary>
    <p class="cat-panel-hint">Все, кто может войти: сотрудники ТК, водители, частники, заказчики с порталом. Поиск по телефону сразу покажет все записи на номер во всех кабинетах.</p>
    <input type="search" id="super-users-search" class="cat-search" placeholder="Телефон, ФИО или кабинет" aria-label="Поиск пользователя" style="margin:6px 0 10px" />
    <div class="cab-staff-table-wrap"><table class="cab-staff-table">
      <thead><tr><th>ФИО / название</th><th>Роль</th><th>Кабинет</th><th>Телефон</th><th>Вход</th></tr></thead>
      <tbody>${body||'<tr><td colspan="5" class="hint">Пусто</td></tr>'}</tbody>
    </table></div>
  </details>`;
}
document.addEventListener('input', e=>{
  const q=e.target;
  if(!q||q.id!=='super-users-search') return;
  const s=String(q.value||'').trim().toLowerCase();
  const digits=s.replace(/\D/g,'');
  document.querySelectorAll('.super-all-users tr[data-su-hay]').forEach(tr=>{
    const hay=tr.dataset.suHay||'';
    tr.hidden=!(!s||hay.includes(s)||(digits.length>=3&&hay.includes(digits)));
  });
});
