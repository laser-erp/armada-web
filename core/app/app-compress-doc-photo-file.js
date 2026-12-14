/* Общий код приложения (app.js): compressDocPhotoFile, docPhotoOrNull, adminDocImageOrNull … — перенесено из app.js без изменений, фаза 7.4. */
function compressDocPhotoFile(file, maxKb){
  const limit=maxKb||DOC_PHOTO_MAX_KB;
  return new Promise(resolve=>{
    if(!file||!(file.type||'').startsWith('image/')){ resolve(null); return; }
    const reader=new FileReader();
    reader.onload=()=>{
      const img=new Image();
      img.onload=()=>{
        let w=img.width, h=img.height;
        const maxSide=DOC_PHOTO_MAX_SIDE;
        if(w>maxSide||h>maxSide){
          if(w>=h){ h=Math.round(h*maxSide/w); w=maxSide; }
          else { w=Math.round(w*maxSide/h); h=maxSide; }
        }
        const canvas=document.createElement('canvas');
        canvas.width=w; canvas.height=h;
        const ctx=canvas.getContext('2d');
        if(!ctx){ resolve(null); return; }
        ctx.drawImage(img,0,0,w,h);
        let quality=0.88;
        let dataUrl=canvas.toDataURL('image/jpeg', quality);
        const maxBytes=limit*1024*1.37;
        while(dataUrl.length>maxBytes&&quality>0.32){
          quality-=0.07;
          dataUrl=canvas.toDataURL('image/jpeg', quality);
        }
        if(dataUrl.length>maxBytes){
          alert(`Не удалось сжать до ${limit} КБ — сделайте кадр ближе или обрежьте фото`);
          resolve(null);
          return;
        }
        resolve(dataUrl);
      };
      img.onerror=()=>resolve(null);
      img.src=String(reader.result||'');
    };
    reader.onerror=()=>resolve(null);
    reader.readAsDataURL(file);
  });
}
function docPhotoOrNull(v){
  const s=v!=null?String(v):'';
  if(s.startsWith('data:image/')) return s;
  if(/^https?:\/\//i.test(s)) return s;
  if(s.startsWith('/api/files/')) return s;
  return null;
}
function adminDocImageOrNull(v){
  return docPhotoOrNull(v);
}
function closeDocPhotoPreview(){
  const overlay=$('doc-photo-overlay');
  if(overlay) overlay.classList.remove('show');
  document.body.classList.remove('doc-photo-open');
}
function docPhotoOverlayKey(e){
  if(e.key==='Escape') closeDocPhotoPreview();
}
function ensureDocPhotoOverlay(){
  let overlay=$('doc-photo-overlay');
  if(overlay) return overlay;
  overlay=document.createElement('div');
  overlay.id='doc-photo-overlay';
  overlay.className='doc-photo-overlay';
  overlay.innerHTML=`<div class="doc-photo-overlay__panel" role="dialog" aria-modal="true" aria-label="Просмотр документа">
    <header class="doc-photo-overlay__head">
      <span id="doc-photo-overlay-title"></span>
      <button type="button" class="icon-btn" id="doc-photo-overlay-close" aria-label="Закрыть">×</button>
    </header>
    <div class="doc-photo-overlay__body">
      <img id="doc-photo-overlay-img" alt="" />
    </div>
  </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', ev=>{
    if(ev.target===overlay) closeDocPhotoPreview();
  });
  $('doc-photo-overlay-close').onclick=()=>closeDocPhotoPreview();
  document.addEventListener('keydown', docPhotoOverlayKey);
  return overlay;
}
function openDocPhotoPreview(src, label){
  if(!docPhotoOrNull(src)) return;
  const overlay=ensureDocPhotoOverlay();
  const title=$('doc-photo-overlay-title');
  const img=$('doc-photo-overlay-img');
  if(title) title.textContent=label||'Документ';
  if(img){ img.src=src; img.alt=label||'Документ'; }
  overlay.classList.add('show');
  document.body.classList.add('doc-photo-open');
}
function wireDocPhotoPreview(){
  if(wireDocPhotoPreview._done) return;
  wireDocPhotoPreview._done=true;
  document.addEventListener('click', e=>{
    const btn=e.target.closest('[data-doc-photo-view]');
    if(!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const img=btn.querySelector('img');
    const src=img&&(img.currentSrc||img.src);
    if(!src) return;
    openDocPhotoPreview(src, btn.title||btn.getAttribute('aria-label')||(img&&img.alt)||'Документ');
  }, true);
}
