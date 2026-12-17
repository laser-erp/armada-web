/* Супер-админ «Активность»: разметка #activity-form — вынесена из renderAdminActivity (admin.js), фаза 7.4.
   Внешние переменные передаются объектом. */
function superActivityFormHtml(x){
  const {online, log, spacesSplit, realAdminRows, testAdminRows, transportLeadFailures, selfSignupLeads}=x;
  const adminsCount=(realAdminRows||[]).length+(testAdminRows||[]).length;
  const kpi=typeof supKpiHtml==='function'?supKpiHtml([
    {v:online.length, u:'онлайн', l:'Сейчас в приложении', tone:'green'},
    {v:log.length, u:'входов', l:'Журнал входов (последние)', tone:'blue'},
    {v:adminsCount, u:'админов', l:`Кабинетов: ${(spacesSplit&&spacesSplit.real||[]).length} реальных`, tone:''},
    {v:selfSignupLeads.length, u:'саморегистраций', l:'Логисты и ТК · ожидают', tone:'red'},
  ]):'';
  return `
    ${kpi}
    <p class="cat-panel-hint sup-act-intro">Онлайн = активность за 1–2 минуты. <strong>Соцсети</strong> (MAX, TG, VK) и заявки на подключение — отдельные вкладки меню.</p>
    ${selfSignupLeads.length?`<section class="form-section">
      <h2 class="form-section-title">Саморегистрация логиста / ТК</h2>
      <p class="cat-panel-hint">Кабинеты с <a href="/logist-register.html" target="_blank" rel="noopener">logist-register.html</a>. Подробнее — вкладка «Заявки на подключение».</p>
      <div class="cat-list">
        ${selfSignupLeads.slice(0,8).map(l=>`
          <div class="item-card">
            <div class="item-top">
              <div class="item-name">${esc(l.company)}${l.status==='blocked'?' · заблокирован':''}</div>
              <span class="hint">${esc(typeof dateTime==='function'?dateTime(l.createdAt):l.createdAt)}</span>
            </div>
            <div class="hint">${esc(l.phone)}${l.inn?` · ИНН ${esc(l.inn)}`:''}</div>
          </div>`).join('')}
      </div>
    </section>`:''}
    ${transportLeadFailures.length?`<section class="form-section">
      <h2 class="form-section-title">Перевозка · не создался заказ</h2>
      <p class="cat-panel-hint">Обычно заявки с <a href="/order.html" target="_blank" rel="noopener">order.html</a> сразу во <strong>Заказы → канбан → Входящие</strong>. Здесь только ошибка (нет ООО «Армада» в справочнике и т.п.).</p>
      <div class="cat-list">
        ${transportLeadFailures.map(l=>{
          const vLabel=l.vehicleTypeId&&typeof custVehicleTypeLabel==='function'?custVehicleTypeLabel(l.vehicleTypeId):(l.vehicleTypeId||'—');
          const ord=l.orderId?(state.orders||[]).find(o=>o.id===l.orderId):null;
          const ordNum=ord&&ord.sequentialNumber?`№${ord.sequentialNumber}`:'';
          const logist=l.logistCompanyName||'ООО «Армада»';
          return `
          <div class="item-card" data-lead-id="${esc(l.id)}">
            <div class="item-top">
              <div class="item-name">${esc(l.company)} · ${esc(vLabel)}</div>
              <span class="hint">${esc(typeof dateTime==='function'?dateTime(l.createdAt):l.createdAt)}</span>
            </div>
            <div class="hint">${esc(l.phone)}${l.contactName?` · ${esc(l.contactName)}`:''}${l.source?` · ${esc(l.source)}`:''}</div>
            <div class="hint">Логист: ${esc(logist)}${ordNum?` · заявка ${esc(ordNum)}`:''}</div>
            ${l.loadAddress?`<div class="hint">Подача: ${esc(l.loadAddress)}</div>`:''}
            ${l.unloadAddress?`<div class="hint">Выгрузка: ${esc(l.unloadAddress)}</div>`:''}
            ${l.vehicleAt?`<div class="hint">Когда: ${esc(typeof dateTime==='function'?dateTime(l.vehicleAt):l.vehicleAt)}</div>`:''}
            ${l.comment?`<div class="hint">${esc(l.comment)}</div>`:''}
            <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">
              ${l.orderId?`<button type="button" class="primary lead-open-order-btn" data-order-id="${esc(l.orderId)}">Открыть заявку</button>`:''}
              <button type="button" class="secondary lead-done-btn" data-lead-id="${esc(l.id)}">Обработано</button>
            </div>
          </div>`;
        }).join('')}
      </div>
    </section>`:''}
    ${renderOpsLogHtml(state.opsLog||[])}
    <section class="form-section">
      <h2 class="form-section-title">Сейчас в приложении</h2>
      <div class="cat-list">
        ${online.length?online.map(p=>`
          <div class="item-card">
            <div class="item-top">
              <div class="item-name">${esc(p.adminName)}</div>
              <span class="ok" style="font-size:.75rem">онлайн</span>
            </div>
            <div class="hint">Экран: ${esc(p.screen||'admin')} · ${esc(dateTime(p.lastSeen))}</div>
          </div>`).join('')
        :`<div class="empty">Никого нет онлайн</div>`}
      </div>
    </section>
    ${typeof superAllUsersHtml==='function'?superAllUsersHtml():''}
    <details class="activity-log-fold">
      <summary class="activity-log-summary">Журнал входов${log.length?` · ${log.length}`:''}</summary>
      <div class="activity-log-compact">
        ${log.length?log.slice(0,12).map(e=>`
          <div class="activity-log-line">
            <span class="activity-log-when">${esc(activityLogWhen(e.at))}</span>
            <span class="activity-log-who">${esc(e.adminName)}</span>
            <span class="activity-log-act ${e.action==='login'?'is-in':'is-out'}">${e.action==='login'?'вход':'выход'}</span>
          </div>`).join('')
        :`<div class="empty">Пока пусто</div>`}
        ${log.length>12?`<p class="hint activity-log-more">Показаны последние 12 из ${log.length}</p>`:''}
      </div>
    </details>
    <section class="form-section">
      <h2 class="form-section-title">Пространства / администраторы</h2>
      <p class="cat-panel-hint">Каждый админ — своё пространство фирмы. ИНН → «Загрузить» подтянет реквизиты из ЕГРЮЛ (ФНС).</p>
    <div class="cat-compact">
      <div class="row">
        <input id="new-adm-name" placeholder="Имя администратора" style="flex:1.3" />
        <input id="new-adm-pin" inputmode="numeric" maxlength="8" placeholder="PIN" style="flex:0 0 72px;text-align:center" />
      </div>
      <label>Телефон (если вход по телефону)</label>
      <input id="new-adm-phone" inputmode="tel" placeholder="+7…" autocomplete="tel" />
      <label>Вход в кабинет</label>
      <select id="new-adm-login-by">
        <option value="inn">ИНН организации + PIN</option>
        <option value="phone">Телефон + PIN</option>
      </select>
      <label>Название фирмы</label>
      <input id="new-firm-name" placeholder="ООО «…» / ИП …" />
      <label>ИНН</label>
      <div class="row">
        <input id="new-firm-inn" inputmode="numeric" maxlength="12" placeholder="10 или 12 цифр" style="flex:1" />
        <button type="button" class="secondary" id="new-firm-inn-lookup" style="width:auto;flex:0 0 auto;padding:8px 10px">Загрузить</button>
      </div>
      <div class="hint" id="new-firm-inn-status"></div>
      <input id="new-firm-ogrn" placeholder="ОГРН" />
      <input id="new-firm-kpp" placeholder="КПП" />
      <input id="new-firm-address" placeholder="Адрес" />
      <input id="new-firm-director" placeholder="Руководитель" />
      <label class="check"><input type="checkbox" id="new-adm-super"/> Супер админ</label>
      <label class="check"><input type="checkbox" id="new-adm-driver"/> Создать профиль водителя (если сам за рулём)</label>
      <button type="button" class="primary cat-add-btn" id="new-adm-add">+ администратор и фирма</button>
      <p class="hint">Профиль водителя нужен только для входа в приложение «Водитель». Офисный логист — галочку не ставить.</p>
    </div>
      <h2 class="form-section-title" style="margin-top:8px">Реквизиты по ИНН (ФНС)</h2>
      <p class="cat-panel-hint">По умолчанию — официальный ЕГРЮЛ (egrul.nalog.ru). Для полного адреса: ключ API-ФНС (api-fns.ru). DaData — резервный источник.</p>
      <label>Ключ API-ФНС (опционально)</label>
      <div class="row">
        <input id="fns-api-key" type="password" placeholder="Ключ api-fns.ru" value="${esc((state.settings&&state.settings.fnsApiKey)||'')}" style="flex:1" />
        <button type="button" class="primary" id="fns-api-save" style="width:auto;flex:0 0 auto;padding:8px 12px">OK</button>
      </div>
      <label style="margin-top:8px">Токен DaData (резерв)</label>
      <div class="row">
        <input id="dadata-token" type="password" placeholder="Token DaData" value="${esc((state.settings&&state.settings.dadataToken)||'')}" style="flex:1" />
        <button type="button" class="primary" id="dadata-save" style="width:auto;flex:0 0 auto;padding:8px 12px">OK</button>
      </div>
      <h2 class="form-section-title" style="margin-top:12px">Оператор ЭПД (ЭТрН)</h2>
      <p class="cat-panel-hint">S3-2.7 стратегического плана. Оператор на сервере — Контур.Логистика (<a href="https://developer.kontur.ru/doc/logistics.api" target="_blank" rel="noopener">документация API</a>). Ключи разработчика прописываются в <code>/opt/armada-api/.env</code> на VPS, не в браузере.</p>
      <p class="cat-panel-hint" id="epd-server-status">Проверка сервера…</p>
      <label>Оператор ЭДО</label>
      <div class="row">
        <select id="epd-operator" style="flex:1">
          <option value="">— проверочный (без оператора) —</option>
          <option value="sbis" ${(state.settings&&state.settings.epdOperator)==='sbis'?'selected':''}>СБИС</option>
          <option value="kontur" ${(state.settings&&state.settings.epdOperator)==='kontur'?'selected':''}>Контур</option>
          <option value="diadoc" ${(state.settings&&state.settings.epdOperator)==='diadoc'?'selected':''}>Диадок</option>
        </select>
        <button type="button" class="primary" id="epd-operator-save" style="width:auto;flex:0 0 auto;padding:8px 12px">OK</button>
      </div>
      <label>Ключ для уведомлений от оператора ЭДО</label>
      <div class="row">
        <input id="epd-webhook-token" type="password" placeholder="Секрет webhook" value="${esc((state.settings&&state.settings.epdWebhookToken)||'')}" style="flex:1" />
        <button type="button" class="primary" id="epd-webhook-save" style="width:auto;flex:0 0 auto;padding:8px 12px">OK</button>
      </div>
      <h2 class="form-section-title" style="margin-top:12px">Номер ящика кабинетов в Контур.Логистике</h2>
      <p class="cat-panel-hint">Ящик организации в Контуре — вводит только супер-админ. Логист видит статус «подключено» / «ждём» в баннере тарифа.</p>
      <div class="cat-list" id="epd-space-box-list">
        ${spacesSplit.real.map(sp=>renderEpdSpaceBoxCardHtml(sp)).join('')||'<p class="hint">Нет кабинетов</p>'}
      </div>
      ${spacesSplit.test.length?`<details class="activity-log-fold activity-test-spaces-fold">
        <summary class="activity-log-summary">Тестовые пространства · ${spacesSplit.test.length}</summary>
        <div class="cat-list activity-test-spaces-list">
          ${spacesSplit.test.map(sp=>renderEpdSpaceBoxCardHtml(sp)).join('')}
        </div>
      </details>`:''}
      <h2 class="form-section-title" style="margin-top:12px">Карта маршрута (Яндекс)</h2>
      <p class="cat-panel-hint">Ключ Яндекс.Карт — для схемы Яндекса на форме заказчика. Без ключа — OpenStreetMap.</p>
      <label>API-ключ Яндекс.Карт</label>
      <div class="row">
        <input id="yandex-maps-key" type="password" placeholder="Ключ developer.tech.yandex.ru" value="${esc((state.settings&&state.settings.yandexMapsApiKey)||'')}" style="flex:1" />
        <button type="button" class="primary" id="yandex-maps-save" style="width:auto;flex:0 0 auto;padding:8px 12px">OK</button>
      </div>
      <div class="toast-ok" id="adm-pin-ok" style="display:none"></div>
      <div class="cat-list activity-admin-cards" style="margin-top:8px">
        ${realAdminRows.map(({ a, idx })=>renderSuperAdminAdminCardHtml(a, idx)).join('')}
      </div>
      ${testAdminRows.length?`<details class="activity-log-fold activity-test-spaces-fold">
        <summary class="activity-log-summary">Тестовые пространства · ${spacesSplit.test.length}</summary>
        <div class="cat-list activity-test-spaces-list">
          ${testAdminRows.map(({ a, idx })=>renderSuperAdminAdminCardHtml(a, idx)).join('')}
        </div>
      </details>`:''}
    </section>
  `;
}
