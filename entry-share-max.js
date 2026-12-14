/* №18 (Евгений 16.11): в окне «Приглашение водителя» — второй путь «Через MAX»: ссылка и QR бота АРМАДЫ.
   Водитель пишет боту, делится номером — бот сам присылает ему ссылку «Задать PIN». */
const MAX_DRIVER_BOT_URL='https://max.ru/id7802655283_1_bot';
function shareSheetMaxBlock(sheet, opts){
  if(!sheet) return;
  let box=document.getElementById('share-max-block');
  const show=opts&&opts.kind==='driverInvite';
  if(!show){ if(box) box.hidden=true; return; }
  if(!box){
    box=document.createElement('div');
    box.id='share-max-block';
    box.className='share-max-block';
    box.innerHTML=`<h4 style="margin:14px 0 6px">Через MAX</h4>
      <p class="muted" style="margin:0 0 8px">Водитель открывает бота АРМАДЫ в MAX, нажимает «Поделиться номером» — бот сам пришлёт ему ссылку «Задать PIN». QR можно повесить в диспетчерской.</p>
      <div id="share-max-qr" class="share-qr-wrap"></div>
      <div class="share-sheet-actions">
        <a class="secondary" id="share-max-open" href="${MAX_DRIVER_BOT_URL}" target="_blank" rel="noopener">Открыть бота</a>
        <button type="button" class="secondary" id="share-max-copy">Скопировать ссылку на бота</button>
      </div>`;
    const panel=sheet.querySelector('.share-sheet-panel');
    const closeBtn=document.getElementById('share-sheet-close');
    if(panel) panel.insertBefore(box, closeBtn&&closeBtn.parentNode===panel?closeBtn:null);
    const copy=document.getElementById('share-max-copy');
    if(copy) copy.onclick=()=>copyShareText(MAX_DRIVER_BOT_URL, 'Ссылка на бота скопирована');
  }
  box.hidden=false;
  if(typeof renderQrInto==='function') renderQrInto(document.getElementById('share-max-qr'), MAX_DRIVER_BOT_URL, 160);
}
