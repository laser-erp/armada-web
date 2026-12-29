/* Сверка дня (отдельный экран /a, макет 24.12): заказы дня с ✓/⚠ и список расхождений.
   Данные — state.orders + orderMoneyCheck(o) (пробеги/одометры), суммы дня. */
function dcDayKey(o){
  // 28.12: единый день заказа (подача → факт → date → createdAt, МСК) — как в «Итоге за день».
  const s=String((typeof orderServiceDayKey==='function'?orderServiceDayKey(o):'')||o.date||o.createdAt||'');
  const m=s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if(m) return `${m[3]}.${m[2]}.${m[1]}`;
  const d=s.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return d?d[0]:'';
}
function dcTodayKey(){
  const k=typeof moscowDayKey==='function'?moscowDayKey(new Date()):new Date().toISOString().slice(0,10);
  const m=k.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m?`${m[3]}.${m[2]}.${m[1]}`:'';
}
/** Проверки одного заказа → [{key, label, ok|null, note}] */
function dcOrderChecks(o){
  const c=typeof orderMoneyCheck==='function'?orderMoneyCheck(o):null;
  const km=c?c.km:null;
  const out=[];
  const start=Number(o.startOdometer), end=Number(o.endOdometer);
  const hasOdo=Number.isFinite(start)&&Number.isFinite(end)&&o.startOdometer!=null&&o.endOdometer!=null;
  out.push({key:'odo', label:'Одометр выгрузки меньше выезда', ok: hasOdo? (end>=start):null,
    note: hasOdo?`${start} → ${end}`:''});
  out.push({key:'park', label:'Пробег «до стоянки» отрицательный', ok: (km&&km.park!=null)? (km.park>=0):null,
    note: (km&&km.park!=null)?`${km.park} км`:''});
  out.push({key:'sum', label:'Сумма пробегов ≠ итог', ok: (km&&km.total!=null&&km.chain&&km.chain.length>=2)? !!km.ok : null,
    note: (km&&km.total!=null)?`${km.total} км`:''});
  out.push({key:'load', label:'«Загрузился» без одометров', ok: o.loadedAt? hasOdo : null, note:''});
  return out;
}
function dcScreen(){
  let el=document.getElementById('admin-day-check-screen');
  if(el) return el;
  el=document.createElement('div'); el.id='admin-day-check-screen'; el.className='screen dc-ui';
  el.innerHTML=`<div class="dc-shell">
    <header class="dc-topbar">
      <button type="button" class="form-back" id="daycheck-back">← Назад</button>
      <div class="dc-topbar-title"><span class="dc-eyebrow">Кабинет · контроль</span><h1>Сверка дня</h1></div>
    </header>
    <main class="dc-body" id="daycheck-body"></main>
  </div>`;
  (document.getElementById('shell')||document.body).appendChild(el); // 24.12: экран в #shell (поз. absolute, z 130) — иначе на mobile «← Назад» перекрывал admin-topbar
  const back=el.querySelector('#daycheck-back');
  if(back) back.onclick=()=>{ try{ if(typeof show==='function') show('admin'); if(typeof renderAdmin==='function') renderAdmin(); }catch(_){} };
  return el;
}
function dcRender(){
  const body=document.getElementById('daycheck-body');
  if(!body) return;
  const day=dcTodayKey();
  const dayIso=typeof moscowDayKey==='function'?moscowDayKey(new Date()):new Date().toISOString().slice(0,10);
  if(typeof orderDaySummaryPrefetch==='function') orderDaySummaryPrefetch([dayIso], dcRender);
  const sum=typeof orderDaySummaryFor==='function'?orderDaySummaryFor(dayIso):null;
  const list=((typeof state!=='undefined'&&state.orders)||[]).filter(o=>dcDayKey(o)===day && !(typeof orderCancelled==='function'&&orderCancelled(o)));
  let rev=0, kmSum=0;
  const cards=list.map(o=>{
    const c=typeof orderMoneyCheck==='function'?orderMoneyCheck(o):null;
    const chk=dcOrderChecks(o);
    const bad=chk.filter(x=>x.ok===false);
    const k=(c&&c.km&&c.km.total!=null)?c.km.total:null;
    if(k!=null) kmSum+=k;
    const p=typeof orderRevenueRub==='function'?Number(orderRevenueRub(o)):Number(o.priceForClient); if(Number.isFinite(p)) rev+=p;
    const calcNote=typeof orderCalcRequired==='function'&&orderCalcRequired(o)?' · не рассчитан':'';
    const note=((c&&c.km)?[c.km.pickup,c.km.order,c.km.park,k].map(v=>v==null?'—':v).join(' + ').replace(/ \+ ([^+]+)$/,' = '+k)+' км':'пробег не заполнен')+calcNote;
    return `<div class="dc-card${bad.length?' dc-bad':''}">
      <div class="dc-row"><div><b>№${esc(String(o.sequentialNumber||''))}</b> · ${esc(o.vehiclePlate||'')} · ${esc(o.customer||'')}<div class="dc-sub">${esc(note)}</div></div>
      <span class="dc-flag">${bad.length?'⚠ '+bad.length:'✓'}</span></div>
      ${bad.length?`<div class="dc-badlist">${bad.map(x=>`<div class="dc-baditem">⚠ ${esc(x.label)}${x.note?` · ${esc(x.note)}`:''}</div>`).join('')}</div>`:''}
    </div>`;
  }).join('');
  if(sum&&sum.totals){ rev=Number(sum.totals.revenue)||0; kmSum=Number(sum.totals.km)||0; }
  const all=dcOrderChecks;
  const checks=['odo','park','sum','load'].map(key=>{
    const label={odo:'Одометр выгрузки меньше выезда',park:'Пробег «до стоянки» отрицательный',sum:'Сумма пробегов ≠ итог',load:'«Загрузился» без одометров'}[key];
    let bad=0, unknown=0;
    list.forEach(o=>{ const c=dcOrderChecks(o).find(x=>x.key===key); if(c&&c.ok===false) bad++; if(!c||c.ok===null) unknown++; });
    return `<div class="dc-chkrow"><span>${esc(label)}</span><b class="${bad?'dc-chk-bad':'dc-chk-ok'}">${bad?('⚠ '+bad):'✓'}</b></div>`;
  }).join('');
  const perKm=kmSum?Math.round(rev/kmSum):0;
  body.innerHTML=`
    <div class="dc-card">
      <div class="dc-h">Сверка дня</div>
      <div class="dc-sub">${esc(day)}${typeof currentOwnCompany!=='function'?'':' · '+esc((currentOwnCompany()||{}).name||'')}</div>
      <div class="dc-kpis">
        <div><span>Заказов</span><b>${list.length}</b></div>
        <div><span>Выручка</span><b>${esc(Math.round(rev).toLocaleString('ru-RU'))} ₽</b></div>
        <div><span>Пробег</span><b>${esc(String(kmSum))} км</b></div>
        <div><span>₽ за км</span><b>${esc(String(perKm))}</b></div>
      </div>
    </div>
    <div class="dc-card">
      <div class="dc-h">Заказы</div>
      ${cards||'<div class="dc-sub">Заказов за день нет.</div>'}
    </div>
    <div class="dc-card">
      <div class="dc-h">Расхождения</div>
      <div class="dc-sub">Показано по заказам дня</div>
      ${checks}
    </div>`;
}
function openAdminDayCheck(){
  dcScreen();
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b=>{ b.classList.toggle('on', b.dataset.nav==='day-check'); });
  if(typeof closeAdminSidebar==='function') closeAdminSidebar();
  if(typeof show==='function') show('admin-day-check-screen');
  dcRender();
}
