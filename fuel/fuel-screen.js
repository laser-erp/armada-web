/* Экран «Топливо» (/a, макет 24.12): список заправок из фактов заказов и смен Армады.
   Новая сущность не нужна: у заказа (fuelLiters/fuelPricePerLiter/fuelTotalCost/fuelType) и у смены (ЕТО). */
function fuelDateKey(s){ const m=String(s||'').match(/(\d{4})-(\d{2})-(\d{2})/); return m?`${m[3]}.${m[2]}.${m[1]}`:'' }
function fuelPlateKey(p){ return String(p||'').replace(/\s+/g,'').toUpperCase(); }
/** Цена литра для записи без своей цены — как в «Итогах»: последняя заправка машины → 80 ₽/л.
    Не использует цену самой записи в истории (exceptId), чтобы не было ссылки на пустое поле. */
function fuelScreenPrice(rec){
  if(typeof omcFuelPrice==='function'){
    try{ const p=Number(omcFuelPrice(rec)); if(p>0) return p; }catch(_){}
  }
  if(typeof lastFuelPricePerLiter==='function'){
    try{ const p=Number(lastFuelPricePerLiter(rec&&rec.vehiclePlate, rec&&rec.id)); if(p>0) return p; }catch(_){}
  }
  return 80;
}
function fuelScreenRecords(){
  const out=[];
  const orders=(typeof state!=='undefined'&&Array.isArray(state.orders))?state.orders:[];
  orders.forEach(o=>{
    const l=Number(o.fuelLiters);
    if(!(l>0) && !(Number(o.fuelTotalCost)>0)) return;
    const own=o.fuelPricePerLiter!=null?Number(o.fuelPricePerLiter):null;
    const p=(own>0)?own:(l||Number(o.fuelTotalCost)>0?fuelScreenPrice(o):null);
    out.push({date:fuelDateKey(o.date||o.createdAt), plate:o.vehiclePlate||'', driver:(typeof adminDetailDisplayDriver==='function'?adminDetailDisplayDriver(o):o.driverName)||'',
      brand:o.fuelType||'', liters:l||null, price:p, sum:(o.fuelTotalCost!=null?Number(o.fuelTotalCost):(p&&l?p*l:null)),
      odo:(o.refuelOdometer!=null?Number(o.refuelOdometer):(o.endOdometer!=null?Number(o.endOdometer):null)),
      full:!!o.refuelFull, kind:'заказ', ref:'№'+(o.sequentialNumber||'')});
  });
  const shifts=(typeof state!=='undefined'&&Array.isArray(state.shifts))?state.shifts:[];
  shifts.forEach(s=>{
    const l=Number(s.fuelLiters);
    if(!(l>0)) return;
    const own=s.fuelPricePerLiter!=null?Number(s.fuelPricePerLiter):null;
    const p=(own>0)?own:fuelScreenPrice(s);
    out.push({date:fuelDateKey(s.startedAt), plate:s.vehiclePlate||'', driver:s.driverName||'',
      brand:s.fuelType||'', liters:l, price:p, sum:(s.fuelTotalCost!=null?Number(s.fuelTotalCost):(p?p*l:null)),
      odo:(s.refuelOdometer!=null?Number(s.refuelOdometer):(s.odometer!=null?Number(s.odometer):null)),
      full:!!s.refuelFull, kind:'ЕТО', ref:'смена'});
  });
  return out.sort((a,b)=>{ const k=x=>x.date.split('.').reverse().join(''); return k(b).localeCompare(k(a)); });
}
function fuelScreen(){
  let el=document.getElementById('admin-fuel-screen');
  if(el) return el;
  el=document.createElement('div'); el.id='admin-fuel-screen'; el.className='screen pc-ui dc-ui';
  el.innerHTML=`<div class="dc-shell">
    <header class="dc-topbar"><button type="button" class="form-back" id="fuel-back">← Назад</button>
      <div class="dc-topbar-title"><span class="dc-eyebrow">Кабинет · топливо</span><h1>Топливо</h1></div></header>
    <main class="dc-body" id="fuel-body"></main>
  </div>`;
  (document.getElementById('shell')||document.body).appendChild(el);
  const back=el.querySelector('#fuel-back');
  if(back) back.onclick=()=>{ try{ if(typeof show==='function') show('admin'); if(typeof renderAdmin==='function') renderAdmin(); }catch(_){} };
  return el;
}
function fuelRender(){
  const body=document.getElementById('fuel-body'); if(!body) return;
  const recs=fuelScreenRecords();
  const plates=[...new Set(recs.map(r=>fuelPlateKey(r.plate)).filter(Boolean))];
  const today=(typeof fuelTodayKey==='function')?fuelTodayKey():new Date().toLocaleDateString('ru-RU');
  const cur=(typeof window!=='undefined'&&window.__fuelFilter)||'';
  const list=recs.filter(r=>(!cur||cur==='today')?(!cur||r.date===today):fuelPlateKey(r.plate)===cur);
  const liters=list.reduce((a,r)=>a+(r.liters||0),0);
  const sums=list.filter(r=>r.sum!=null);
  const sum=sums.length?sums.reduce((a,r)=>a+r.sum,0):null;
  const price=(sum!=null&&liters)?sum/liters:null;
  const fmtN=(v,d,suf)=>v==null||!isFinite(v)?'—':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:d==null?2:d})+(suf?' '+suf:'');
  const chips=[{k:'',t:'Все'},...plates.map(p=>({k:p,t:p})),{k:'today',t:'Сегодня'}]
    .map(c=>`<button type="button" class="dc-chip${cur===c.k?' on':''}" data-fuel-filter="${esc(c.k)}">${esc(c.t)}</button>`).join('');
  const cards=list.map(r=>`<div class="dc-row">
      <div><b>${esc(r.date)} · ${esc(r.plate)}</b> <span class="dc-brand">${esc(r.brand||'марка —')}</span>
        <div class="dc-sub">${esc(r.driver)}${r.odo!=null?' · одометр '+esc(String(r.odo)):''} · ${esc(r.kind)} ${esc(r.ref)}</div>
        <div class="dc-sub">${esc(fmtN(r.liters,2,'л'))} × ${esc(fmtN(r.price,2,'₽'))}${r.full?' · до полного':''}</div>
      </div><b>${esc(fmtN(r.sum,2,'₽'))}</b></div>`).join('');
  body.innerHTML=`
    <div class="dc-card">
      <div class="dc-h">Топливо</div><div class="dc-sub">Факты из заказов и смен (ЕТО)</div>
      <div class="dc-kpis"><div><span>Заправок</span><b>${list.length}</b></div><div><span>Литров</span><b>${esc(fmtN(liters,2))}</b></div>
        <div><span>Сумма</span><b>${esc(fmtN(sum,2,'₽'))}</b></div><div><span>₽/л</span><b>${esc(fmtN(price,2))}</b></div></div>
    </div>
    <div class="dc-chips">${chips}</div>
    <div id="fuel-add-slot"></div>
    <div class="dc-card"><div class="dc-h">Заправки</div>${cards||'<div class="dc-sub">Записей нет — факты топлива в Армаду пока не передаются.</div>'}</div>`;
  if(typeof fuelManualRenderSlot==='function') fuelManualRenderSlot();
  body.querySelectorAll('[data-fuel-filter]').forEach(b=>{ b.onclick=()=>{ window.__fuelFilter=b.dataset.fuelFilter; fuelRender(); }; });
}
function openAdminFuelScreen(){
  fuelScreen();
  document.querySelectorAll('.admin-nav-item[data-nav]').forEach(b=>{ b.classList.toggle('on', b.dataset.nav==='fuel'); });
  if(typeof closeAdminSidebar==='function') closeAdminSidebar();
  if(typeof show==='function') show('admin-fuel-screen');
  fuelRender();
}
(function(){
  const btn=document.getElementById('admin-fuel');
  if(btn&&!btn.__fuelBound){ btn.__fuelBound=true; btn.addEventListener('click', e=>{ e.stopImmediatePropagation(); openAdminFuelScreen(); }, true); }
})();
