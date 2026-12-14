/* Вторая половина cabinets/tk/admin/admin-max-post-status-label.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ admin-max-post-status-label.js. */
function marketingSocialSettingsPanelHtml(){
  if(typeof migrateMarketingMax==='function') migrateMarketingMax();
  if(typeof migrateMarketingSocial==='function') migrateMarketingSocial();
  const mm=state.marketingMax||{ bot:{ token:'', chatId:'', enabled:false }, queue:[] };
  const ms=state.marketingSocial||{ telegramChannelUrl:'', vkGroupUrl:'' };
  const maxTok=mm.bot&&mm.bot.token?String(mm.bot.token):'';
  const maxChat=mm.bot&&mm.bot.chatId?String(mm.bot.chatId):'';
  const maxTokStoredErr=maxBotTokenFieldError(maxTok);
  const maxTokMask=maxTok&&typeof isPlausibleMaxBotToken==='function'&&isPlausibleMaxBotToken(maxTok)?('****'+maxTok.slice(-4)):(maxTok?'битый':'не задан');
  return `
    <section class="form-section" id="marketing-settings-section">
      <h2 class="form-section-title">Настройки</h2>
      <p class="hint">Подключение каналов. Пошагово MAX: <a href="/plans/marketing/MAX_PODKLUCHENIE.md" target="_blank" rel="noopener">инструкция</a>.</p>

      <h3 class="form-section-title" style="margin-top:12px;font-size:1rem">MAX — бот</h3>
      <label>Токен бота</label>
      <input id="max-bot-token" type="text" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="AAH… с dev.max.ru" style="width:100%;font-family:monospace;font-size:.85rem" />
      <p class="hint" id="max-bot-token-hint">На сервере: токен ${esc(maxTokMask)} · chat_id ${esc(maxChat||'не задан')}</p>
      ${maxTokStoredErr?`<p class="hint err-hint">${esc(maxTokStoredErr)}</p>`:''}
      <label>chat_id канала</label>
      <input id="max-bot-chat-id" inputmode="text" placeholder="из «Найти chat_id»" value="${esc(maxChat)}" style="width:100%;font-family:monospace" />
      <label class="check" style="margin-top:8px"><input type="checkbox" id="max-bot-enabled" ${mm.bot&&mm.bot.enabled?'checked':''}/> Автопубликация отложенных</label>
      <p class="hint max-status-banner" id="max-bot-status" role="status" aria-live="polite"></p>
      <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">
        <button type="button" class="primary" id="max-bot-save" style="width:auto">Сохранить MAX</button>
        <button type="button" class="secondary" id="max-bot-discover" style="width:auto">Найти chat_id</button>
        <button type="button" class="secondary" id="max-bot-test" style="width:auto">Проверить связь</button>
      </div>

      <h3 class="form-section-title" style="margin-top:18px;font-size:1rem">Telegram</h3>
      <label>Ссылка на канал</label>
      <input id="social-tg-url" type="url" placeholder="https://t.me/…" value="${esc(ms.telegramChannelUrl||'')}" style="width:100%" />
      <div class="row" style="margin-top:8px;gap:8px">
        <button type="button" class="secondary" id="social-tg-save" style="width:auto">Сохранить TG</button>
      </div>
      <p class="hint" id="social-tg-status"></p>

      <h3 class="form-section-title" style="margin-top:14px;font-size:1rem">ВКонтакте</h3>
      <label>Ссылка на группу</label>
      <input id="social-vk-url" type="url" placeholder="https://vk.com/…" value="${esc(ms.vkGroupUrl||'')}" style="width:100%" />
      <div class="row" style="margin-top:8px;gap:8px">
        <button type="button" class="secondary" id="social-vk-save" style="width:auto">Сохранить VK</button>
      </div>
      <p class="hint" id="social-vk-status"></p>
    </section>`;
}
/** @deprecated use marketingMaxPostsPanelHtml / marketingSocialSettingsPanelHtml */
function marketingMaxPanelHtml(){
  return marketingMaxPostsPanelHtml();
}
function setMaxBotStatus(msg,isErr){
  const el=$('max-bot-status');
  if(!el) return;
  el.textContent=msg||'';
  el.className='hint max-status-banner'+(isErr?' err-hint':' ok');
}
async function saveMaxBotSettingsFromForm(rerender){
  if(!adminSuperUiActive()){ alert('Доступно только супер-админу'); return false; }
  if(typeof migrateMarketingMax==='function') migrateMarketingMax();
  if(!state.marketingMax||!state.marketingMax.bot){
    state.marketingMax={ bot:{ token:'', chatId:'', enabled:false }, queue:[] };
  }
  const tokInput=normalizeMaxBotTokenInput(($('max-bot-token')||{}).value||'');
  const chatRaw=(($('max-bot-chat-id')||{}).value||'');
  const chatId=normalizeMaxChatIdInput(chatRaw);
  const storedTok=String(state.marketingMax.bot.token||'');
  const storedChat=String(state.marketingMax.bot.chatId||'');
  const tok=tokInput||storedTok;
  if(tokInput){
    const tokErr=maxBotTokenFieldError(tokInput);
    if(tokErr){ setMaxBotStatus(tokErr, true); alert(tokErr); return false; }
  } else if(maxBotTokenFieldError(storedTok)||!storedTok){
    const msg='Вставьте access_token бота в поле «Токен» (с dev.max.ru). Без токена сохранить нельзя.';
    setMaxBotStatus(msg, true); alert(msg); return false;
  }
  if(chatRaw.trim()){
    const chatErr=maxChatIdFieldError(chatRaw, {required:true});
    if(chatErr){ setMaxBotStatus(chatErr, true); alert(chatErr); return false; }
  }
  if(tokInput) state.marketingMax.bot.token=tokInput;
  if(chatRaw.trim()) state.marketingMax.bot.chatId=chatId;
  else if(storedChat) state.marketingMax.bot.chatId=storedChat;
  state.marketingMax.bot.enabled=!!(($('max-bot-enabled')||{}).checked);
  if(!Array.isArray(state.marketingMax.queue)) state.marketingMax.queue=[];
  const btn=$('max-bot-save');
  const prevLabel=btn?btn.textContent:'';
  if(btn){ btn.disabled=true; btn.textContent='Сохранение…'; }
  setMaxBotStatus('Отправка на сервер…', false);
  try{
    await persistMaxSettingsImmediate();
    if(typeof rerender==='function') rerender();
    const mask=tok.length>8?('****'+tok.slice(-4)):'задан';
    const cid=String(state.marketingMax.bot.chatId||'');
    setMaxBotStatus(
      cid
        ? `Сохранено на сервере · токен ${mask} · chat_id ${cid}. Можно «Тестовый пост».`
        : `Токен сохранён (${mask}). chat_id ещё нет — нажмите «Найти chat_id».`,
      false
    );
    return true;
  }catch(e){
    const msg=String(e.message||e);
    setMaxBotStatus(msg, true);
    alert('Не сохранилось: '+msg);
    return false;
  }finally{
    const b=$('max-bot-save');
    if(b){ b.disabled=false; b.textContent=prevLabel||'Сохранить MAX'; }
  }
}
function setMaxPostEditorStatus(msg,isErr){
  const el=$('max-post-editor-status');
  if(!el) return;
  el.textContent=msg||'';
  el.className='hint max-status-banner'+(isErr?' err-hint':' ok');
}
function clearMaxPostEditorForm(){
  if($('max-post-edit-id')) $('max-post-edit-id').value='';
  if($('max-post-title')) $('max-post-title').value='';
  if($('max-post-text')) $('max-post-text').value='';
  if($('max-post-when')) $('max-post-when').value='';
}
