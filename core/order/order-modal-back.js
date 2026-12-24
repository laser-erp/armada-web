/* 25.12: «Назад» в модалке карточки заказа. Кнопка «← Назад» страницы под модалкой не нажимается (шапка модалки
   её перекрывает) — клик по шапке модалки (заголовок/стрелка ←) закрывает модалку, как «назад» к карточкам. */
(function(){
  if(typeof document==='undefined'||window.__otaModalBackBound) return;
  window.__otaModalBackBound=true;
  document.addEventListener('click', function(e){
    const t=e.target;
    const head=t&&t.closest&&t.closest('.ota-modal-head');
    if(!head) return;
    if(t.closest('.ota-modal-close')) return;
    const ov=head.closest('.ota-modal-overlay');
    if(ov) ov.hidden=true;
  }, true);
})();
