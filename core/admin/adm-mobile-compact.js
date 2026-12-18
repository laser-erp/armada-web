/**
 * Экран «Заявки» логиста на телефоне — компактно (Евгений 18.11, макет https://claude.ai/artifact/2UmVvp8dbVoCJWm1Fbnzxg «да, делай»).
 * Только узкий экран (≤640px, стили в redesign-orders-mobile.css); широкий экран и прогоны (1280px) не меняются.
 * 1) фильтр статусов — одной кнопкой-списком рядом с «Список/Канбан/Лента» (кнопки #admin-filters остаются, список нажимает их);
 * 2) строка тарифа — только когда есть о чём предупредить; 3) календарь — одной строкой «‹ дата › 📅», неделя по нажатию.
 */
let adminCalMobileOpen=false;
function adminMobileCompact(){
  try{ return !!(window.matchMedia&&window.matchMedia('(max-width:640px)').matches); }catch(_){ return false; }
}
/** Строка тарифа нужна, если: пилот/ограничения/долг/лимит или до конца оплаты ≤ 7 дней. */
function adminBillingBannerUrgent(){
  try{
    const sid=typeof currentSpaceId==='function'?currentSpaceId():null;
    if(!sid||typeof resolveBillingStatus!=='function') return false;
    const st=resolveBillingStatus(sid);
    if(st!=='active') return true;
    const b=getBillingForSpace(sid)||{};
    if(b.balance<0) return true;
    const lim=billingLimitsForSpace(sid), use=billingUsageForSpace(sid);
    if(use.drivers>=lim.drivers||use.vehicles>=lim.vehicles) return true;
    const end=b.subscriptionEndsAt?new Date(b.subscriptionEndsAt).getTime():0;
    return !!end && end-Date.now()<7*86400000;
  }catch(_){ return true; }
}
/** Список-фильтр для телефона: те же пункты и счётчики, что у кнопок #admin-filters. */
function syncAdminFilterMobile(){
  const bar=document.querySelector('.admin-orders-view-bar');
  const chips=$('admin-filters');
  if(!bar||!chips) return;
  let sel=$('admin-filter-mobile');
  if(!sel){
    sel=document.createElement('select');
    sel.id='admin-filter-mobile'; sel.className='admin-filter-mobile'; sel.setAttribute('aria-label','Фильтр заявок');
    sel.onchange=()=>{ const b=chips.querySelector(`button[data-filter="${sel.value}"]`); if(b) b.click(); };
    bar.appendChild(sel);
  }
  const cur=state.adminFilter||'all';
  sel.innerHTML=[...chips.querySelectorAll('button[data-filter]')].filter(b=>!b.hidden).map(b=>{
    const badge=b.querySelector('.admin-filter-badge');
    const n=badge&&!badge.hidden?String(badge.textContent||'').trim():'';
    const label=String(b.firstChild&&b.firstChild.textContent||b.textContent).trim();
    const shown=b.dataset.filter==='all'?'Все статусы':label;
    return `<option value="${esc(b.dataset.filter)}"${b.dataset.filter===cur?' selected':''}>${esc(shown)}${n?` · ${esc(n)}`:''}</option>`;
  }).join('');
}
function adminCalMobileLabel(cal){
  const fmt=(k,o)=>new Date(k+'T12:00:00').toLocaleDateString('ru-RU',o);
  if(cal.from&&cal.to&&cal.to!==cal.from){
    const a=cal.from<cal.to?cal.from:cal.to, b=cal.from<cal.to?cal.to:cal.from;
    return `${fmt(a,{day:'numeric'})}–${fmt(b,{day:'numeric',month:'short'})}`;
  }
  if(cal.from) return fmt(cal.from,{weekday:'short',day:'numeric',month:'long'}).replace(/^./,c=>c.toUpperCase());
  return 'Все даты';
}
/** Строка «‹ дата › 📅» над полосой недели (видна только на телефоне). */
function adminOrdersCalMobileLineHtml(cal){
  ensureAdminCalMobileDelegated();
  return `<div class="admin-cal-mline">
    <button type="button" class="admin-cal-mnav" data-admin-cal-mstep="-1" aria-label="Предыдущий день">‹</button>
    <button type="button" class="admin-cal-mlabel" data-admin-cal-mtoggle="1" aria-expanded="${adminCalMobileOpen?'true':'false'}">${esc(adminCalMobileLabel(cal))}</button>
    <button type="button" class="admin-cal-mnav" data-admin-cal-mstep="1" aria-label="Следующий день">›</button>
    <button type="button" class="admin-cal-mnav" data-admin-cal-mtoggle="1" aria-label="Неделя и месяц"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button>
  </div>`;
}
function adminCalMobileOpenClass(){ return adminCalMobileOpen?' is-m-open':''; }
function ensureAdminCalMobileDelegated(){
  if(window._armadaAdminCalMobile) return;
  window._armadaAdminCalMobile=1;
  document.addEventListener('click',ev=>{
    const t=ev.target.closest('[data-admin-cal-mtoggle],[data-admin-cal-mstep]');
    if(!t||!t.closest('#admin-orders-cal')) return;
    ev.preventDefault(); ev.stopPropagation();
    if(t.dataset.adminCalMtoggle){
      adminCalMobileOpen=!adminCalMobileOpen;
      const root=$('admin-orders-cal'); if(root) root.classList.toggle('is-m-open', adminCalMobileOpen);
      t.setAttribute('aria-expanded', adminCalMobileOpen?'true':'false');
      return;
    }
    const cal=ensureAdminOrdersCal();
    const base=cal.from||dayKeyFromIso(new Date().toISOString());
    const d=new Date(base+'T12:00:00'); d.setDate(d.getDate()+Number(t.dataset.adminCalMstep||0));
    cal.from=dayKeyFromIso(d.toISOString()); cal.to=null; cal.showAll=false; cal.weekStart=null;
    renderAdmin();
  }, true);
}
