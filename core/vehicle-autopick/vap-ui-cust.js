/* Автоподбор ТС в форме заказа заказчика (Евгений 24.11: «нам нужно, чтобы заказчик сам быстро и максимально точно делал заказ,
 * и ему предлагалась нужная цена по тарифу перевозчика»). Карточка вверху блока «1. Груз»: наводящие вопросы → машина и цена →
 * «Подставить в заявку» заполняет поля формы (вес, места, объём, упаковка, кузов, погрузка, температура). Поля формы не переписываются. */
/* Реестр функций заявки (core/order-features) может быть не подключён — обращаемся через globalThis. */
const vapOfe=n=>(typeof globalThis!=='undefined'&&typeof globalThis[n]==='function')?globalThis[n]:null;
if(vapOfe('orderFeatureRegister')) vapOfe('orderFeatureRegister')({ id:'vehicle_autopick', label:'Подбор машины по грузу (заказчик)',
  hint:'заказчику — наводящие вопросы о грузе, подобранная машина и цена по тарифу перевозчика' });
const vapUi={ answers:[], open:false, result:null, cargo:null };
function vapUiOn(){ const on=vapOfe('orderFeatureOn'), list=vapOfe('orderFeatureList'); return !on||!list||!list().some(f=>f.id==='vehicle_autopick')||on('vehicle_autopick'); }
function vapUiEsc(s){ return typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function vapUiPrice(cls, cargo){
  if(typeof buildCustomerDraftFromForm!=='function'||typeof suggestCustomerOrderPrice!=='function') return null;
  try{
    const draft=Object.assign(buildCustomerDraftFromForm(), vapOrderFields(cls, cargo));
    const s=suggestCustomerOrderPrice(draft);
    if(!s||s.tariffMissing||!(s.cash>0)) return null;
    return s;
  }catch(_){ return null; }
}
function vapUiHtml(){
  if(!vapUi.open) return `<button type="button" class="secondary vap-open" id="vap-open">Не знаете вес и какая машина нужна? Ответьте на 3–4 вопроса</button>`;
  const nx=vapQuestionNext(vapUi.answers);
  const back=vapUi.answers.length?`<button type="button" class="vap-link" id="vap-back">← Назад</button>`:'';
  if(nx){
    return `<div class="vap-q">${vapUiEsc(nx.q)}</div><div class="vap-opts">${nx.options.map((o,i)=>`<button type="button" class="vap-opt" data-vap-q="${vapUiEsc(nx.id)}" data-vap-a="${vapUiEsc(o.id)}" data-vap-i="${i}">${vapUiEsc(o.label)}</button>`).join('')}</div>
      <div class="vap-foot">${back}<button type="button" class="vap-link" id="vap-close">Закрыть</button></div>`;
  }
  const g=vapUi.cargo=vapCargoFromAnswers(vapUi.answers);
  const r=vapUi.result=vapPick(g);
  const cls=r.best||(r.split&&r.split.cls);
  if(!cls) return `<div class="vap-q">${vapUiEsc(r.error||'Не получилось подобрать машину — опишите груз в полях ниже')}</div><div class="vap-foot">${back}<button type="button" class="vap-link" id="vap-close">Закрыть</button></div>`;
  const price=vapUiPrice(cls, g);
  const n=r.split?r.split.count:1;
  const tons=g.weightKg>=1000?(g.weightKg/1000).toFixed(1).replace('.',',')+' т':g.weightKg+' кг';
  return `<div class="vap-res">
      <div class="vap-res-main">${n>1?n+' × ':''}${vapUiEsc(cls.label)}</div>
      <div class="vap-res-sub">Груз: ~${tons}${g.pallets&&vapEuroPallets(g.pallets)?', '+Math.ceil(vapEuroPallets(g.pallets))+' паллет':''}${g.volumeM3?', ~'+String(g.volumeM3).replace('.',',')+' м³':''}</div>
      <div class="vap-res-price">${price?`Стоимость по тарифу перевозчика: от ${typeof fmt==='function'?fmt(price.cash*n):Math.round(price.cash*n)} ₽`:'Стоимость рассчитаем после адресов и даты'}</div>
      ${r.warnings.map(w=>`<div class="vap-warn">${vapUiEsc(w)}</div>`).join('')}
    </div>
    <div class="vap-foot"><button type="button" class="primary vap-apply" id="vap-apply">Подставить в заявку</button>${back}<button type="button" class="vap-link" id="vap-close">Закрыть</button></div>`;
}
function vapUiSet(id, v){ const el=document.getElementById(id); if(!el||v==null||v==='') return; el.value=String(v); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); }
function vapUiApply(){
  const r=vapUi.result, g=vapUi.cargo; const cls=r&&(r.best||(r.split&&r.split.cls)); if(!cls) return;
  const f=vapOrderFields(cls, g);
  if(f.cargoWeightKg){ vapUiSet('cust-weight-unit','kg'); vapUiSet('cust-weight-value', f.cargoWeightKg); }
  if(f.cargoPlaces) vapUiSet('cust-cargo-places', f.cargoPlaces);
  if(f.cargoVolumeM3&&!f.cargoPlaces) vapUiSet('cust-cargo-volume', String(f.cargoVolumeM3).replace('.',','));
  vapUiSet('cust-cargo-packaging', f.cargoPackaging);
  document.querySelectorAll('#cust-vehicle-types [data-vtype]').forEach(cb=>{
    const on=f.vehicleTypeIds.includes(cb.dataset.vtype);
    if(cb.checked!==on){ cb.checked=on; cb.dispatchEvent(new Event('change',{bubbles:true})); }
  });
  (f.loadingMethods||[]).forEach(id=>{ if(typeof setCustomerLoadMethod==='function') setCustomerLoadMethod(id, true); });
  (f.unloadingMethods||[]).forEach(id=>{ const el=document.querySelector(`#cust-unload-methods [data-unload="${id}"]`); if(el&&!el.checked){ el.checked=true; el.dispatchEvent(new Event('change',{bubbles:true})); } });
  if(f.cargoTempFromC!=null){ const t=document.getElementById('cust-cargo-temp'); if(t&&!t.checked){ t.checked=true; t.dispatchEvent(new Event('change',{bubbles:true})); } vapUiSet('cust-cargo-temp-from', f.cargoTempFromC); vapUiSet('cust-cargo-temp-to', f.cargoTempToC); }
  if(typeof state!=='undefined'&&state) state.custVehicleAutopick=f.vehicleAutopick;
  if(typeof updateCustomerPricePreview==='function') updateCustomerPricePreview();
  vapUi.open=false; vapUiPaint();
  const box=document.getElementById('vap-cust'); if(box){ const ok=document.createElement('div'); ok.className='vap-done'; ok.textContent=`Подставлено: ${cls.label}. Проверьте поля ниже.`; box.appendChild(ok); }
}
function vapUiPaint(){ const box=document.getElementById('vap-cust'); if(box) box.innerHTML=vapUiHtml(); }
function vapUiMount(){
  const body=document.querySelector('[data-cust-step="cargo"].cust-form-block .cust-form-block-body');
  if(!body||document.getElementById('vap-cust')||!vapUiOn()) return;
  const box=document.createElement('div'); box.id='vap-cust'; box.className='vap-cust';
  body.prepend(box); vapUiPaint();
  box.addEventListener('click', e=>{
    const t=e.target.closest('button'); if(!t) return;
    if(t.id==='vap-open'){ vapUi.open=true; vapUi.answers=[]; }
    else if(t.id==='vap-close'){ vapUi.open=false; }
    else if(t.id==='vap-back'){ vapUi.answers.pop(); }
    else if(t.id==='vap-apply'){ return vapUiApply(); }
    else if(t.dataset.vapQ){ vapUi.answers.push({ q:t.dataset.vapQ, a:t.dataset.vapA }); }
    else return;
    vapUiPaint();
  });
}
if(typeof document!=='undefined'&&typeof MutationObserver!=='undefined'){
  const start=()=>{ vapUiMount(); new MutationObserver(vapUiMount).observe(document.body,{childList:true,subtree:true}); };
  if(document.body) start(); else document.addEventListener('DOMContentLoaded', start);
}
