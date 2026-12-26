/* Общий код приложения (app.js): dateTime, orderDayLabel, orderDayLabelSuffix … — перенесено из app.js без изменений, фаза 7.4. */
function dateTime(d){ return new Date(d).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}); }
function dayOnly(d){
  if(!d) return '';
  return new Date(d).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'});
}

/** ISO-дата (YYYY-MM-DD) по Москве: строка-дата как есть, метка времени — по МСК. */
function docDayIso(v){
  const s=String(v||'').trim();
  if(!s) return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if(/^\d{4}-\d{2}-\d{2}T/.test(s)){
    const d=new Date(s);
    return Number.isFinite(d.getTime())?new Date(d.getTime()+180*60000).toISOString().slice(0,10):'';
  }
  const m=s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if(m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  return '';
}
/** Дата заявки для счёта: дата заказа/подачи, иначе дата создания заявки. */
function orderInvoiceDateIso(o){
  return docDayIso(o&&o.date)||docDayIso(o&&o.vehicleAt)||docDayIso(o&&o.createdAt);
}
/** Дата окончания перевозки для акта: закрытие, факт выгрузки, последний факт рейса; createdAt — крайний случай. */
function orderActDateIso(o){
  if(!o) return '';
  const pts=Array.isArray(o.routePoints)?o.routePoints:[];
  let lastPoint='';
  pts.forEach(p=>{ if(p&&!p.cancelledAt){ const d=docDayIso(p.doneAt); if(d&&d>lastPoint) lastPoint=d; } });
  const seq=[o.closedAt,o.unloadedAt,o.unloadAt,o.finishAt,o.endAt,lastPoint,o.loadedAt,o.arrivedAt,o.departAt,o.createdAt];
  for(const v of seq){ const d=docDayIso(v); if(d) return d; }
  return '';
}
/** ISO-дата → ДД.ММ.ГГГГ для печати. */
function orderDocDateRu(v){
  const iso=docDayIso(v);
  return iso?iso.split('-').reverse().join('.'):'';
}
/** Номер рейса за день (Евгений 23.11; 1 — без подписи в UI). Считает программа: core/order-trip-no. */
function orderDayLabel(n){
  const d=+(n??0);
  if(!Number.isFinite(d)||d<2) return '';
  return `рейс ${d} за день`;
}
function orderDayLabelSuffix(n){
  const lbl=orderDayLabel(n);
  return lbl?` · ${lbl}`:'';
}
function orderDayLabelParen(n){
  const lbl=orderDayLabel(n);
  return lbl?` (${lbl})`:'';
}
/** Только отображение: устаревшие «за день-N» / «(за день-N)» → orderDayLabelSuffix (день 1 — убрать). БД не меняет. */
function normalizeLegacyOrderDayInText(t){
  let s=String(t??'');
  const suffixFor=raw=>{
    const d=+raw;
    if(!Number.isFinite(d)||d<2) return '';
    return orderDayLabelSuffix(d);
  };
  s=s.replace(/\s*\(\s*за\s+день\s*[-–—]?\s*(\d+)\s*\)/gi,(_,raw)=>suffixFor(raw));
  s=s.replace(/\s*[·•]\s*за\s+день\s*[-–—]?\s*(\d+)\b/gi,(_,raw)=>suffixFor(raw));
  s=s.replace(/\(\s*(\d+)\s*[-–—]\s*й\s+день\s+работы\s*\)/gi,(_,raw)=>suffixFor(raw));
  s=s.replace(/\((\d+)-й день работы\)/gi,(_,raw)=>suffixFor(raw));
  s=s.replace(/ {2,}/g,' ');
  return s.trimEnd();
}
function armadaDecodeHtmlEntities(s){
  const t=String(s??'');
  if(!/&(?:#x?[0-9a-f]+|quot|#39|amp|lt|gt);/i.test(t)) return t;
  return t
    .replace(/&quot;/gi,'"')
    .replace(/&#0*39;/g,"'")
    .replace(/&amp;/g,'&')
    .replace(/&lt;/g,'<')
    .replace(/&gt;/g,'>');
}
function esc(s){ return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'); }
function escDisplay(s){ return esc(armadaDecodeHtmlEntities(s)); }
function armadaConfirmEnsureOverlay(){
  let el=$('armada-confirm-overlay');
  if(el) return el;
  document.body.insertAdjacentHTML('beforeend', `<div id="armada-confirm-overlay" class="armada-confirm-overlay" hidden>
    <div class="armada-confirm-panel" role="dialog" aria-modal="true" aria-labelledby="armada-confirm-title">
      <h2 class="armada-confirm-title" id="armada-confirm-title"></h2>
      <p class="armada-confirm-message" id="armada-confirm-message"></p>
      <div class="armada-confirm-actions">
        <button type="button" class="secondary" id="armada-confirm-cancel">Отмена</button>
        <button type="button" class="primary" id="armada-confirm-ok">Выйти</button>
      </div>
    </div>
  </div>`);
  return $('armada-confirm-overlay');
}
/** Русский модальный confirm вместо window.confirm (мобильный en-US OK/Cancel). */
function armadaConfirm(opts){
  try{
    if(globalThis.ARMADA_QA_AUTO_CONFIRM===true) return Promise.resolve(true);
  }catch(_){}
  opts=opts||{};
  const title=String(opts.title||'').trim();
  const message=String(opts.message||opts.text||'').trim();
  const okLabel=String(opts.okLabel||opts.confirmLabel||'Выйти').trim();
  const cancelLabel=String(opts.cancelLabel||'Отмена').trim();
  const overlay=armadaConfirmEnsureOverlay();
  const titleEl=$('armada-confirm-title');
  const msgEl=$('armada-confirm-message');
  const okBtn=$('armada-confirm-ok');
  const cancelBtn=$('armada-confirm-cancel');
  if(titleEl) titleEl.textContent=title||'Подтверждение';
  if(titleEl) titleEl.hidden=!title;
  if(msgEl) msgEl.textContent=message;
  if(okBtn) okBtn.textContent=okLabel;
  if(cancelBtn){ cancelBtn.textContent=cancelLabel; cancelBtn.hidden=!!opts.alertOnly; cancelBtn.style.display=opts.alertOnly?'none':''; } /* armadaAlert — без «Отмены» */
  overlay.hidden=false;
  document.body.classList.add('armada-confirm-open');
  return new Promise(resolve=>{
    const done=v=>{ overlay.hidden=true; document.body.classList.remove('armada-confirm-open'); resolve(!!v); };
    const onOk=()=>{ cleanup(); done(true); };
    const onCancel=()=>{ cleanup(); done(false); };
    const onKey=e=>{ if(e.key==='Escape'){ e.preventDefault(); onCancel(); } };
    function cleanup(){
      if(okBtn) okBtn.onclick=null;
      if(cancelBtn) cancelBtn.onclick=null;
      overlay.onclick=null;
      document.removeEventListener('keydown', onKey);
    }
    if(okBtn) okBtn.onclick=onOk;
    if(cancelBtn) cancelBtn.onclick=onCancel;
    overlay.onclick=e=>{ if(e.target===overlay) onCancel(); };
    document.addEventListener('keydown', onKey);
    setTimeout(()=>{ try{ okBtn&&okBtn.focus(); }catch(_){} }, 0);
  });
}
