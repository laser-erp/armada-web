/* «Сотрудники» по макету (Евгений 16.11 «делай такой кабинет ТК»): одна таблица — руководитель, логисты,
   механик, медик, бухгалтер И водители; фильтры по ролям, поиск по ФИО/телефону. Водитель — по клику его карточка. */
let cabinetStaffFilter='all';
const CAB_STAFF_ROLE_STYLE={
  head:['Руководитель','#1D2433','#FFFFFF'], logist:['Логист','#FCE9EA','#9E1218'], mechanic:['Механик','#EEF4E8','#3B5E1E'],
  medical:['Медик','#F3ECF8','#5B2E86'], accountant:['Бухгалтер','#FBF1E3','#7A4A0E'], driver:['Водитель','#E8F0FB','#1E4C8F'],
  super:['Супер-админ','#1D2433','#FFFFFF'],
};
function cabinetStaffDriverInvite(d){
  const key=typeof driverInviteKey==='function'?driverInviteKey(d):'';
  const now=Date.now();
  return (state.driverInvites||[]).find(inv=>inv&&!inv.usedAt&&!inv.revokedAt
    &&(inv.driverId===d.id||(key&&inv.driverKey===key))
    &&(!inv.expiresAt||new Date(inv.expiresAt).getTime()>now))||null;
}
function cabinetStaffPeople(sid, admins, owner){
  const out=(admins||[]).map(a=>{
    const sr=String(a.staffRole||'logist').toLowerCase();
    const key=a.isSuper?'super':(owner&&a.id===owner)?'head':(['mechanic','medical','accountant'].includes(sr)?sr:'logist');
    return { kind:'admin', id:a.id, name:a.name||'', key, phone:a.phone||'', login:'PIN', self:!!(currentAdmin&&a.id===currentAdmin.id) };
  });
  (state.drivers||[]).filter(d=>d&&d.id&&d.spaceId===sid&&String(d.accountKind||'')!=='owner_driver').forEach(d=>{
    const inv=cabinetStaffDriverInvite(d);
    const until=inv&&inv.expiresAt?new Date(inv.expiresAt).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'}):'';
    const login=d.loginSet===true?'PIN задан':inv?`ссылка до ${until}`:d.loginSet===false?'нет PIN':'вход по PIN'; // loginSet — флаг с сервера (16.11)
    out.push({ kind:'driver', id:d.id, name:d.name||'', key:'driver', phone:d.phone||'', login, noPin:d.loginSet===false&&!inv, self:false });
  });
  return out.sort((a,b)=>{
    const ord=k=>({super:0,head:1,logist:2,mechanic:3,medical:4,accountant:5,driver:6})[k]??9;
    return ord(a.key)-ord(b.key)||String(a.name).localeCompare(String(b.name),'ru');
  });
}
function cabinetStaffFilterOk(p){
  if(cabinetStaffFilter==='driver') return p.key==='driver';
  if(cabinetStaffFilter==='logist') return p.key==='logist'||p.key==='head'||p.key==='super';
  if(cabinetStaffFilter==='other') return ['mechanic','medical','accountant'].includes(p.key);
  return true;
}
function cabinetStaffTableHtml(sid, admins, owner){
  const people=cabinetStaffPeople(sid, admins, owner);
  const cnt=f=>{ const keep=cabinetStaffFilter; cabinetStaffFilter=f; const n=people.filter(cabinetStaffFilterOk).length; cabinetStaffFilter=keep; return n; };
  const chip=(f,label)=>`<button type="button" class="cab-staff-chip${cabinetStaffFilter===f?' on':''}" data-staff-filter="${f}">${label} · ${cnt(f)}</button>`;
  const rows=people.filter(cabinetStaffFilterOk).map(p=>{
    const st=CAB_STAFF_ROLE_STYLE[p.key]||CAB_STAFF_ROLE_STYLE.logist;
    const hay=`${p.name} ${p.phone}`.toLowerCase();
    const btn=p.kind==='driver'?`<button type="button" class="${p.noPin?'primary':'secondary'} cab-staff-open" data-staff-driver="${esc(p.id)}">${p.noPin?'Пригласить':'Карточка'}</button>`:'';
    return `<tr data-staff-hay="${esc(hay)}">
      <td class="cab-staff-name">${esc(p.name)}${p.self?' <span class="chip hot">вы</span>':''}</td>
      <td><span class="cab-staff-role" style="background:${st[1]};color:${st[2]}">${st[0]}</span></td>
      <td data-l="Телефон">${p.phone?esc(typeof formatPhone==='function'?formatPhone(p.phone):p.phone):'—'}</td>
      <td class="cab-staff-login" data-l="Вход">${esc(p.login)}</td>
      <td class="cab-staff-act">${btn}</td>
    </tr>`;
  }).join('');
  return `<div class="cab-staff-tools">
      <input type="search" id="cab-staff-search" placeholder="Поиск по ФИО или телефону" aria-label="Поиск по ФИО или телефону" />
      ${chip('all','Все')}${chip('driver','Водители')}${chip('logist','Логисты')}${chip('other','Механик, медик, бухгалтер')}
    </div>
    <div class="cab-staff-table-wrap"><table class="cab-staff-table">
      <thead><tr><th>ФИО</th><th>Роль</th><th>Телефон</th><th>Вход</th><th></th></tr></thead>
      <tbody>${rows||'<tr><td colspan="5" class="hint">Никого не найдено</td></tr>'}</tbody>
    </table></div>`;
}
function wireCabinetStaffTable(root){
  if(!root) return;
  root.querySelectorAll('[data-staff-filter]').forEach(b=>b.onclick=()=>{ cabinetStaffFilter=b.dataset.staffFilter; openCabinetSettings('staff'); });
  root.querySelectorAll('[data-staff-driver]').forEach(b=>b.onclick=()=>{ if(typeof openDriverCard==='function') openDriverCard(b.dataset.staffDriver); });
  const q=root.querySelector('#cab-staff-search');
  if(q) q.oninput=()=>{
    const s=String(q.value||'').trim().toLowerCase();
    const digits=s.replace(/\D/g,'');
    root.querySelectorAll('tr[data-staff-hay]').forEach(tr=>{
      const hay=tr.dataset.staffHay||'';
      const hit=!s||hay.includes(s)||(digits.length>=3&&hay.replace(/\D/g,'').includes(digits));
      tr.hidden=!hit;
    });
  };
}
