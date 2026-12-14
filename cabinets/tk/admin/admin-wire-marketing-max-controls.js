/* Кабинет ТК (admin): wireMarketingMaxControls, wireMarketingSocialRefs — перенесено из admin.js без изменений, фаза 7.4. */
function wireMarketingMaxControls(rerender){
  const setMaxStatus=(msg,isErr)=>setMaxBotStatus(msg,isErr);
  const tokInp=$('max-bot-token');
  if(tokInp&&!tokInp.dataset.maxTokWire){
    tokInp.dataset.maxTokWire='1';
    tokInp.addEventListener('input', updateMaxBotTokenPasteHint);
    tokInp.addEventListener('paste', ()=>{ setTimeout(updateMaxBotTokenPasteHint, 0); });
  }
  updateMaxBotTokenPasteHint();
  $('max-bot-save')&&($('max-bot-save').onclick=()=>{ saveMaxBotSettingsFromForm(rerender).catch(e=>{ setMaxBotStatus(String(e.message||e), true); alert(String(e.message||e)); }); });
  $('max-bot-discover')&&($('max-bot-discover').onclick=async()=>{
    if(!adminSuperUiActive()){ alert('Доступно только супер-админу'); return; }
    if(typeof marketingMaxDiscoverChat!=='function'){ setMaxStatus('API недоступен', true); return; }
    const btn=$('max-bot-discover');
    const prevLabel=btn?btn.textContent:'';
    if(btn){ btn.disabled=true; btn.textContent='Ищем…'; }
    setMaxStatus('Сохраняю токен и спрашиваю MAX…');
    try{
      const saved=await saveMaxBotSettingsFromForm(null);
      if(!saved) return;
      if(!await ensureArmadaApiToken({})) throw new Error('Нет сессии API — перелогиньтесь в админку');
      const r=await marketingMaxDiscoverChat();
      const chats=Array.isArray(r.chats)?r.chats:[];
      if(!chats.length){
        setMaxStatus(r.hint||'chat_id не найден. Добавьте бота админом канала и повторите.', true);
        return;
      }
      const pick=String(r.suggestedChatId||chats[0].chatId||'');
      const inp=$('max-bot-chat-id');
      if(inp&&pick) inp.value=pick;
      if(state.marketingMax&&state.marketingMax.bot) state.marketingMax.bot.chatId=pick;
      await persistMaxSettingsImmediate();
      const lines=chats.slice(0,8).map(c=>{
        const mark=c.isChannel?'канал':(c.types&&c.types[0])||'чат';
        return `${c.chatId}${c.title?(' · '+c.title):''} (${mark})`;
      });
      setMaxStatus(`Найдено: ${lines.join('; ')}. В поле подставлен ${pick}. Сохраните и сделайте тестовый пост.`);
      if(typeof rerender==='function') rerender();
    }catch(e){
      setMaxStatus(String(e.message||e), true);
    }finally{
      if(btn){ btn.disabled=false; btn.textContent=prevLabel||'Найти chat_id'; }
    }
  });
  $('max-bot-test')&&($('max-bot-test').onclick=async()=>{
    if(!adminSuperUiActive()){ alert('Доступно только супер-админу'); return; }
    if(typeof marketingMaxTestPost!=='function'){ setMaxStatus('API недоступен', true); return; }
    const btn=$('max-bot-test');
    const prevLabel=btn?btn.textContent:'';
    if(btn){ btn.disabled=true; btn.textContent='Отправка…'; }
    setMaxStatus('Сначала сохраняю настройки, потом тест…');
    try{
      const saved=await saveMaxBotSettingsFromForm(null);
      if(!saved) return;
      const mm=state.marketingMax&&state.marketingMax.bot;
      if(!mm||!mm.token||!mm.chatId){
        throw new Error('Нужны оба поля: токен бота и chat_id. Сначала «Найти chat_id», потом «Тестовый пост».');
      }
      if(!await ensureArmadaApiToken({})) throw new Error('Нет сессии API — перелогиньтесь в админку');
      setMaxStatus('Отправка в MAX…');
      const r=await marketingMaxTestPost();
      setMaxStatus(r.messageId?('Опубликовано · messageId '+r.messageId):'Тест отправлен');
      if(typeof rerender==='function') rerender();
    }catch(e){
      let msg=String(e.message||e);
      if(/token и chat_id|На сервере нет/i.test(msg)) msg='На сервере пустой токен или chat_id. Сохраните оба поля (chat_id — через «Найти chat_id»).';
      if(/chat not found/i.test(msg)) msg='MAX: Chat not found — неверный chat_id. Нажмите «Найти chat_id» (бот должен быть админом канала).';
      setMaxStatus(msg, true);
    }finally{
      if(btn){ btn.disabled=false; btn.textContent=prevLabel||'Тестовый пост в канал'; }
    }
  });
  $('max-bot-tick')&&($('max-bot-tick').onclick=async()=>{
    if(typeof marketingMaxPublishScheduled!=='function'){ setMaxStatus('API недоступен', true); return; }
    setMaxStatus('Проверка очереди…');
    try{
      const r=await marketingMaxPublishScheduled();
      setMaxStatus(`Готово · опубликовано: ${r.published||0}, ошибок: ${r.failed||0}${r.skipped?(' · '+r.skipped):''}`);
      if(typeof rerender==='function') rerender();
    }catch(e){ setMaxStatus(String(e.message||e), true); }
  });
}
function wireMarketingSocialRefs(rerender){
  const setTg=(msg,err)=>{ const el=$('social-tg-status'); if(el){ el.textContent=msg||''; el.className=err?'hint err-hint':'hint ok'; } };
  const setVk=(msg,err)=>{ const el=$('social-vk-status'); if(el){ el.textContent=msg||''; el.className=err?'hint err-hint':'hint ok'; } };
  $('social-tg-save')&&($('social-tg-save').onclick=async()=>{
    if(!adminSuperUiActive()) return;
    if(typeof migrateMarketingSocial==='function') migrateMarketingSocial();
    state.marketingSocial.telegramChannelUrl=(($('social-tg-url')||{}).value||'').trim();
    setTg('Сохранение…');
    try{
      if(typeof persistAdminPinImmediate==='function') await persistAdminPinImmediate();
      else persist();
      setTg('Сохранено');
      if(typeof rerender==='function') rerender();
    }catch(e){ setTg(String(e.message||e), true); }
  });
  $('social-vk-save')&&($('social-vk-save').onclick=async()=>{
    if(!adminSuperUiActive()) return;
    if(typeof migrateMarketingSocial==='function') migrateMarketingSocial();
    state.marketingSocial.vkGroupUrl=(($('social-vk-url')||{}).value||'').trim();
    setVk('Сохранение…');
    try{
      if(typeof persistAdminPinImmediate==='function') await persistAdminPinImmediate();
      else persist();
      setVk('Сохранено');
      if(typeof rerender==='function') rerender();
    }catch(e){ setVk(String(e.message||e), true); }
  });
}
