/* Общий код приложения (app.js): armadaApplyMobileEnterKeyHints, armadaUserFacingError — перенесено из app.js без изменений, фаза 7.4. */
function armadaApplyMobileEnterKeyHints(root){
  root=root||document;
  if(!root.querySelectorAll) return;
  root.querySelectorAll('input, textarea').forEach(el=>{
    if(!el||el.hidden) return;
    const type=String(el.getAttribute('type')||'text').toLowerCase();
    if(type==='hidden'||type==='checkbox'||type==='radio'||type==='file'||type==='button'||type==='submit') return;
    if(el.id==='cust-chat-input'){
      el.setAttribute('enterkeyhint','enter');
      el.setAttribute('lang','ru');
      return;
    }
    if(el.hasAttribute('enterkeyhint')) return;
    if(el.closest('#input-bar')||el.id==='text'){
      el.setAttribute('enterkeyhint','enter');
      return;
    }
    if(type==='tel'||type==='email'||el.inputMode==='tel'||el.inputMode==='email') el.setAttribute('enterkeyhint','next');
    else el.setAttribute('enterkeyhint','done');
  });
}
/** Сетевые/серверные тексты ошибок → русский (чат, формы, баннеры). */
function armadaUserFacingError(msg){
  const s=String(msg??'').trim();
  if(!s) return '';
  const low=s.toLowerCase();
  if(/failed to fetch|networkerror|load failed|network request failed|err_internet_disconnected|err_network|the internet connection appears to be offline|fetch failed|connection refused|econnrefused|enetunreach/.test(low))
    return 'Нет связи с сервером';
  if(/something went wrong|unexpected error|unknown error/.test(low))
    return 'Что-то пошло не так — попробуйте ещё раз';
  if(/aborted|timeout|timed out|signal is aborted|deadline exceeded/.test(low))
    return 'Превышено время ожидания — проверьте интернет';
  if(/^http \d{3}$/i.test(s)) return `Ошибка сервера (${s.toUpperCase()})`;
  if(/^api state \d+/i.test(s)) return 'Не удалось связаться с сервером';
  if(/^api patch \d+/i.test(s)) return 'Не удалось сохранить на сервере';
  if(/pocketbase|pb auth|collection.*not found/i.test(low)) return 'Сервис данных временно недоступен';
  if(low==='unauthorized'||low==='unauthorised') return 'Нужно войти снова';
  if(low==='forbidden'||low==='permission denied') return 'Недостаточно прав';
  if(low==='not found'||low==='not_found'||/^order not found$/i.test(s)) return 'Не найдено';
  if(low==='invalid_credentials'||low==='invalid credentials') return 'Неверный телефон или PIN';
  if(low==='rate_limited'||low==='rate limited') return 'Слишком много попыток — подождите минуту';
  if(low==='bad_payload'||low==='bad payload') return 'Неверные данные для сервера';
  if(low==='remote_ahead'||low==='remote ahead') return 'На сервере уже более новая версия — обновите страницу';
  if(low==='order_already_exists') return 'Заказ уже сохранён на сервере';
  if(low==='auth_failed'||low==='auth failed') return 'Не удалось войти — попробуйте позже';
  if(low==='read_failed') return 'Не удалось загрузить данные с сервера';
  if(low==='write_failed') return 'Не удалось сохранить на сервере';
  if(low==='no_space') return 'Нет доступа к вашей организации';
  if(low==='bootstrap_failed') return 'Сервер ещё не готов — попробуйте позже';
  if(/^bad request$/i.test(s)) return 'Неверный запрос';
  if(/^internal server error$/i.test(s)) return 'Ошибка сервера';
  if(/too many requests|rate limit/.test(low)) return 'Слишком много запросов — подождите и повторите';
  if(/validation failed|invalid input/.test(low)) return 'Данные не прошли проверку на сервере';
  if(/chat not found/i.test(s)) return 'Канал MAX не найден — проверьте chat_id';
  if(/token и chat_id|token and chat_id/i.test(s)) return 'На сервере не заданы токен или chat_id MAX';
  if(/externalid required|external id required/i.test(low)) return 'Ошибка ЭТрН — обратитесь к диспетчеру';
  if(typeof armadaLocalizeChatVisibleText==='function'){
    const loc=armadaLocalizeChatVisibleText(s);
    if(loc && loc!==s) return loc;
  }
  if(/[a-z]/i.test(s) && !/[а-яё]/i.test(s))
    return 'Не удалось выполнить действие — проверьте интернет и обновите страницу';
  return s;
}
