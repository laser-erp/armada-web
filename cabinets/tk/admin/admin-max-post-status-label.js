/* Кабинет ТК (admin): maxPostStatusLabel, maxPostDatetimeLocalValue, maxPostQueueListHtml … — перенесено из admin.js без изменений, фаза 7.4. */
function maxPostStatusLabel(st){
  return ({draft:'черновик',scheduled:'ждёт',published:'опубликован',failed:'ошибка',cancelled:'отменён'})[st]||st||'—';
}
function maxPostDatetimeLocalValue(iso){
  if(!iso) return '';
  const d=new Date(iso);
  if(Number.isNaN(d.getTime())) return '';
  const pad=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function maxPostQueueListHtml(queue){
  const q=(queue||[]).slice().sort((a,b)=>{
    const ta=new Date(a.scheduledAt||a.updatedAt||a.createdAt||0).getTime();
    const tb=new Date(b.scheduledAt||b.updatedAt||b.createdAt||0).getTime();
    return tb-ta;
  });
  if(!q.length) return `<p class="hint">Очередь пуста — напишите текст ниже или вставьте шаблон.</p>`;
  return `<div class="max-post-queue" style="display:flex;flex-direction:column;gap:8px;margin-top:8px">${q.map(item=>{
    const st=item.status||'draft';
    const preview=(item.text||'').replace(/\s+/g,' ').trim().slice(0,120);
    const when=st==='scheduled'&&item.scheduledAt
      ?(typeof dateTime==='function'?dateTime(item.scheduledAt):item.scheduledAt)
      :(st==='published'&&item.publishedAt?(typeof dateTime==='function'?dateTime(item.publishedAt):item.publishedAt):'');
    const err=st==='failed'&&item.error?`<div class="hint err-hint">${esc(item.error)}</div>`:'';
    const canEdit=st==='draft'||st==='scheduled'||st==='failed';
    const canPub=st==='draft'||st==='scheduled'||st==='failed';
    const canCancel=st==='draft'||st==='scheduled'||st==='failed';
    return `<div class="card" style="padding:10px;border:1px solid var(--border,#ddd);border-radius:8px" data-max-post-id="${esc(item.id)}">
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between">
        <strong>${esc(item.title||'Пост')}</strong>
        <span class="hint">${esc(maxPostStatusLabel(st))}${when?(' · '+esc(when)):''}</span>
      </div>
      <div class="hint" style="margin-top:4px">${esc(preview)}${(item.text||'').length>120?'…':''}</div>
      ${err}
      <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">
        ${canEdit?`<button type="button" class="secondary max-post-edit" data-id="${esc(item.id)}" style="width:auto;padding:6px 10px">Править</button>`:''}
        ${canPub?`<button type="button" class="primary max-post-publish-now" data-id="${esc(item.id)}" style="width:auto;padding:6px 10px">В канал сейчас</button>`:''}
        ${canCancel?`<button type="button" class="secondary max-post-cancel" data-id="${esc(item.id)}" style="width:auto;padding:6px 10px">Отменить</button>`:''}
      </div>
    </div>`;
  }).join('')}</div>`;
}
function marketingMaxPostsPanelHtml(){
  if(typeof migrateMarketingMax==='function') migrateMarketingMax();
  const mm=state.marketingMax||{ bot:{ token:'', chatId:'', enabled:false }, queue:[] };
  const ready=!!(mm.bot&&mm.bot.token&&mm.bot.chatId);
  const q=Array.isArray(mm.queue)?mm.queue:[];
  const pending=q.filter(p=>p&&(p.status==='draft'||p.status==='scheduled')).length;
  const due=q.filter(p=>p&&p.status==='scheduled'&&p.scheduledAt&&new Date(p.scheduledAt).getTime()<=Date.now()).length;
  const tplOpts=MAX_POST_TEMPLATES.map(t=>`<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('');
  return `
    <section class="form-section" id="marketing-max-section">
      <h2 class="form-section-title">MAX — посты</h2>
      <p class="hint">${ready
        ?`Канал подключён${mm.bot.enabled?' · автопубликация вкл.':''}`
        :`Токен или chat_id не видны — проверьте вкладку <strong>Настройки</strong>. Текст можно писать здесь.`}</p>
      <p class="hint">Не пишите про ГАЗ и «витрину аренды». В постах — польза app.armada.sx.</p>
      <label>Шаблон</label>
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
        <select id="max-post-template" style="flex:1;min-width:180px">${tplOpts}</select>
        <button type="button" class="secondary" id="max-post-insert-tpl" style="width:auto">Вставить шаблон</button>
      </div>
      <label style="margin-top:8px">Заголовок (для списка)</label>
      <input id="max-post-title" maxlength="120" placeholder="Например: Документы" style="width:100%" />
      <label style="margin-top:8px">Текст поста</label>
      <textarea id="max-post-text" rows="10" maxlength="4000" placeholder="Текст для канала MAX…" style="width:100%;font-family:inherit"></textarea>
      <input type="hidden" id="max-post-edit-id" value="" />
      <label style="margin-top:8px">Отложить на</label>
      <input id="max-post-when" type="datetime-local" style="width:100%;max-width:280px" />
      <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap">
        <button type="button" class="secondary" id="max-post-save-draft" style="width:auto">Черновик</button>
        <button type="button" class="secondary" id="max-post-schedule" style="width:auto">Отложить</button>
        <button type="button" class="primary" id="max-post-publish" style="width:auto">В канал сейчас</button>
        <button type="button" class="secondary" id="max-post-clear" style="width:auto">Очистить</button>
        ${due?`<button type="button" class="secondary" id="max-bot-tick" style="width:auto">Отправить отложенные (${due})</button>`:''}
      </div>
      <p class="hint max-status-banner" id="max-post-editor-status" role="status" aria-live="polite"></p>
      <h3 class="form-section-title" style="margin-top:16px;font-size:1.05rem">Очередь${pending?` · ${pending}`:''}</h3>
      ${maxPostQueueListHtml(q)}
    </section>`;
}
