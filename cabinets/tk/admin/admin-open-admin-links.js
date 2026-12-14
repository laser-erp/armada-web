/* Кабинет ТК (admin): openAdminLinks, adminLinkCard, renderAdminLinks … — перенесено из admin.js без изменений, фаза 7.4. */
function openAdminLinks(){
  if(cabinetSettingsFromHub&&typeof markCabinetSettingsNavOn==='function') markCabinetSettingsNavOn();
  renderAdminLinks();
  show('admin-links-screen');
}
function adminLinkCard(title, desc, url, share){
  const s=share&&typeof share==='object'?share:{};
  return `<section class="admin-link-card">
    <h3>${esc(title)}</h3>
    <p class="meta">${esc(desc)}</p>
    <p class="admin-link-url"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></p>
    <div class="share-row">
      <a class="secondary" href="${esc(url)}" target="_blank" rel="noopener">Открыть</a>
      ${entryShareBlockHtml({kind:s.kind||'customerPortal',url,title:'QR + SMS',carrier:s.carrier||'',phone:s.phone||'',expires:s.expires||''})}
    </div>
  </section>`;
}
function renderAdminLinks(){
  const form=$('links-form');
  if(!form) return;
  const sid=currentSpaceId();
  const sp=sid?findSpaceById(sid):null;
  const co=currentOwnCompany();
  const carrier=(co&&co.name)||(sp&&sp.name)||'АРМАДА';
  const portalUrl=sid?customerPortalPageUrl({spaceId:sid}):`${location.origin}/z`;
  const drvUrl=driverEntryPageUrl();
  const admUrl=adminEntryPageUrl();
  form.innerHTML=`<p class="cat-panel-hint">У каждой роли — своя страница входа. Сохраните в закладки или отправьте водителю/заказчику через QR и SMS.</p>
    ${adminLinkCard('Водитель', 'Смена, ЕТО и заказы в дороге — отдельный вход /v', drvUrl, {kind:'driverEntry',carrier})}
    ${adminLinkCard('Заказчик', 'Портал вашей фирмы — заявки и статус', portalUrl, {kind:'customerPortal',carrier})}
    ${adminLinkCard('Администратор', 'Кабинет диспетчера — заявки и справочники', admUrl, {kind:'adminEntry'})}
    <p class="meta" style="margin-top:12px">Короткий адрес заказчика (/z/…) настраивается в «Тарифы» (супер-админ) или у суперадмина в оплате кабинета.</p>`;
  $('links-back').onclick=()=>{
    if(cabinetSettingsFromHub&&typeof openCabinetSettings==='function'){ openCabinetSettings('hub'); return; }
    show('admin'); renderAdmin();
  };
  wireEntryShareButtons(form);
}
function activityLogWhen(at){
  try{
    return new Date(at).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  }catch(_){ return '—'; }
}
function flashAdmPinOk(msg, isWarn){
  const el=$('adm-pin-ok'); if(!el) return;
  el.textContent=msg||'Пин-код записан';
  el.classList.toggle('toast-warn', !!isWarn);
  el.classList.toggle('toast-ok', !isWarn);
  el.style.display='block';
  clearTimeout(flashAdmPinOk._t);
  const ms=(msg&&msg.length>28)?4200:2200;
  flashAdmPinOk._t=setTimeout(()=>{ if(el) el.style.display='none'; }, ms);
}
function paintEpdServerStatus(){
  const el=$('epd-server-status');
  if(!el) return;
  if(typeof fetchArmadaApiHealth!=='function'){
    el.textContent='armada-api: проверка недоступна (нет API)';
    return;
  }
  el.textContent='Проверка armada-api…';
  fetchArmadaApiHealth(8000).then(h=>{
    if(!h||!h.ok){
      el.innerHTML='<span class="hint">Сервер АРМАДЫ не отвечает</span>';
      return;
    }
    const epd=h.epd||{};
    const op=epd.operator||'—';
    const configured=!!epd.configured;
    const sandbox=!!epd.sandbox;
    const cfgLabel=configured?'ключи на сервере есть':'ключи не настроены — см. plans/KONTUR_EPD_PLAN.md';
    const sbLabel=sandbox?'тестовый контур':'боевой контур';
    el.innerHTML=`<span class="${configured?'ok':'hint'}">armada-api ${esc(h.version||'')}: оператор <strong>${esc(op)}</strong> · ${esc(cfgLabel)} · ${esc(sbLabel)}</span>`;
    if(op==='kontur'&&!configured){
      el.innerHTML+=`<br><span class="hint">Когда Контур пришлёт ключ разработчика — его нужно внести в настройки сервера (это делает Клод).</span>`;
    }
  }).catch(()=>{
    el.textContent='armada-api: ошибка проверки';
  });
}
function marketingSocialTelegramBlockHtml(){
  if(typeof migrateMarketingSocial==='function') migrateMarketingSocial();
  const ms=state.marketingSocial||{};
  const url=ms.telegramChannelUrl||'';
  return `
    <section class="form-section" id="marketing-telegram-section">
      <h2 class="form-section-title">Telegram</h2>
      <p class="hint">Промо-канал. Автопост из Армады — позже; сейчас публикуйте в Telegram вручную.</p>
      ${url
        ?`<p class="hint ok">Подключена ссылка</p>
           <a class="primary" href="${esc(url)}" target="_blank" rel="noopener" style="display:inline-block;width:auto;padding:10px 14px;text-decoration:none;margin-top:8px">Открыть канал</a>`
        :`<p class="hint">Ссылку канала задайте во вкладке <strong>Настройки</strong>.</p>`}
    </section>`;
}
function marketingSocialVkBlockHtml(){
  if(typeof migrateMarketingSocial==='function') migrateMarketingSocial();
  const ms=state.marketingSocial||{};
  const url=ms.vkGroupUrl||'';
  return `
    <section class="form-section" id="marketing-vk-section">
      <h2 class="form-section-title">ВКонтакте</h2>
      <p class="hint">Сообщество. Автопост из Армады — позже; сейчас публикуйте в VK вручную.</p>
      ${url
        ?`<p class="hint ok">Подключена ссылка</p>
           <a class="primary" href="${esc(url)}" target="_blank" rel="noopener" style="display:inline-block;width:auto;padding:10px 14px;text-decoration:none;margin-top:8px">Открыть группу</a>`
        :`<p class="hint">Ссылку группы задайте во вкладке <strong>Настройки</strong>.</p>`}
    </section>`;
}
function normalizeMaxBotTokenInput(raw){
  let t=String(raw||'').trim().replace(/[\u200B-\u200D\uFEFF]/g,'');
  if(/^bearer\s+/i.test(t)) t=t.replace(/^bearer\s+/i,'').trim();
  const authM=t.match(/^authorization:\s*(.+)$/i);
  if(authM) t=authM[1].trim();
  if((t.startsWith('"')&&t.endsWith('"'))||(t.startsWith("'")&&t.endsWith("'"))) t=t.slice(1,-1).trim();
  if(/токен\s+(успешно\s+)?скопирован/i.test(t)) return '';
  return t;
}
function maxBotTokenFieldError(tok){
  const t=normalizeMaxBotTokenInput(tok);
  if(!t) return '';
  if(/•/.test(t)||/\u2022/.test(t)||/[^\x21-\x7E]/.test(t)) return 'В токене есть символы «•» или кириллица — это маска из интерфейса, не токен MAX. Скопируйте строку AAH… с dev.max.ru.';
  if(/^https?:\/\//i.test(t)||/max\.ru/i.test(t)) return 'Это ссылка на канал, не токен бота. dev.max.ru → Чат-боты → ⋮ → Настройки → копировать access_token';
  if(t.length<16) return 'Слишком короткая строка — похоже, в буфер попало не то (не текст «токен скопирован»). Выделите токен в поле на dev.max.ru и скопируйте вручную (Ctrl+C).';
  return '';
}
function updateMaxBotTokenPasteHint(){
  const el=$('max-bot-token-hint');
  const inp=$('max-bot-token');
  if(!el||!inp) return;
  const t=normalizeMaxBotTokenInput(inp.value||'');
  if(!t){ el.textContent='После вставки здесь должна быть длина ~40+ символов (латиница/цифры). Если 0 — вставка не прошла или в буфере не токен.'; el.className='hint'; return; }
  el.textContent=`В поле ${t.length} симв. · начало: ${t.slice(0,4)}…${t.slice(-3)} (токен MAX не показываем целиком)`;
  el.className='hint ok';
}
function normalizeMaxChatIdInput(raw){
  let s=String(raw||'').trim();
  const fromUrl=s.match(/id(-?\d+)_biz/i);
  if(fromUrl) return fromUrl[1];
  s=s.replace(/\s+/g,'');
  // API MAX: chat_id — int64, может быть с минусом (см. api-schema x-pattern \-?\d+)
  const m=s.match(/^-?\d+$/);
  if(m) return m[0];
  const digits=s.replace(/[^\d-]/g,'').replace(/(?!^)-/g,'');
  if(/^-?\d+$/.test(digits)) return digits;
  return s.replace(/\D/g,'');
}
function maxChatIdFieldError(chatId, {required}={}){
  const raw=String(chatId||'').trim();
  const id=normalizeMaxChatIdInput(raw);
  if(!id){
    if(required===false && !raw) return '';
    return 'Укажите chat_id канала из MAX (кнопка «Найти chat_id»). Это не цифры из ссылки и не ИНН.';
  }
  if(id.replace(/^-/,'').length<5) return 'chat_id слишком короткий';
  return '';
}
async function persistMaxSettingsImmediate(){
  if(typeof persistAdminPinImmediate!=='function'){ persist(); return { ok:true }; }
  const r=await persistAdminPinImmediate();
  if(r&&r.ok) return r;
  const msg=r&&r.offline?'Нет интернета — на сервер не отправилось'
    :(r&&r.err?String(r.err.message||r.err):'Не удалось сохранить на сервер');
  throw new Error(msg);
}
