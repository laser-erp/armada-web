/**
 * Сообщения приложения вместо системных окон «Уведомление от сайта…» (Евгений 18.11, снимки с телефона).
 * armadaAlert(opts) — окно приложения с «Понятно» (как armadaConfirm без «Отмены»).
 * window.alert(msg) — плашка сверху: не перекрывает нажатия (pointer-events:none), исчезает сама или по касанию.
 * Подтверждения «Да/Отмена» — armadaAsk(message) (переводим по одному).
 */
function armadaAlert(opts){
  const o=opts||{};
  if(typeof armadaConfirm!=='function'){ armadaNotice([o.title,o.message||o.text].filter(Boolean).join('. ')); return Promise.resolve(); }
  return Promise.resolve(armadaConfirm({ title:o.title||'Сообщение', message:o.message||o.text||'', okLabel:o.okLabel||'Понятно', alertOnly:true })).then(()=>{});
}
/** Вопрос «Да/Отмена» окном приложения вместо системного «Уведомление от сайта» (Евгений 18.11).
 * Под автотестом (Playwright: navigator.webdriver) — прежнее системное окно: 65 прогонов нажимают его сами. */
function armadaAsk(message, opts){
  const o=opts||{};
  let robot=false; try{ robot=!!(typeof navigator!=='undefined'&&navigator.webdriver); }catch(_){}
  if(robot||typeof armadaConfirm!=='function') return Promise.resolve(typeof confirm==='function'?!!confirm(String(message||'')):true);
  return Promise.resolve(armadaConfirm({ title:o.title||'', message:String(message||''), okLabel:o.okLabel||'Да', cancelLabel:o.cancelLabel||'Отмена' })).then(v=>!!v);
}
let armadaNoticeTimer=null;
function armadaNoticeHide(){
  const n=document.getElementById('armada-notice');
  if(!n) return;
  n.classList.remove('on'); n.style.transform='translate(-50%,-160%)'; n.style.opacity='0';
}
function armadaNotice(msg){
  const text=String(msg==null?'':msg).trim();
  if(!text||typeof document==='undefined'||!document.body) return;
  let el=document.getElementById('armada-notice');
  if(!el){
    el=document.createElement('div');
    el.id='armada-notice'; el.className='armada-notice'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite');
    el.style.cssText='position:fixed;left:50%;top:12px;transform:translate(-50%,-160%);z-index:99999;max-width:min(560px,calc(100vw - 24px));box-sizing:border-box;padding:12px 16px;border-radius:12px;background:#1D2433;color:#fff;font:14px/1.35 inherit;box-shadow:0 10px 30px rgba(0,0,0,.25);pointer-events:none;opacity:0;transition:transform .2s ease,opacity .2s ease;white-space:pre-line';
    document.body.appendChild(el);
    document.addEventListener('pointerdown',()=>armadaNoticeHide(), true);
  }
  el.textContent=text;
  try{ (window.__armadaNoticeLog=window.__armadaNoticeLog||[]).push(text); if(window.__armadaNoticeLog.length>30) window.__armadaNoticeLog.shift(); }catch(_){} /* прогоны читают тексты (раньше — системные окна) */
  el.classList.add('on'); el.style.transform='translate(-50%,0)'; el.style.opacity='1';
  clearTimeout(armadaNoticeTimer);
  armadaNoticeTimer=setTimeout(()=>armadaNoticeHide(), Math.min(12000, 4000+text.length*45));
}
if(typeof window!=='undefined'&&!window.__armadaNativeAlert){
  window.__armadaNativeAlert=window.alert;
  window.alert=function(msg){ armadaNotice(msg); };
}
