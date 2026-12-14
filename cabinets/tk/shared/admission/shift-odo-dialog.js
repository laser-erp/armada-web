/* Окно «Одометр на стоянке» для автозакрытой смены (вместо window.prompt). 10.11: запрос мог не уйти из-за исключения до отправки — теперь ошибка видна в окне. */
function shiftOdoDialogEnsureOverlay(){
  let el=$('shift-odo-dialog-overlay');
  if(el) return el;
  document.body.insertAdjacentHTML('beforeend', `<div id="shift-odo-dialog-overlay" class="armada-confirm-overlay" hidden>
    <div class="armada-confirm-panel" role="dialog" aria-modal="true" aria-labelledby="shift-odo-dialog-title">
      <h2 class="armada-confirm-title" id="shift-odo-dialog-title">Одометр на стоянке</h2>
      <p class="armada-confirm-message" id="shift-odo-dialog-hint">Смена закрыта автоматически. Внесите показание одометра на стоянке, км.</p>
      <label class="armada-prompt-reason-label" for="shift-odo-dialog-input">Одометр, км</label>
      <input id="shift-odo-dialog-input" class="armada-prompt-reason-input" type="text" inputmode="numeric" autocomplete="off">
      <p class="hint warn" id="shift-odo-dialog-error" role="alert" hidden></p>
      <div class="armada-confirm-actions" style="margin-top:12px">
        <button type="button" class="secondary" id="shift-odo-dialog-cancel">Отмена</button>
        <button type="button" class="primary" id="shift-odo-dialog-ok">Сохранить</button>
      </div>
    </div>
  </div>`);
  return $('shift-odo-dialog-overlay');
}
/** Открыть окно; save(value) → {ok, message}. Окно закрывается только после ok или «Отмена». */
function openShiftOdoDialog(opts){
  const o=opts||{};
  const overlay=shiftOdoDialogEnsureOverlay();
  const input=$('shift-odo-dialog-input');
  const err=$('shift-odo-dialog-error');
  const okBtn=$('shift-odo-dialog-ok');
  const cancelBtn=$('shift-odo-dialog-cancel');
  const hint=$('shift-odo-dialog-hint');
  if(hint&&o.hint) hint.textContent=o.hint;
  input.value='';
  err.hidden=true; err.textContent='';
  okBtn.disabled=false;
  overlay.hidden=false;
  document.body.classList.add('armada-confirm-open');
  return new Promise(resolve=>{
    function onKey(e){
      if(e.key==='Escape'){ e.preventDefault(); close(false); }
      else if(e.key==='Enter'&&document.activeElement===input){ e.preventDefault(); onOk(); }
    }
    const showErr=m=>{ err.textContent=String(m||'Не сохранилось'); err.hidden=false; };
    const close=v=>{
      okBtn.onclick=null; cancelBtn.onclick=null; overlay.onclick=null;
      document.removeEventListener('keydown', onKey);
      overlay.hidden=true; document.body.classList.remove('armada-confirm-open');
      resolve(v);
    };
    async function onOk(){
      const val=+String(input.value||'').replace(/\s/g,'').replace(',','.');
      if(!String(input.value||'').trim()||!Number.isFinite(val)){ showErr('Введите число'); return; }
      okBtn.disabled=true; err.hidden=true;
      let r;
      try{ r=await o.save(val); }
      catch(e){ r={ok:false, message:'Ошибка: '+String((e&&e.message)||e)}; try{ console.warn('shift-odo-save', e); }catch(_){} }
      okBtn.disabled=false;
      if(r&&r.ok){ close(true); return; }
      showErr((r&&r.message)||'Не сохранилось');
    }
    okBtn.onclick=onOk;
    cancelBtn.onclick=()=>close(false);
    overlay.onclick=e=>{ if(e.target===overlay) close(false); };
    document.addEventListener('keydown', onKey);
    setTimeout(()=>{ try{ input.focus(); }catch(_){} }, 0);
  });
}
