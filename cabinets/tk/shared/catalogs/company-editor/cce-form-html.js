/* Редактор компании в «Справочниках» (catalogCompanyEditorOpen из catalog-company-editor.js): HTML формы.
   Вариант 1 макета (25.12.2026): шапка-сводка + сворачиваемые секции; поля и id сохранены для cce-save.js. */
function catalogCompanyEditorFormHtml(company,allCabinets,c,f){
  // 17.12: примеры текстов писем рядом с галочками «Письма заказчику» (см. utils/pay_ask.py, pay_remind.py, track_arrive.py, track_fail.py)
  const emailTexts={
    ask:'Тема: «Оплата по перевозке — ООО «АРМАДА»»\n\nДобрый день! Оригиналы документов вам вручены 16.12.2026. Подскажите, пожалуйста, на какую дату запланирована оплата: • счёт №90 (перевозка 15.12) — 10 000 ₽ — до 21.12. Спасибо!',
    notice:'Тема: «Оплата по перевозке — ООО «АРМАДА»»\n\nДобрый день! Оригиналы документов вам вручены 16.12.2026. По условиям заявки ожидаем оплату: • счёт №90 (перевозка 15.12) — 10 000 ₽ — до 21.12. Если оплата запланирована на другую дату — просто ответьте на это письмо, например: «оплатим 24.12». Спасибо!',
    remind:'Тема: «Оплата по перевозке — ООО «АРМАДА»»\n\nМягкое: «Добрый день! Оплата ожидалась: • счёт №90 — 10 000 ₽ — до 21.12. Если платёж уже отправлен — пришлите, пожалуйста, платёжное поручение. Спасибо!»\nЖёсткое (только по кнопке): «Оплата просрочена: … Просим оплатить до … В противном случае начислим проценты (ст. 395 ГК РФ) и направим претензию.»',
    arrive:'Тема: «Письмо с документами ждёт в отделении — ООО «АРМАДА»»\n\nДобрый день! Заказное письмо с оригиналами документов (Почта России) прибыло в отделение и ожидает получения: отделение 197348 (Санкт-Петербург, Богатырский пр-кт, д. 8, лит. А). При себе нужен документ, удостоверяющий личность, и доверенность организации. Срок хранения — около 30 дней. Трек-номер: 80204028171056. Отследить: pochta.ru/tracking#80204028171056',
    fail:'Тема: «Заказное письмо с документами — ООО «АРМАДА»»\n\nДобрый день! Заказное письмо с оригиналами документов (Почта России) не удалось вам вручить. Письмо ожидает получения в отделении почтовой связи; при себе нужен документ, удостоверяющий личность, и доверенность организации. Срок хранения около 30 дней. Трек-номер: 80204028171056.',
    manual:'Темы разные: «Документы по заказу №…», «Счёт №…», «Акт №…», «Договор перевозки грузов…», «Запрос реквизитов…», «Трек заказчику…», «Чек Почты…», «Ответ на письмо…». Текст — шаблон выбранной кнопки; вложения — счёт, акт, договор, фото документов или чек.'
  };
    const {isOwn,isCust,isCarr,canonicalOwn,foreignOwn,foreignSpace,lockOwnRole}=f;
    return `
      ${typeof cceHeadHtml==='function'?cceHeadHtml(c,f):`<div class="cce-head"><button type="button" id="co-inn-lookup">Заполнить по ИНН</button><button type="button" id="co-save">Сохранить изменения</button><button type="button" id="co-cancel">×</button></div>`}
      ${cceSecOpen('req','Реквизиты',true)}
        <label>Название</label><input id="co-name" value="${esc(c.name)}" />
        <div class="form-pair">
          <div><label>ИНН</label><input id="co-inn" inputmode="numeric" maxlength="12" placeholder="10 или 12 цифр" value="${esc(c.inn||'')}" /></div>
          <div><label>КПП</label><input id="co-kpp" value="${esc(c.kpp||'')}" /></div>
        </div>
        <div class="hint co-editor-span-full" id="co-inn-status"></div>
        <div class="form-pair">
          <div><label>ОГРН</label><input id="co-ogrn" value="${esc(c.ogrn||'')}" /></div>
          <div><label>E‑mail для документов</label><input id="co-doc-email" type="email" value="${esc(c.docEmail||'')}" placeholder="счета, акты" /></div>
        </div>
        <label>Юр. адрес</label><input id="co-address" value="${esc(c.address||'')}" />
        <label>Почтовый адрес</label><input id="co-postal-address" value="${esc(c.postalAddress||'')}" placeholder="если отличается от юридического" />
        ${typeof companyRequisitesChangeHtml==='function'?companyRequisitesChangeHtml(c):''}
        ${isOwn?`<p class="hint co-profile-own-note co-editor-span-full">Тарифы — «Свой автопарк» → «Тариф». Водители и сотрудники — «Сотрудники». Машины — «Свой автопарк». Договоры и адреса заказчиков — «Контрагенты».</p>`:''}
        ${foreignOwn&&foreignSpace&&allCabinets?`<p class="hint">Это «наша фирма» кабинета «${esc(foreignSpace.name)}», не контрагент текущего справочника. Чтобы добавить её как партнёра — создайте <strong>новую</strong> карточку (+) в нужном кабинете.</p>`:''}
        ${canonicalOwn&&!foreignOwn?`<p class="hint">Это основная «наша фирма» кабинета — роль нельзя снять. Для пилота партнёра создайте отдельного админа в «Активность».</p>`:''}
        <label>Заметка</label><input id="co-note" value="${esc(c.note||'')}" />
      ${cceSecClose()}
      ${cceSecOpen('bank','Банк',false)}
        <label>Банк</label><input id="co-bank-name" placeholder="Сбербанк" value="${esc((c.bank&&c.bank.bankName)||c.bankName||'')}" />
        <div class="form-pair">
          <div><label>БИК</label><input id="co-bank-bik" inputmode="numeric" maxlength="9" placeholder="044525225" value="${esc((c.bank&&c.bank.bankBik)||c.bankBik||'')}" /></div>
          <div><label>Р/с</label><input id="co-bank-account" inputmode="numeric" maxlength="20" placeholder="40802810…" value="${esc((c.bank&&c.bank.bankAccount)||c.bankAccount||'')}" /></div>
        </div>
        <label>К/с</label><input id="co-bank-corr" inputmode="numeric" maxlength="20" placeholder="30101810…" value="${esc((c.bank&&c.bank.bankCorrAccount)||c.bankCorrAccount||'')}" />
        <p class="hint">Банк — у любой фирмы (Евгений 28.10: реквизиты у всех сторон, как в 1С). Для своей фирмы — ещё и QR по стандарту СБП в счёте заказчика (после назначения водителя и договор‑заявки).</p>
      ${cceSecClose()}
      ${cceSecOpen('contacts','Контакты',false)}
        <h4>Контактные лица</h4>
        <div class="hint" style="margin:0 0 4px">Телефон контакта — в карточке компании; у водителя с тем же ФИО подтянется сам</div>
        <div id="co-contacts"></div>
        <button type="button" class="secondary" id="co-add-contact">+ Контакт</button>
      ${cceSecClose()}
      ${cceSecOpen('taxes','Налоги и условия',false)}
        <div id="co-own-kind" style="display:${isOwn?'block':'none'}">
          <label class="role-tog"><input type="checkbox" id="co-dispatcher" ${(typeof isDispatcherCompany==='function'?isDispatcherCompany(c):c.logistKind==='broker')?'checked':''}/> Диспетчер — кнопка «Биржа»</label>
          <p class="hint">Логист и диспетчер — одна должность. Рабочий стол логиста как обычно. Если включить диспетчера, появится Биржа (остаток партнёрам). Биржа уже в тарифе «Бизнес».</p>
          <label for="co-vat-payer">НДС перевозчика (для портала заказчика)</label>
          <select id="co-vat-payer">
            <option value="none" ${(typeof companyVatPayer==='function'?companyVatPayer(c):'none')==='none'?'selected':''}>Без НДС — заказчик платит перевозчику без НДС</option>
            <option value="vat" ${(typeof companyVatPayer==='function'?companyVatPayer(c):'none')==='vat'?'selected':''}>С НДС — счёт перевозчика с НДС</option>
          </select>
          <p class="hint">Если перевозчик на УСН, заказчик с НДС не передаёт НДС перевозчику — в портале одна сумма без НДС.</p>
        </div>
        ${typeof cceTaxFieldsHtml==='function'?cceTaxFieldsHtml(c):''}
        <div id="co-customer-terms" style="display:${isCust?'block':'none'}">
          <h4>Форма оплаты по умолчанию</h4>
          <label for="co-client-payment-form">Форма оплаты по умолчанию для заказов</label>
          <select id="co-client-payment-form">
            <option value="" ${!c.clientPaymentForm?'selected':''}>— по фирме / перевозчику —</option>
            <option value="cash" ${c.clientPaymentForm==='cash'?'selected':''}>Наличные</option>
            <option value="withoutVat" ${c.clientPaymentForm==='withoutVat'?'selected':''}>Без НДС</option>
            <option value="withVat" ${c.clientPaymentForm==='withVat'?'selected':''}>С НДС</option>
          </select>
          <p class="hint">Подставляется в новые заказы этого заказчика; в карточке заказа можно изменить.</p>
          <h4>Рамочный договор</h4>
          <div id="co-framework-contract">${typeof frameworkContractPanelHtml==='function'?frameworkContractPanelHtml(c):''}</div>
          <h4>Адреса заказчика</h4>
          <label>Загрузки (каждый с новой строки)</label>
          <textarea id="co-loads" rows="3">${esc((c.loadingAddresses||[]).join('\n'))}</textarea>
          <label>Выгрузки</label>
          <textarea id="co-unloads" rows="3">${esc((c.unloadingAddresses||[]).join('\n'))}</textarea>
        </div>
        ${(c.id&&(isCust||isCarr))?((typeof counterpartyContractsTabHtml==='function'?counterpartyContractsTabHtml(c.id):'')+'<div id="co-contract-editor" class="co-editor-box"></div>'):''}
      ${cceSecClose()}
      ${cceSecOpen('portal','Портал и письма',false,isCust)}
        <div id="co-customer-fields" style="display:${isCust?'block':'none'}">
          <h4>Письма заказчику на e-mail</h4>
          <div class="co-email-list co-editor-span-full">
          ${[
            ['ask','Вопрос о дате оплаты'],
            ['notice','Уведомление о сроке оплаты'],
            ['remind','Напоминания об оплате (мягкое и жёсткое)'],
            ['arrive','Почта: письмо прибыло в отделение'],
            ['fail','Почта: неудачная попытка вручения'],
            ['manual','Письма по кнопкам (документы, счета, договоры, запросы, трек, чек)']
          ].map(([k,t])=>`<div class="co-email-item">
            <label class="check"><input type="checkbox" id="co-email-${k}" ${companyEmailNotifyEnabled(c,k)?'checked':''}/> ${t}</label>
            <details class="co-email-more" open><summary>Пример письма</summary><div class="co-email-text">${esc(emailTexts[k])}</div></details>
          </div>`).join('')}
          </div>
          <p class="hint">Снятая галочка — бот не отправляет это письмо заказчику, остальные продолжают уходить. Включить обратно можно здесь же.</p>
          <h4>Портал заказчика (самостоятельные заявки)</h4>
          <label class="check"><input type="checkbox" id="co-portal-enabled" ${c.portalEnabled?'checked':''}/> Разрешить вход в портал</label>
          <div class="form-pair">
            <div><label>Телефон для входа</label><input id="co-portal-phone" inputmode="tel" placeholder="+7…" value="${esc(c.portalPhone||contactPhone(c.contacts&&c.contacts[0])||'')}" /></div>
            <div><label>PIN (от 4 цифр)</label><input id="co-portal-pin" inputmode="numeric" maxlength="8" placeholder="${c.portalEnabled&&c.portalPhone?'новый PIN (пусто — без изменений)':'PIN'}" value="${esc(c.portalPin||'')}" /></div>
          </div>
          <p class="hint">Ссылка для этого заказчика: <a href="${esc(customerPortalPageUrl({companyId:c.id}))}" target="_blank" rel="noopener">${esc(customerPortalPageUrl({companyId:c.id}))}</a></p>
          <button type="button" class="secondary" id="co-portal-invite" style="margin:8px 0">Ссылка для регистрации заказчика</button>
          <p class="hint" id="co-portal-invite-last" hidden></p>
          <p class="hint">Одноразовая ссылка на 7 дней: заказчик сам задаёт PIN и входит в портал. Без SMS.</p>
          <p class="hint">Заявки идут на биржу с проверкой минимальной цены.</p>
        </div>
      ${cceSecClose()}
      ${cceSecOpen('park','Парк',false,isOwn||isCarr)}
        <div id="co-own-fleet" style="display:${isOwn?'block':'none'}">
          <h4>Водители фирмы (телефоны)</h4>
          <div class="hint" style="margin:0 0 4px">Парк «нашей фирмы» — ФИО и телефон. Правки сохраняются в справочник водителей.</div>
          <div id="co-own-drivers"></div>
          <h4 style="margin-top:12px">Авто парка</h4>
          <div class="hint" style="margin:0 0 4px">Тоннаж и ТО — вкладка «Авто» или кнопка «Ремонт и ТО».</div>
          <div id="co-own-vehicles"></div>
        </div>
        <div id="co-carrier-fields" style="display:${isCarr?'block':'none'}">
          <h4>ТС перевозчика</h4>
          <div id="co-vehicles"></div>
          <button type="button" class="secondary" id="co-add-veh">+ ТС</button>
          <h4>Водители перевозчика</h4>
          <div id="co-drivers"></div>
          <button type="button" class="secondary" id="co-add-drv">+ Водитель перевозчика</button>
        </div>
      ${cceSecClose()}
    `;
}

