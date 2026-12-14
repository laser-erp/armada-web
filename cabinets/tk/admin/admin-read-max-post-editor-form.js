/* Кабинет ТК (admin): readMaxPostEditorForm, ensureMaxPostQueue, upsertMaxPostInQueue … — перенесено из admin.js без изменений, фаза 7.4. */
function readMaxPostEditorForm(){
  const id=(($('max-post-edit-id')||{}).value||'').trim();
  const title=(($('max-post-title')||{}).value||'').trim().slice(0,120);
  const text=(($('max-post-text')||{}).value||'').trim().slice(0,4000);
  const whenRaw=(($('max-post-when')||{}).value||'').trim();
  let scheduledAt='';
  if(whenRaw){
    const d=new Date(whenRaw);
    if(Number.isNaN(d.getTime())) throw new Error('Некорректная дата отложения');
    scheduledAt=d.toISOString();
  }
  return { id, title, text, scheduledAt };
}
function ensureMaxPostQueue(){
  if(typeof migrateMarketingMax==='function') migrateMarketingMax();
  if(!state.marketingMax) state.marketingMax={ bot:{ token:'', chatId:'', enabled:false }, queue:[] };
  if(!Array.isArray(state.marketingMax.queue)) state.marketingMax.queue=[];
  return state.marketingMax.queue;
}
function upsertMaxPostInQueue({id, title, text, status, scheduledAt}){
  const queue=ensureMaxPostQueue();
  const now=new Date().toISOString();
  let item=id?queue.find(p=>p&&p.id===id):null;
  if(!item){
    item={
      id:typeof uuid==='function'?uuid():('maxp_'+Date.now()),
      createdAt:now
    };
    queue.unshift(item);
  }
  item.title=title||item.title||'Пост';
  item.text=text;
  item.status=status;
  item.scheduledAt=scheduledAt||'';
  item.error='';
  item.updatedAt=now;
  return item;
}
function loadMaxPostIntoEditor(postId){
  const queue=ensureMaxPostQueue();
  const item=queue.find(p=>p&&p.id===postId);
  if(!item){ setMaxPostEditorStatus('Пост не найден', true); return; }
  if($('max-post-edit-id')) $('max-post-edit-id').value=item.id;
  if($('max-post-title')) $('max-post-title').value=item.title||'';
  if($('max-post-text')) $('max-post-text').value=item.text||'';
  if($('max-post-when')) $('max-post-when').value=maxPostDatetimeLocalValue(item.scheduledAt||'');
  setMaxPostEditorStatus('Редактирование: '+maxPostStatusLabel(item.status));
  const ta=$('max-post-text');
  if(ta&&typeof ta.scrollIntoView==='function') ta.scrollIntoView({ behavior:'smooth', block:'center' });
}
async function saveMaxPostDraft(rerender){
  if(!adminSuperUiActive()){ alert('Доступно только супер-админу'); return; }
  try{
    const form=readMaxPostEditorForm();
    if(!form.text) throw new Error('Введите текст поста');
    const item=upsertMaxPostInQueue({
      id:form.id, title:form.title, text:form.text, status:'draft', scheduledAt:''
    });
    await persistMaxSettingsImmediate();
    setMaxPostEditorStatus('Черновик сохранён');
    if($('max-post-edit-id')) $('max-post-edit-id').value=item.id;
    if(typeof rerender==='function') rerender();
  }catch(e){ setMaxPostEditorStatus(String(e.message||e), true); }
}
async function scheduleMaxPost(rerender){
  if(!adminSuperUiActive()){ alert('Доступно только супер-админу'); return; }
  try{
    const form=readMaxPostEditorForm();
    if(!form.text) throw new Error('Введите текст поста');
    if(!form.scheduledAt) throw new Error('Укажите дату и время отложения');
    if(new Date(form.scheduledAt).getTime()<=Date.now()-60000) throw new Error('Время отложения должно быть в будущем');
    const item=upsertMaxPostInQueue({
      id:form.id, title:form.title, text:form.text, status:'scheduled', scheduledAt:form.scheduledAt
    });
    if(!state.marketingMax.bot.enabled){
      state.marketingMax.bot.enabled=true;
      if($('max-bot-enabled')) $('max-bot-enabled').checked=true;
    }
    await persistMaxSettingsImmediate();
    setMaxPostEditorStatus('Отложено. Включена автопубликация — нажимайте «Опубликовать due-посты» или дождитесь cron.');
    if($('max-post-edit-id')) $('max-post-edit-id').value=item.id;
    if(typeof rerender==='function') rerender();
  }catch(e){ setMaxPostEditorStatus(String(e.message||e), true); }
}
async function publishMaxPostNow(postId, rerender){
  if(!adminSuperUiActive()){ alert('Доступно только супер-админу'); return; }
  if(typeof marketingMaxPublishPost!=='function'){ setMaxPostEditorStatus('API недоступен', true); return; }
  try{
    let id=postId;
    if(!id){
      const form=readMaxPostEditorForm();
      if(!form.text) throw new Error('Введите текст поста');
      const item=upsertMaxPostInQueue({
        id:form.id, title:form.title, text:form.text, status:'draft', scheduledAt:''
      });
      id=item.id;
      await persistMaxSettingsImmediate();
    }else{
      const queue=ensureMaxPostQueue();
      const item=queue.find(p=>p&&p.id===id);
      if(!item) throw new Error('Пост не найден');
      if(!(item.text||'').trim()) throw new Error('Пустой текст');
      item.status='draft';
      item.error='';
      await persistMaxSettingsImmediate();
    }
    const bot=state.marketingMax&&state.marketingMax.bot;
    if(!bot||!bot.token||!bot.chatId) throw new Error('Сначала сохраните токен и chat_id MAX');
    if(!await ensureArmadaApiToken({})) throw new Error('Нет сессии API — перелогиньтесь');
    const queued=ensureMaxPostQueue().find(p=>p&&p.id===id);
    const sendText=String((queued&&queued.text)||'');
    setSocialNotice('Публикация в MAX…', false);
    const r=await marketingMaxPublishPost(id, sendText);
    const queue=ensureMaxPostQueue();
    const item=queue.find(p=>p&&p.id===id);
    if(item){
      item.status='published';
      item.publishedAt=new Date().toISOString();
      item.maxMessageId=r.messageId?String(r.messageId):'';
      item.error='';
      item.updatedAt=item.publishedAt;
      try{ await persistMaxSettingsImmediate(); }catch(_){ /* сервер уже опубликовал */ }
    }
    const okMsg=r.messageId?('Опубликовано в канал · '+r.messageId):(r.already?'Уже был опубликован':'Опубликовано в канал');
    setSocialNotice(okMsg, false);
    clearMaxPostEditorForm();
    if(typeof rerender==='function') rerender();
  }catch(e){
    const msg=String(e.message||e);
    setSocialNotice(msg, true);
    setMaxPostEditorStatus(msg, true);
    alert(msg);
  }
}
async function cancelMaxPost(postId, rerender){
  if(!adminSuperUiActive()) return;
  const queue=ensureMaxPostQueue();
  const item=queue.find(p=>p&&p.id===postId);
  if(!item) return;
  if(item.status==='published'){ setMaxPostEditorStatus('Опубликованный пост из канала не удаляется здесь', true); return; }
  item.status='cancelled';
  item.updatedAt=new Date().toISOString();
  try{
    await persistMaxSettingsImmediate();
    setMaxPostEditorStatus('Пост отменён');
    if(typeof rerender==='function') rerender();
  }catch(e){ setMaxPostEditorStatus(String(e.message||e), true); }
}
function wireMaxPostEditorControls(rerender){
  $('max-post-insert-tpl')&&($('max-post-insert-tpl').onclick=()=>{
    const tid=(($('max-post-template')||{}).value||'');
    const tpl=MAX_POST_TEMPLATES.find(t=>t.id===tid)||MAX_POST_TEMPLATES[0];
    if(!tpl) return;
    if($('max-post-title')) $('max-post-title').value=tpl.title.replace(/^\d+\.\s*/,'');
    if($('max-post-text')) $('max-post-text').value=tpl.text;
    setMaxPostEditorStatus('Шаблон вставлен — можно править и опубликовать');
  });
  $('max-post-clear')&&($('max-post-clear').onclick=()=>{ clearMaxPostEditorForm(); setMaxPostEditorStatus('Форма очищена'); });
  $('max-post-save-draft')&&($('max-post-save-draft').onclick=()=>{ saveMaxPostDraft(rerender); });
  $('max-post-schedule')&&($('max-post-schedule').onclick=()=>{ scheduleMaxPost(rerender); });
  $('max-post-publish')&&($('max-post-publish').onclick=()=>{ publishMaxPostNow(null, rerender); });
  document.querySelectorAll('.max-post-edit').forEach(btn=>{
    btn.onclick=()=>loadMaxPostIntoEditor(btn.getAttribute('data-id'));
  });
  document.querySelectorAll('.max-post-publish-now').forEach(btn=>{
    btn.onclick=()=>publishMaxPostNow(btn.getAttribute('data-id'), rerender);
  });
  document.querySelectorAll('.max-post-cancel').forEach(btn=>{
    btn.onclick=async ()=>{
      if(!(await armadaAsk('Отменить этот пост в очереди?'))) return;
      cancelMaxPost(btn.getAttribute('data-id'), rerender);
    };
  });
}
