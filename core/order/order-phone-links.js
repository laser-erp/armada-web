/* Телефоны в карточке заказа — кликабельные tel:-ссылки (Евгений, 28.12.2026).
   Модуль только добавляет ссылки: кнопка «📞 Позвонить» рядом с телефонным полем карточки (/a)
   и tel:-ссылка для телефонов, выведенных текстом (карточка водителя/клиента).
   Значения полей, сохранение и валидация не меняются. */
function orderPhoneTelHref(raw){
  const d=String(raw==null?'':raw).replace(/\D/g,'');
  if(d.length===11&&d[0]==='8') return 'tel:+7'+d.slice(1);
  if(d.length===11&&d[0]==='7') return 'tel:+'+d;
  if(d.length===10) return 'tel:+7'+d;
  return '';
}
function orderPhoneEsc(s){
  return String(s==null?'':s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function orderPhoneTextLinkHtml(raw, display){
  const href=orderPhoneTelHref(raw);
  const text=String(display==null?raw:display).trim();
  if(!href||!text) return '';
  return `<a class="order-phone-text-link" href="${href}">${orderPhoneEsc(text)}</a>`;
}
function orderPhoneContactLineHtml(name, rawPhone){
  const n=String(name||'').trim();
  const shown=typeof formatPhone==='function'?formatPhone(rawPhone):String(rawPhone||'');
  const link=orderPhoneTextLinkHtml(rawPhone, shown);
  if(n&&link) return `${orderPhoneEsc(n)}, ${link}`;
  if(link) return link;
  if(n) return orderPhoneEsc(n);
  return '';
}
(function(){
  const PHONE_ID_RE=/^d-(contact|loading-contact|unloading-contact|shipper|consignee|driver)-phone$/;
  function isPhoneInput(el){ return !!(el&&el.id&&PHONE_ID_RE.test(el.id)); }
  function phoneInputs(){
    if(typeof document==='undefined') return [];
    return [...document.querySelectorAll('#detail-form input[inputmode="tel"], #detail-form input[type="tel"]')];
  }
  function callLinkOf(input){
    const next=input&&input.nextElementSibling;
    return next&&next.classList&&next.classList.contains('order-phone-call')?next:null;
  }
  function syncInput(input){
    const href=orderPhoneTelHref(input.value);
    let link=callLinkOf(input);
    if(!href){
      if(link&&link.parentNode) link.parentNode.removeChild(link);
      return;
    }
    if(!link){
      link=document.createElement('a');
      link.className='order-phone-call';
      link.textContent='📞 Позвонить';
      link.setAttribute('aria-label','Позвонить по номеру');
      if(input.parentNode) input.parentNode.insertBefore(link, input.nextSibling);
    }
    if(link.getAttribute('href')!==href) link.setAttribute('href', href);
  }
  function syncAll(){ phoneInputs().forEach(syncInput); }
  let scheduled=false;
  function scheduleSync(){
    if(scheduled) return;
    scheduled=true;
    const run=()=>{ scheduled=false; syncAll(); };
    if(typeof requestAnimationFrame==='function') requestAnimationFrame(run);
    else setTimeout(run, 0);
  }
  function onPhoneEvent(e){
    const t=e&&e.target;
    if(isPhoneInput(t)){ syncInput(t); return; }
    if(e&&e.type==='change') scheduleSync();
  }
  window.orderPhoneLinksInit=function(){
    if(typeof document==='undefined'||window.__orderPhoneLinksInit) return;
    window.__orderPhoneLinksInit=true;
    document.addEventListener('input', onPhoneEvent, false);
    document.addEventListener('change', onPhoneEvent, false);
    const form=document.getElementById('detail-form');
    if(form&&typeof MutationObserver==='function'){
      new MutationObserver(scheduleSync).observe(form,{childList:true,subtree:true});
    }
    syncAll();
  };
  window.orderPhoneLinksRefresh=function(){ syncAll(); };
})();