/** Налоговый блок карточки компании: система налогообложения и ставка (для «Итогов» заказа). */
function cceTaxSystemOptions(){
  return [['','Не задана'],['osno','ОСНО (налог с прибыли, 25%)'],['usn_income','УСН доходы (6%)'],['usn_profit','УСН доходы-расходы (15%)'],['ausn_income','АУСН доходы (8%)'],['ausn_profit','АУСН доходы-расходы (20%)'],['npd','НПД (4–6%)']];
}
function cceTaxFieldsHtml(c){
  const cur=String((c&&c.taxSystem)||'');
  const rate=(c&&c.taxRate!=null)?String(c.taxRate):'';
  return `<div id="co-tax-fields" class="co-editor-span-full">
    <label for="co-tax-system">Система налогообложения</label>
    <select id="co-tax-system">${cceTaxSystemOptions().map(([v,t])=>`<option value="${v}" ${cur===v?'selected':''}>${t}</option>`).join('')}</select>
    <label for="co-tax-rate">Ставка налога, %</label>
    <input id="co-tax-rate" inputmode="decimal" placeholder="например, 25" value="${esc(rate)}" />
    <p class="hint">Налог считается в «Итогах» заказа и в «Бухгалтерии»; в базу идут только расходы с первичкой (вид, номер, дата).</p>
  </div>`;
}
/** Значения налоговых полей из формы; пустой объект — поля не отрисованы (не затирать сохранённое). */
function cceTaxFieldsFromForm(){
  const sysEl=document.getElementById('co-tax-system');
  const rateEl=document.getElementById('co-tax-rate');
  if(!sysEl&&!rateEl) return {};
  const taxSystem=sysEl?String(sysEl.value||''):'';
  const raw=rateEl?String(rateEl.value||'').replace(',','.').trim():'';
  const n=raw===''?null:Number(raw);
  return {taxSystem, taxRate:(n!=null&&Number.isFinite(n)&&n>=0)?Math.round(n*100)/100:null};
}
