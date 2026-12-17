/* АРМАДА — реестр договоров contracts[] и шаблон договора перевозки грузов */

/* ==========================================================================
   Шаблон договора (по spaceId, хранится в state.docTemplates.spaces[spaceId].contract)
   Формат тела шаблона: одна строка — один блок; «# Заголовок» — раздел,
   «#! Заголовок» — раздел с новой страницы, «**текст**» — жирный,
   «{{block:req}}» / «{{block:sign}}» / «{{block:note}}» — блоки реквизитов,
   подписей и примечания. Подстановки — {{carrier.*}}, {{customer.*}},
   {{contract.*}}, {{payment.*}}, {{today}}.
   ========================================================================== */

const CONTRACT_TEMPLATE_ID = 'contract';

const CONTRACT_TEMPLATE_DEFAULT_BODY = `{{customer.intro}}, {{customer.representative}}, с одной стороны, и {{carrier.intro}}, {{carrier.representative}}, с другой стороны, заключили настоящий договор о нижеследующем:
# 1. Предмет Договора
Настоящий договор регулирует взаимоотношения Сторон при выполнении Перевозчиком поручений Заказчика по планированию, организации перевозок грузов автомобильным транспортом и транспортно-экспедиционному обслуживанию за счёт средств Заказчика по территории РФ.
# 2. Общие положения
2.1. Заказчик гарантирует, что он является владельцем груза либо уполномоченным агентом владельца груза и что он уполномочен принять и принимает условия данного договора не только в отношении себя, но также как агент от имени и по поручению владельца груза.
2.2. Перевозчик выступает от своего имени и имеет право на привлечение третьих лиц для выполнения своих обязательств по настоящему договору.
2.3. Перевозки осуществляются в соответствии с действующим законодательством РФ.
2.4. На каждую перевозку оформляется Заявка (электронная заказ-заявка — ЭЗЗ) в электронной форме в соответствии с частью 5 статьи 8 Федерального закона от 08.11.2007 № 259-ФЗ «Устав автомобильного транспорта и городского наземного электрического транспорта» (в редакции Федерального закона от 07.06.2025 № 140-ФЗ) и пунктами 10–15 Правил перевозок грузов автомобильным транспортом, утверждённых приказом Минтранса России от 15.10.2026 № 433. Заявка формируется и подписывается электронной подписью (УКЭП либо УНЭП физического лица, в том числе с использованием сервиса «Госключ»; в случаях, предусмотренных законодательством, — ПЭП; при подписании представителем — по доверенности, в том числе МЧД) и направляется Перевозчику через оператора электронного документооборота (сервис «Транспортный ЭДО» (АО «Точка») либо иного аккредитованного оператора ИС ЭПД) с направлением в государственную информационную систему электронных перевозочных документов (ГИС ЭПД). Перевозчик рассматривает и подписывает заявку и информирует Заказчика о её принятии или об отказе в принятии к исполнению в течение 3 (трёх) часов с момента поступления заявки в электронной форме. Заявка на бумажном носителе оформляется только в случаях, предусмотренных приказом Минтранса России от 01.06.2026 № 262. Если у подписанта Заказчика нет электронной подписи, Заказчик обеспечивает подписание документов уполномоченным лицом либо оформляет её в порядке, установленном законодательством.
2.5. Согласованная заявка является неотъемлемой частью настоящего договора.
2.6. По взаимному соглашению сторон Перевозчик может осуществить страхование груза по поручению и за счёт Заказчика. Страховая стоимость указывается в Заявке (Приложение № 1 к настоящему договору).
# 3. Обязанности сторон
3.1. Перевозчик обязан:
3.1.1. Определять типы и количество автомобилей, необходимых для осуществления перевозок грузов, в зависимости от объёма и характера груза и обеспечивать подачу транспортных средств к пунктам погрузки во время, указанное в заявке;
3.1.2. Подавать под погрузку исправные транспортные средства в состоянии, пригодном для перевозки данного вида груза;
3.1.3. Доставлять вверенный ему Заказчиком груз в пункт назначения, указанный в товаросопроводительной накладной, и выдавать его уполномоченному на получение груза лицу (грузополучателю), указанному в заявке;
3.1.4. Рассматривать, подписывать заявку (заказ) и информировать Заказчика о принятии или об отказе в принятии её к исполнению в течение 3 (трёх) часов с момента поступления заявки в электронной форме (3 календарных дней — для заявки на бумажном носителе), а предоставление автотранспорта или невозможность осуществления перевозки подтверждать не позднее чем за 24 часа до подачи транспортного средства, а если заявка поступила менее чем за 24 часа до подачи — в течение 3 (трёх) часов с момента её поступления.
3.2. Заказчик обязан:
3.2.1. Подавать заявку на перевозку в письменном виде через оператора электронного документооборота (Транспортный ЭДО), с подтверждением от Перевозчика её получения, не позднее чем за пять рабочих дней до планируемой даты начала перевозки, если в результате переговоров на конкретную перевозку не оговорены иные сроки размещения заявки на перевозку;
3.2.2. Предоставлять в пунктах погрузки/разгрузки водителям и другим представителям Перевозчика телефонную связь для служебного пользования;
3.2.3. Обеспечить возможность получения водителем-экспедитором груза к перевозке по предъявлении путевого листа (в том числе электронного, заверенного УКЭП Перевозчика) и документа, удостоверяющего личность водителя-экспедитора. В случае необходимости предъявления других документов для получения груза к перевозке Заказчик обязан предоставить их Перевозчику заблаговременно до начала перевозки;
3.2.4. Обеспечить погрузку/разгрузку транспортного средства Перевозчика в нормативные сроки, оговорённые в заявке;
3.2.5. При задержке погрузочных работ по вине Заказчика принимать необходимые меры для обеспечения водителей автотранспортных средств, выделенных для перевозки груза, нормальными условиями проживания;
3.2.6. В случае необходимости оказать помощь водителю-экспедитору в креплении груза;
3.2.7. Обеспечить в пункте погрузки оформление необходимых товаросопроводительных документов на груз (при наличии) и предъявление груза к перевозке с оформлением транспортной накладной (ЭТрН) в порядке, предусмотренном пунктом 3.2.9 настоящего договора;
3.2.8. Произвести оплату за перевозку груза, за работу и услуги, выполняемые Перевозчиком по заявке Заказчика, в сроки и размере, согласованные в заявке;
**3.2.9. Заказчик (грузоотправитель) обязан сформировать, подписать и направить в ГИС ЭПД через оператора ЭДО электронную транспортную накладную (ЭТрН) в соответствии с частью 1 статьи 8 и статьёй 18.1 Федерального закона от 08.11.2007 № 259-ФЗ (в редакции Федерального закона от 07.06.2025 № 140-ФЗ) и пунктами 21, 43 и 46 Правил перевозок грузов автомобильным транспортом (приказ Минтранса России от 15.10.2026 № 433) — до начала перевозки (погрузки) груза. К подписанию ЭТрН применяются те же требования, что к заявке (пункт 2.4). Транспортная накладная на бумажном носителе оформляется только в случаях, предусмотренных приказом Минтранса России от 01.06.2026 № 262.**
**Заказчик несёт ответственность за полноту и достоверность сведений, указанных в ЭТрН. При непредставлении ЭТрН Перевозчик вправе не приступать к перевозке; возникший по этой причине простой оплачивается Заказчиком по тарифу, согласованному в заявке.**
3.3. Приёмка (погрузка) и сдача (выгрузка) груза осуществляется Заказчиком с соблюдением положений, установленных транспортными Уставами и Правилами.
# 4. Расчёты за перевозку
4.1. Расчёты между Заказчиком и Перевозчиком производятся на основании договорной цены, указанной в заявке.
4.2. В течение 3 (трёх) дней после окончания перевозки Перевозчик направляет Заказчику счёт и акт выполненных работ (УПД) в электронной форме через систему электронного документооборота. Транспортная накладная (ЭТрН) и иные перевозочные документы формируются, подписываются и передаются Сторонами в электронной форме через систему ЭДО и ГИС ЭПД; представление их оригиналов или копий на бумажном носителе не требуется. Заказчик оплачивает счёт {{payment.clause}}. По согласованию сторон возможна предоплата перевозок на основании выставленного счёта.
4.3. Расчёт за выполненную перевозку и услуги производится Заказчиком без вычетов или отнесения на счёт любой претензии, контрпретензии или зачёта при условии предоставления Перевозчиком акта выполненных работ (УПД) и счёта, а также наличия подписанной в системе ЭДО транспортной накладной (ЭТрН); копии документов на бумажном носителе не требуются. Дополнительные расходы Перевозчика возмещаются Заказчиком при их письменном согласовании Сторонами.
4.4. Все банковские расходы и расходы по переводу покрываются Заказчиком.
4.5. За несвоевременную оплату перевозки Заказчик обязан оплатить пени в размере 0,5% от стоимости перевозки, но не менее 300 (трёхсот) рублей за каждый день просрочки.
4.6. Оплата неустойки не освобождает Заказчика от оплаты по обязательствам.
4.7. При просрочке оплаты более 5 (пяти) банковских дней Перевозчик вправе приостановить приём новых заявок и выполнение перевозок по настоящему договору до полного погашения задолженности и уплаты пеней, уведомив об этом Заказчика (в том числе в системе ЭДО). Приостановка не освобождает Заказчика от обязанности оплатить перевозку и пени и не является нарушением обязательств Перевозчика.
# 5. Ответственность сторон
5.1. Заказчик ответственен:
5.1.1. За сверхнормативные простои автомашины при погрузочно-разгрузочных операциях, а также простоях, вызванных несоответствием данных, указанных в Заявке, реальному состоянию груза. Заказчик оплачивает простой по согласованному в Заявке тарифу.
5.1.2. За отсутствие или несвоевременное предоставление Перевозчику полной и достоверной информации для осуществления перевозки. В случае предоставления недостоверной информации Заказчик будет ответственен за все риски и дополнительные расходы, понесённые Перевозчиком.
5.1.3. За непредъявление груза к месту погрузки в течение 1 дня после установленного заявкой срока, а также неиспользование поданных транспортных средств в течение 1 дня после подачи на место погрузки (отказа от перевозки) уплачивает Перевозчику штраф в размере 20% стоимости перевозки непредъявленного груза и компенсирует затраты Перевозчика по оформлению разрешения на перевозку крупногабаритного и тяжеловесного груза, которое оформлялось для выполнения данной перевозки.
5.1.4. За перенос даты погрузки менее чем за 12 ч до указанной даты погрузки в Заявке на перевозку Заказчик оплачивает Перевозчику простой автомашины по согласованному в Заявке тарифу.
5.2. Перевозчик ответственен:
5.2.1. За порчу или утрату груза, произошедшую по вине Перевозчика в процессе перевозки.
5.2.2. За перенос даты погрузки менее чем за 12 ч до указанной даты погрузки в Заявке на перевозку Перевозчик оплачивает Заказчику штрафные санкции по согласованному в Заявке тарифу.
5.2.3. За отсутствие или несвоевременное предоставление Заказчику полной и достоверной информации по ходу исполнения перевозки и состоянию груза. В случае предоставления недостоверной информации Перевозчик будет ответственен за дополнительные расходы, понесённые Заказчиком.
5.3. Каждая из Сторон должна исполнять свои обязательства надлежащим образом, оказывая другой стороне всевозможное содействие в исполнении ею своих обязательств.
5.4. Сторона, нарушившая свои обязательства по Договору, должна без промедления устранить эти нарушения.
5.5. В случае если пропажа или порча груза, или неподача автотранспорта в установленное время наступили по причине обстоятельств непреодолимой силы, что должно быть подтверждено соответствующими официальными документами, а также в случае установленных ст. 36 Устава автомобильного транспорта и городского наземного электрического транспорта, то Перевозчик освобождается от уплаты штрафных санкций, предусмотренных настоящим Договором.
5.6. По всем вопросам, не оговорённым настоящим Договором, взаимоотношения Сторон регулируют ФЗ РФ от 08.11.2007 № 259-ФЗ «Устав автомобильного транспорта и городского наземного электрического транспорта», Правилами перевозок грузов автомобильным транспортом, утверждёнными приказом Минтранса России от 15.10.2026 № 433, Гражданским кодексом РФ и другими нормативными актами Российской Федерации.
# 6. Дополнительные условия
6.1. Стороны будут нести ответственность за полное или частичное несоблюдение любой из своих обязанностей по настоящему договору, если неисполнение будет являться следствием действий или бездействия одной из Сторон или их контрагентов, повлекших убытки, подтверждённые документально.
6.2. Стороны могут быть освобождены от ответственности за частичное или полное неисполнение обязательств по настоящему Договору, если докажут, что оно было вызвано действием обстоятельств непреодолимой силы (форс-мажор).
# 7. Разрешение споров
7.1. При возникновении споров или разногласий, которые могут возникнуть в процессе выполнения условий настоящего договора, а также касательно действительности договора, Перевозчик и Заказчик будут стараться регулировать их путём переговоров или обмена письмами.
7.2. Если вышеуказанными средствами разрешение споров не достигается, они подлежат рассмотрению в арбитражном суде города Санкт-Петербурга в установленном законом порядке.
# 8. Сроки действия договора
8.1. Данный договор вступает в силу с момента подписания.
8.1.1. {{contract.termDates}} {{contract.autorenewText}}
8.2. Данный договор может быть изменён или дополнен при условии письменного согласия обеих Сторон.
8.3. {{contract.edoClause}}
8.4. {{contract.edoRights}}
#! 9. Адреса и банковские реквизиты сторон
{{block:req}}
{{block:sign}}
{{block:note}}`;

function defaultContractTemplateBody() {
  return CONTRACT_TEMPLATE_DEFAULT_BODY;
}

const CONTRACT_TEMPLATE_EXTRA_VARS = [
  { key: '{{contract.subject}}', label: 'Предмет договора', hint: 'Как в карточке: «Договор перевозки грузов»' },
  { key: '{{contract.subjectLine}}', label: 'Предмет в шапке', hint: 'Без слова «Договор»: «перевозки грузов»' },
  { key: '{{contract.city}}', label: 'Город', hint: 'Из адреса нашей компании' },
  { key: '{{contract.dateLong}}', label: 'Дата прописью', hint: '«14» декабря 2026 г.' },
  { key: '{{contract.termDates}}', label: 'Срок действия', hint: '«Срок действия договора с … по …» по полю «Действует до»' },
  { key: '{{contract.autorenewText}}', label: 'Автопродление', hint: 'Текст продления / прекращения по галочке «Автопродление»' },
  { key: '{{contract.edoClause}}', label: 'ЭДО (п. 8.3)', hint: 'Текст о форме подписания по галочке «ЭДО»' },
  { key: '{{contract.edoRights}}', label: 'ЭДО (п. 8.4)', hint: 'Текст о юридической силе по галочке «ЭДО»' },
  { key: '{{contract.autorenew}}', label: 'Автопродление (да/нет)', hint: 'Значение галочки' },
  { key: '{{contract.edo}}', label: 'ЭДО (да/нет)', hint: 'Значение галочки' },
  { key: '{{payment.clause}}', label: 'Условие оплаты в п. 4.2', hint: '«в течение 4 (четырёх) банковских дней с даты окончания перевозки»' },
  { key: '{{payment.description}}', label: 'Условие оплаты (текст)', hint: 'Текст из поля «Условия оплаты» карточки' },
  { key: '{{payment.mode}}', label: 'Режим оплаты', hint: 'bank_days_after_end / per_order / …' },
  { key: '{{payment.days}}', label: 'Дней на оплату', hint: 'Число из карточки, если задано' },
];

const CONTRACT_TEMPLATE_VAR_GROUPS = [
  {
    title: 'Наша компания — Перевозчик',
    vars: [
      { key: '{{carrier.name}}', label: 'Название', hint: 'Как в карточке: ООО «Армада»' },
      { key: '{{carrier.fullName}}', label: 'Полное наименование', hint: 'Для преамбулы: Общество с ограниченной ответственностью …' },
      { key: '{{carrier.intro}}', label: 'Представление стороны', hint: 'Полное наименование + «именуемое в дальнейшем «Перевозчик»»' },
      { key: '{{carrier.representative}}', label: 'В лице…', hint: 'Должность, ФИО директора и основание' },
      { key: '{{carrier.inn}}', label: 'ИНН', hint: 'Из «Профиль компании»' },
      { key: '{{carrier.kpp}}', label: 'КПП', hint: 'Из «Профиль компании»' },
      { key: '{{carrier.ogrn}}', label: 'ОГРН', hint: 'Из «Профиль компании»' },
      { key: '{{carrier.address}}', label: 'Юр. адрес', hint: 'Из «Профиль компании»' },
      { key: '{{carrier.postalAddress}}', label: 'Почтовый адрес', hint: 'Если не заполнен — юридический' },
      { key: '{{carrier.director}}', label: 'Директор', hint: 'ФИО полностью' },
      { key: '{{carrier.directorShort}}', label: 'Директор (кратко)', hint: 'Для подписей: Иванов И. И.' },
      { key: '{{carrier.directorPosition}}', label: 'Должность', hint: 'Генеральный директор' },
      { key: '{{carrier.phone}}', label: 'Телефон', hint: 'Из контактов / профиля' },
      { key: '{{carrier.email}}', label: 'E-mail', hint: 'Из контактов / профиля' },
      { key: '{{carrier.bankName}}', label: 'Банк', hint: 'Из банковских реквизитов' },
      { key: '{{carrier.bankAccount}}', label: 'Р/с', hint: 'Расчётный счёт' },
      { key: '{{carrier.bankCorrAccount}}', label: 'К/с', hint: 'Корреспондентский счёт' },
      { key: '{{carrier.bankBik}}', label: 'БИК', hint: 'БИК банка' },
      { key: '{{carrier.edoId}}', label: 'Идентификатор ЭДО', hint: 'Из профиля компании, если заполнен' },
    ],
  },
  {
    title: 'Контрагент — Заказчик',
    vars: [
      { key: '{{customer.name}}', label: 'Название', hint: 'Из карточки контрагента' },
      { key: '{{customer.fullName}}', label: 'Полное наименование', hint: 'Для преамбулы' },
      { key: '{{customer.intro}}', label: 'Представление стороны', hint: 'Полное наименование + «именуемое в дальнейшем «Заказчик»»' },
      { key: '{{customer.representative}}', label: 'В лице…', hint: 'Должность, ФИО директора и основание' },
      { key: '{{customer.inn}}', label: 'ИНН', hint: 'Из карточки контрагента' },
      { key: '{{customer.kpp}}', label: 'КПП', hint: 'Из карточки контрагента' },
      { key: '{{customer.ogrn}}', label: 'ОГРН', hint: 'Из карточки контрагента' },
      { key: '{{customer.address}}', label: 'Юр. адрес', hint: 'Из карточки контрагента' },
      { key: '{{customer.postalAddress}}', label: 'Почтовый адрес', hint: 'Если не заполнен — юридический' },
      { key: '{{customer.director}}', label: 'Директор', hint: 'ФИО полностью' },
      { key: '{{customer.directorShort}}', label: 'Директор (кратко)', hint: 'Для подписей' },
      { key: '{{customer.directorPosition}}', label: 'Должность', hint: 'Генеральный директор' },
      { key: '{{customer.phone}}', label: 'Телефон', hint: 'Из контактов / карточки' },
      { key: '{{customer.email}}', label: 'E-mail', hint: 'Из контактов / карточки' },
      { key: '{{customer.bankName}}', label: 'Банк', hint: 'Из банковских реквизитов' },
      { key: '{{customer.bankAccount}}', label: 'Р/с', hint: 'Расчётный счёт' },
      { key: '{{customer.bankCorrAccount}}', label: 'К/с', hint: 'Корреспондентский счёт' },
      { key: '{{customer.bankBik}}', label: 'БИК', hint: 'БИК банка' },
      { key: '{{customer.edoId}}', label: 'Идентификатор ЭДО', hint: 'Из карточки, если заполнен' },
    ],
  },
  {
    title: 'Поля договора',
    vars: [
      { key: '{{contract.number}}', label: 'Номер договора', hint: 'Из карточки; пусто — «б/н»' },
      { key: '{{contract.date}}', label: 'Дата договора', hint: 'ГГГГ-ММ-ДД' },
      { key: '{{contract.dateRu}}', label: 'Дата (ДД.ММ.ГГГГ)', hint: '14.12.2026' },
      { key: '{{contract.validUntil}}', label: 'Действует до', hint: 'ГГГГ-ММ-ДД; пусто — бессрочный' },
      { key: '{{contract.validUntilRu}}', label: 'Действует до (ДД.ММ.ГГГГ)', hint: '14.12.2027' },
      { key: '{{today}}', label: 'Сегодня', hint: 'Дата печати' },
      ...CONTRACT_TEMPLATE_EXTRA_VARS,
    ],
  },
  {
    title: 'Блоки (отдельной строкой)',
    vars: [
      { key: '{{block:req}}', label: 'Реквизиты сторон', hint: 'Две колонки: Заказчик / Перевозчик — адреса, ИНН, банк' },
      { key: '{{block:sign}}', label: 'Подписи сторон', hint: 'Должность и ФИО директоров' },
      { key: '{{block:note}}', label: 'Примечание', hint: 'Про ЭДО / бумажные экземпляры — по галочке «ЭДО»' },
    ],
  },
];

function contractTemplateVarGroups() {
  return CONTRACT_TEMPLATE_VAR_GROUPS;
}

function contractTemplateSpaceId(spaceId) {
  const raw = spaceId || (typeof currentSpaceId === 'function' ? currentSpaceId() : '') || '';
  return String(raw || '').trim();
}

function contractTemplateRecord(spaceId) {
  const sid = contractTemplateSpaceId(spaceId);
  if (!sid || typeof getDocTemplateRecord !== 'function') return null;
  return getDocTemplateRecord(sid, CONTRACT_TEMPLATE_ID);
}

function getContractTemplateBody(spaceId) {
  const rec = contractTemplateRecord(spaceId);
  if (rec && rec.body) return String(rec.body);
  return defaultContractTemplateBody();
}

function saveContractTemplateBody(spaceId, body) {
  const sid = contractTemplateSpaceId(spaceId);
  if (!sid || typeof setDocTemplateBody !== 'function') return false;
  return setDocTemplateBody(sid, CONTRACT_TEMPLATE_ID, body);
}

function hasCustomContractTemplate(spaceId) {
  const rec = contractTemplateRecord(spaceId);
  return !!(rec && rec.body);
}

function canManageContractTemplates(spaceId) {
  const sid = contractTemplateSpaceId(spaceId);
  if (!sid) return false;
  if (typeof currentAdmin === 'undefined' || !currentAdmin) return false;
  if (typeof isSuperAdmin === 'function' && isSuperAdmin()) return true;
  const sp = typeof findSpaceById === 'function'
    ? findSpaceById(sid)
    : (((typeof state !== 'undefined' && state && state.spaces) || []).find(s => s && s.id === sid) || null);
  if (!sp || !sp.adminId) return true;
  return String(sp.adminId) === String(currentAdmin.id || '');
}

/** Демо-договор, если в кабинете ещё нет договоров (для превью шаблона). */
function contractTemplateSampleContract(spaceId) {
  const sid = contractTemplateSpaceId(spaceId);
  const list = ((typeof state !== 'undefined' && state && state.contracts) || []).filter(c => c && c.id);
  // для превью шаблона — основные договоры (не договоры-заявки): иначе первым «active» окажется заявка
  const inSpaceAll = list.filter(c => !sid || !c.spaceId || c.spaceId === sid);
  const inSpace = inSpaceAll.filter(c => !c.orderId && !c.parentContractId);
  const pool = inSpace.length ? inSpace : inSpaceAll;
  const pick = pool.find(c => c.status === 'sent') || pool.find(c => c.status === 'active') || pool[0] || null;
  if (pick) return pick;
  const our = typeof ownCompanyForSpaceId === 'function' && sid
    ? ownCompanyForSpaceId(sid)
    : (typeof currentOwnCompany === 'function' ? currentOwnCompany() : null);
  const cp = ((typeof state !== 'undefined' && state && state.companies) || [])
    .find(c => c && c.id && c.id !== (our && our.id) && typeof companyHasRole === 'function' && companyHasRole(c, 'customer')) || null;
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: 'ctr-template-demo',
    contractNumber: 'б/н',
    contractDate: today,
    validUntil: typeof addYearsToContractDate === 'function' ? addYearsToContractDate(today, 1) : '',
    subject: 'Договор перевозки грузов',
    ourCompanyId: our && our.id || null,
    counterpartyId: cp && cp.id || null,
    paymentTerms: { mode: 'bank_days_after_end', days: 4, description: 'Оплата в течение 4 банковских дней с даты окончания перевозки' },
    status: 'sent',
    type: 'carriage',
    autorenew: true,
    edo: true,
    spaceId: sid || null,
  };
}

/* ------------------------------ утилиты ------------------------------ */

function contractEscapeHtml(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const CONTRACT_MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

function contractDateLongRu(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(contractDateOnly(iso));
  if (!m) return String(iso || '');
  const d = String(+m[3]).padStart(2, '0');
  return `«${d}» ${CONTRACT_MONTHS_GEN[+m[2] - 1] || ''} ${m[1]} г.`;
}

function contractNumWordGenitive(n) {
  const num = Math.abs(Math.round(Number(n) || 0));
  const ones = ['ноля', 'одного', 'двух', 'трёх', 'четырёх', 'пяти', 'шести', 'семи', 'восьми', 'девяти'];
  const teens = ['десяти', 'одиннадцати', 'двенадцати', 'тринадцати', 'четырнадцати', 'пятнадцати', 'шестнадцати', 'семнадцати', 'восемнадцати', 'девятнадцати'];
  const tens = ['', 'десяти', 'двадцати', 'тридцати', 'сорока', 'пятидесяти', 'шестидесяти', 'семидесяти', 'восьмидесяти', 'девяноста'];
  if (num < 10) return ones[num];
  if (num < 20) return teens[num - 10];
  if (num < 100) {
    const t = Math.floor(num / 10);
    const o = num % 10;
    return tens[t] + (o ? ` ${ones[o]}` : '');
  }
  return String(num);
}

function contractFioParts(fio) {
  return String(fio || '').trim().replace(/\./g, '. ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
}

function contractRuSurnameGenitive(s) {
  const low = s.toLowerCase();
  if (/(ский|цкий)$/.test(low)) return s.slice(0, -2) + 'ого';
  if (/(ый|ой|ий)$/.test(low)) return s.slice(0, -2) + 'ого';
  if (/(ская|цкая|ая)$/.test(low)) return s.slice(0, -2) + 'ой';
  if (/(яя)$/.test(low)) return s.slice(0, -2) + 'ей';
  if (/(ова|ева|ина|ына)$/.test(low)) return s.slice(0, -1) + 'ой';
  if (/[бвгджзклмнпрстфхцчшщ]$/.test(low)) return s + 'а';
  if (/ь$/.test(low)) return s.slice(0, -1) + 'я';
  if (/я$/.test(low)) return s.slice(0, -1) + 'и';
  if (/а$/.test(low)) return s.slice(0, -1) + 'ы';
  return s;
}

function contractRuNameGenitive(s) {
  const low = s.toLowerCase();
  if (low === 'пётр' || low === 'петр') return 'Петра';
  if (/ий$/.test(low)) return s.slice(0, -2) + 'ия';
  if (/й$/.test(low)) return s.slice(0, -1) + 'я';
  if (/я$/.test(low)) return s.slice(0, -1) + 'и';
  if (/а$/.test(low)) return s.slice(0, -1) + 'ы';
  if (/ь$/.test(low)) return s.slice(0, -1) + 'я';
  if (/[бвгджзклмнпрстфхцчшщ]$/.test(low)) return s + 'а';
  return s;
}

function contractRuPatronymicGenitive(s) {
  const low = s.toLowerCase();
  if (/ич$/.test(low)) return s + 'а';
  if (/на$/.test(low)) return s.slice(0, -1) + 'ы';
  return s;
}

function contractRuFioGenitive(fio) {
  const parts = contractFioParts(fio);
  if (!parts.length) return '';
  return parts.map((p, i) => {
    if (/^[А-ЯЁ]\.$/.test(p)) return p;
    if (i === 0) return contractRuSurnameGenitive(p);
    if (i === 1) return contractRuNameGenitive(p);
    if (i === 2) return contractRuPatronymicGenitive(p);
    return p;
  }).join(' ');
}

function contractFioShort(fio) {
  const parts = contractFioParts(fio);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0];
  const initials = [];
  for (let i = 1; i < parts.length; i++) {
    const p = parts[i];
    if (/^[А-ЯЁ]\.$/.test(p)) initials.push(p);
    else if (/^[А-ЯЁ]\.[А-ЯЁ]\.$/.test(p)) {
      initials.push(p[0] + '.');
      initials.push(p[2] + '.');
    } else if (/^[А-ЯЁ]/.test(p)) initials.push(p[0] + '.');
  }
  return [parts[0], ...initials].join(' ');
}

function contractPersonGender(fio) {
  const parts = contractFioParts(fio);
  const last = parts[parts.length - 1] || '';
  if (/на$/i.test(last) || /(овна|евна|ична|инична)$/i.test(last)) return 'female';
  return 'male';
}

function contractRuPositionGenitive(pos) {
  const raw = String(pos || '').trim();
  if (!raw) return 'Генерального директора';
  const map = {
    'генеральный директор': 'Генерального директора',
    'директор': 'Директора',
    'исполнительный директор': 'Исполнительного директора',
    'коммерческий директор': 'Коммерческого директора',
    'президент': 'Президента',
    'индивидуальный предприниматель': 'Индивидуального предпринимателя',
    'руководитель': 'Руководителя',
  };
  const low = raw.toLowerCase();
  if (map[low]) return map[low];
  const nounMap = {
    'директор': 'директора',
    'предприниматель': 'предпринимателя',
    'президент': 'президента',
    'руководитель': 'руководителя',
  };
  return raw.split(/\s+/).map(w => {
    const wl = w.toLowerCase();
    if (/ый$/.test(wl)) return w.slice(0, -2) + 'ого';
    if (/ий$/.test(wl)) return w.slice(0, -2) + 'его';
    if (/ой$/.test(wl)) return w.slice(0, -2) + 'ого';
    if (nounMap[wl]) {
      const repl = nounMap[wl];
      return w[0] === w[0].toUpperCase() ? repl.charAt(0).toUpperCase() + repl.slice(1) : repl;
    }
    return w;
  }).join(' ');
}

function contractFullLegalName(raw) {
  const s = String(raw || '').trim();
  if (!s) return '—';
  const m = /^(ООО|АО|ПАО|ЗАО|НАО|ИП)\s*[«"']?(.+?)[»"']?$/i.exec(s);
  if (m) {
    const kind = m[1].toUpperCase();
    const name = m[2].replace(/^[«"']+|[»"']+$/g, '').trim();
    if (kind === 'ИП') return `Индивидуальный предприниматель ${name}`;
    const map = {
      ООО: 'Общество с ограниченной ответственностью',
      АО: 'Акционерное общество',
      ПАО: 'Публичное акционерное общество',
      ЗАО: 'Закрытое акционерное общество',
      НАО: 'Непубличное акционерное общество',
    };
    if (map[kind]) return `${map[kind]} «${name}»`;
  }
  return s;
}

function contractIsIp(name) {
  return /^ИП\b/i.test(String(name || '').trim()) || /^Индивидуальный предприниматель\b/i.test(String(name || '').trim());
}

function contractPartyIntro(p, roleWord) {
  if (!p || !p.name) return `—, именуемое в дальнейшем «${roleWord}»`;
  if (contractIsIp(p.name)) return `${p.fullName}, именуемый в дальнейшем «${roleWord}»`;
  return `${p.fullName}, именуемое в дальнейшем «${roleWord}»`;
}

function contractPartyRepresentative(p) {
  const pp = p || {};
  if (contractIsIp(pp.name)) {
    const bg = contractPersonGender(pp.director);
    const act = bg === 'female' ? 'действующая' : 'действующий';
    return `${act} на основании ${pp.basis || 'свидетельства о государственной регистрации'}`;
  }
  if (!pp.director) return 'в лице уполномоченного представителя, действующего на основании доверенности';
  const pos = contractRuPositionGenitive(pp.directorPosition || 'Генеральный директор');
  const fio = contractRuFioGenitive(pp.director);
  const act = contractPersonGender(pp.director) === 'female' ? 'действующей' : 'действующего';
  return `в лице ${pos} ${fio}, ${act} на основании ${pp.basis || 'Устава'}`;
}

function contractFormatPhoneRu(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (!/^[\d\s()+\-]+$/.test(s)) return s;
  let d = s.replace(/\D/g, '');
  if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1);
  if (d.length === 10) d = '7' + d;
  if (d.length === 11 && d[0] === '7') {
    return `+7 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9, 11)}`;
  }
  return s;
}

function contractCityFromAddress(addr) {
  const s = String(addr || '');
  if (/Санкт-Петербург/i.test(s)) return 'г. Санкт-Петербург';
  if (/Москва/i.test(s)) return 'г. Москва';
  const m = /г\.\s*([А-ЯЁ][А-Яа-яЁё\- ]+)/.exec(s);
  if (m) return 'г. ' + m[1].trim().replace(/[,;].*$/, '');
  return 'г. Санкт-Петербург';
}

function contractPaymentDescriptionClause(desc) {
  let s = String(desc || '').trim().replace(/[.]+$/, '');
  s = s.replace(/^Оплата\s+/i, '');
  if (/^[А-ЯЁ]/.test(s)) s = s.charAt(0).toLowerCase() + s.slice(1);
  return s;
}

function contractPaymentClause(pt) {
  const p = normalizeContractPaymentTerms(pt);
  const d = p.days;
  const daysTxt = d != null && d > 0 ? `${d} (${contractNumWordGenitive(d)})` : '';
  if (p.mode === 'bank_days_after_end') {
    if (daysTxt) return `в течение ${daysTxt} банковских дней с даты окончания перевозки`;
    return contractPaymentDescriptionClause(p.description) || 'с даты окончания перевозки';
  }
  if (p.mode === 'calendar_days_after_end') {
    if (daysTxt) return `в течение ${daysTxt} календарных дней с даты окончания перевозки`;
    return contractPaymentDescriptionClause(p.description) || 'с даты окончания перевозки';
  }
  if (p.mode === 'per_order') return 'в сроки, согласованные в заявке';
  if (p.mode === 'month_day') {
    const day = d != null && d > 0 ? d : 10;
    return `до ${day}-го числа месяца, следующего за месяцем перевозки`;
  }
  if (p.mode === 'prepay') return 'предоплатой 100% до погрузки';
  if (p.mode === 'fact') return 'по факту (в течение 1–3 банковских дней после документов)';
  const fromDesc = contractPaymentDescriptionClause(p.description);
  if (fromDesc) {
    if (/^(в|во|до|по|на|со)\s/i.test(fromDesc)) return fromDesc;
    return `на условиях: ${fromDesc}`;
  }
  return 'в сроки, согласованные в заявке';
}

function contractSubjectLine(subject) {
  const s = String(subject || '').trim();
  if (!s) return 'перевозки грузов';
  const m = /^Договор\s+(.+)$/i.exec(s);
  if (m) return m[1].trim();
  return s;
}

/* --------------------------- стороны и контекст --------------------------- */

function contractResolveParty(company, space, opts) {
  const c = company && typeof company === 'object' ? company : {};
  const contacts = Array.isArray(c.contacts) ? c.contacts : [];
  const primary = contacts.find(x => x && x.isPrimary) || contacts[0] || null;
  const dirContact = contacts.find(x => x && /директор|руководител|президент/i.test(String(x.title || ''))) || null;
  let director = String(c.director || c.directorName || c.ceo || '').trim();
  let directorPosition = String(c.directorPosition || '').trim();
  if (!director && dirContact) {
    director = String(dirContact.name || '').trim();
    if (!directorPosition) directorPosition = String(dirContact.title || '').trim();
  }
  if (!director && space && opts && opts.isOur && String(space.ownCompanyId || '') === String(c.id || '')) {
    const sd = String(space.director || '').trim();
    if (sd) director = sd;
  }
  if (!directorPosition) directorPosition = 'Генеральный директор';
  const phones = [];
  if (c.phone) phones.push(c.phone);
  if (Array.isArray(c.phones)) c.phones.forEach(p => {
    if (typeof p === 'string') phones.push(p);
    else if (p && p.number) phones.push(p.number);
  });
  if (primary && Array.isArray(primary.phones)) primary.phones.forEach(p => { if (p && p.number) phones.push(p.number); });
  if (space && opts && opts.isOur && space.phone) phones.push(space.phone);
  const phone = contractFormatPhoneRu(phones.find(Boolean) || '');
  const email = String(c.email || c.docEmail || (primary && primary.email) || '').trim();
  const name = String(c.name || '').trim() || (space && opts && opts.isOur ? String(space.name || '').trim() : '') || '—';
  const address = String(c.address || '').trim() || (space && opts && opts.isOur ? String(space.address || '').trim() : '');
  const postalAddress = String(c.postalAddress || '').trim() || address;
  const bank = c.bank && typeof c.bank === 'object' ? c.bank : {};
  const inn = String(c.inn || (space && opts && opts.isOur ? space.inn || '' : '') || '').trim();
  const kpp = String(c.kpp || (space && opts && opts.isOur ? space.kpp || '' : '') || '').trim();
  const ogrn = String(c.ogrn || (space && opts && opts.isOur ? space.ogrn || '' : '') || '').trim();
  return {
    id: c.id || null,
    name,
    fullName: contractFullLegalName(name),
    inn,
    kpp,
    ogrn,
    address,
    postalAddress,
    phone,
    email,
    director,
    directorShort: director ? contractFioShort(director) : '',
    directorPosition,
    basis: String(c.directorBasis || '').trim() || 'Устава',
    bankName: String(bank.bankName || bank.name || '').trim(),
    bankAccount: String(bank.bankAccount || bank.account || '').trim(),
    bankCorrAccount: String(bank.bankCorrAccount || bank.corrAccount || '').trim(),
    bankBik: String(bank.bankBik || bank.bik || '').trim(),
    edoId: String(c.edoParticipantId || c.edoId || '').trim(),
  };
}

function contractTemplateParties(contract, opts) {
  const c = contract && typeof contract === 'object' ? contract : {};
  const o = opts || {};
  const spaceId = String(o.spaceId || c.spaceId || (typeof currentSpaceId === 'function' ? currentSpaceId() : '') || '').trim() || null;
  const space = (typeof findSpaceById === 'function' && spaceId ? findSpaceById(spaceId) : null)
    || (((typeof state !== 'undefined' && state && state.spaces) || []).find(s => s && s.id === spaceId) || null);
  const findCo = id => (id && typeof findCompanyById === 'function' ? findCompanyById(id) : null);
  let ourCo = o.ourCompany || findCo(c.ourCompanyId)
    || (spaceId && typeof ownCompanyForSpaceId === 'function' ? ownCompanyForSpaceId(spaceId) : null)
    || (typeof currentOwnCompany === 'function' ? currentOwnCompany() : null);
  if (!ourCo && space) {
    ourCo = {
      id: space.ownCompanyId || 'space-own',
      name: space.name || '',
      inn: space.inn || '',
      kpp: space.kpp || '',
      ogrn: space.ogrn || '',
      address: space.address || '',
      director: space.director || space.adminName || '',
      contacts: space.adminName ? [{ title: 'Генеральный директор', name: space.adminName, isPrimary: true }] : [],
    };
  }
  let cpCo = o.counterparty || findCo(c.counterpartyId);
  if (!cpCo && c.counterpartyName) cpCo = { name: c.counterpartyName };
  if (!cpCo) cpCo = { name: '—' };
  const ourRoles = Array.isArray(ourCo.roles) ? ourCo.roles : [];
  const cpRoles = Array.isArray(cpCo.roles) ? cpCo.roles : [];
  const ourIsCarrier = ourRoles.includes('carrier') || ourRoles.includes('own') || !cpRoles.includes('carrier');
  const ourParty = contractResolveParty(ourCo, space, { isOur: true });
  const cpParty = contractResolveParty(cpCo, space, { isOur: false });
  return {
    spaceId,
    space,
    ourCompany: ourCo,
    counterparty: cpCo,
    brand: ourParty,
    carrier: ourIsCarrier ? ourParty : cpParty,
    customer: ourIsCarrier ? cpParty : ourParty,
    rolesSwapped: !ourIsCarrier,
  };
}

function contractPartyVars(prefix, p, roleWord) {
  const out = {};
  const set = (k, v) => { out[`{{${prefix}.${k}}}`] = v == null ? '' : String(v); };
  set('name', p.name);
  set('shortName', p.name);
  set('fullName', p.fullName);
  set('intro', contractPartyIntro(p, roleWord));
  set('representative', contractPartyRepresentative(p));
  set('inn', p.inn);
  set('kpp', p.kpp);
  set('ogrn', p.ogrn);
  set('address', p.address);
  set('postalAddress', p.postalAddress);
  set('director', p.director);
  set('directorShort', p.directorShort);
  set('directorPosition', p.directorPosition);
  set('directorPositionGen', contractRuPositionGenitive(p.directorPosition));
  set('directorGen', p.director ? contractRuFioGenitive(p.director) : '');
  set('phone', p.phone);
  set('email', p.email);
  set('bankName', p.bankName);
  set('bankAccount', p.bankAccount);
  set('bankCorrAccount', p.bankCorrAccount);
  set('bankBik', p.bankBik);
  set('edoId', p.edoId);
  set('basis', p.basis);
  return out;
}

function buildContractTemplateContext(contract, opts) {
  const c = contract && typeof contract === 'object' ? contract : {};
  const parties = contractTemplateParties(c, opts);
  const { carrier, customer, brand, space } = parties;
  const dateIso = contractDateOnly(c.contractDate);
  const validIso = contractDateOnly(c.validUntil);
  const number = String(c.contractNumber || '').trim() || 'б/н';
  const subject = String(c.subject || '').trim() || 'Договор перевозки грузов';
  const subjectLine = contractSubjectLine(subject);
  const paymentTerms = normalizeContractPaymentTerms(c.paymentTerms);
  const paymentClause = contractPaymentClause(paymentTerms);
  const autorenew = c.autorenew === true;
  const edo = c.edo === true;
  const status = String(c.status || 'draft');
  const dateRu = dateIso ? contractDateRu(dateIso) : '';
  const validUntilRu = validIso ? contractDateRu(validIso) : '';
  let termDates = '';
  if (validIso) {
    termDates = dateIso
      ? `Срок действия договора с ${dateRu} по ${validUntilRu}.`
      : `Срок действия договора по ${validUntilRu}.`;
  } else {
    termDates = 'Срок действия договора не ограничен (договор действует бессрочно).';
  }
  let autorenewText = '';
  if (validIso) {
    autorenewText = autorenew
      ? 'Договор будет автоматически продлеваться на каждый последующий календарный год при условии, что ни одна из Сторон письменно не заявит о его расторжении не менее чем за 3 дня до фактической даты расторжения. При этом договор считается расторгнутым после завершения исполнения всех обязательств Сторон, принятых до уведомления о расторжении договора.'
      : 'Договор не предусматривает автоматического продления; по окончании срока действия он прекращается, если Стороны не заключат новый договор.';
  }
  const edoClause = edo
    ? 'Договор заключается в электронной форме, подписывается Сторонами усиленной квалифицированной электронной подписью (УКЭП) в системе электронного документооборота и имеет равную юридическую силу с договором на бумажном носителе. Бумажные экземпляры договора не оформляются.'
    : 'Договор заключается в письменной форме на бумажном носителе и подписывается Сторонами собственноручно. Допускается обмен подписанными сканами по электронной почте до обмена оригиналами.';
  const edoRights = edo
    ? 'Стороны признают юридическую силу договора, заявок и иных документов, подписанных УКЭП в системе ЭДО, и не вправе ссылаться на отсутствие собственноручных подписей и печатей.'
    : 'Стороны признают юридическую силу договора, заявок и иных документов, подписанных и переданных Сторонами в порядке, предусмотренном настоящим договором.';
  const today = typeof dayOnly === 'function' ? dayOnly(new Date().toISOString()) : new Date().toLocaleDateString('ru-RU');
  const city = contractCityFromAddress((brand && brand.address) || (space && space.address) || '');
  const vars = Object.assign(
    {},
    contractPartyVars('carrier', carrier, 'Перевозчик'),
    contractPartyVars('customer', customer, 'Заказчик'),
    // независимые от ролей синонимы: наша компания / контрагент
    contractPartyVars('our', brand, parties.rolesSwapped ? 'Заказчик' : 'Перевозчик'),
    contractPartyVars('counterparty', parties.counterparty ? contractResolveParty(parties.counterparty, space, { isOur: false }) : customer, parties.rolesSwapped ? 'Перевозчик' : 'Заказчик'),
    {
      '{{contract.number}}': number,
      '{{contract.date}}': dateIso,
      '{{contract.dateRu}}': dateRu,
      '{{contract.dateLong}}': contractDateLongRu(dateIso),
      '{{contract.city}}': city,
      '{{contract.subject}}': subject,
      '{{contract.subjectLine}}': subjectLine,
      '{{contract.validUntil}}': validIso,
      '{{contract.validUntilRu}}': validUntilRu,
      '{{contract.termDates}}': termDates,
      '{{contract.autorenewText}}': autorenewText,
      '{{contract.edoClause}}': edoClause,
      '{{contract.edoRights}}': edoRights,
      '{{contract.autorenew}}': autorenew ? 'да' : 'нет',
      '{{contract.edo}}': edo ? 'да' : 'нет',
      '{{contract.status}}': status,
      '{{payment.description}}': String(paymentTerms.description || ''),
      '{{payment.clause}}': paymentClause,
      '{{payment.mode}}': String(paymentTerms.mode || ''),
      '{{payment.days}}': paymentTerms.days != null ? String(paymentTerms.days) : '',
      '{{today}}': today,
    },
  );
  return {
    contract: c,
    spaceId: parties.spaceId,
    space,
    parties,
    brand,
    carrier,
    customer,
    paymentTerms,
    paymentClause,
    autorenew,
    edo,
    status,
    vars,
  };
}

/* ------------------------------ рендер ------------------------------ */

function contractTemplateRequisiteColumnHtml(p, roleTitle) {
  const lines = [];
  lines.push(`<div class="ttl">${contractEscapeHtml(roleTitle)}</div>`);
  lines.push(contractEscapeHtml(p.name || '—'));
  if (p.address) lines.push(`Юридический адрес: ${contractEscapeHtml(p.address)}`);
  if (p.postalAddress) lines.push(`Почтовый адрес: ${contractEscapeHtml(p.postalAddress)}`);
  if (p.phone) lines.push(`Телефон/Факс: ${contractEscapeHtml(p.phone)}`);
  if (p.email) lines.push(`E-mail: ${contractEscapeHtml(p.email)}`);
  if (p.inn || p.kpp) lines.push(`ИНН/КПП: ${contractEscapeHtml([p.inn, p.kpp].filter(Boolean).join(' / '))}`);
  if (p.ogrn) lines.push(`ОГРН: ${contractEscapeHtml(p.ogrn)}`);
  if (p.edoId) lines.push(`Идентификатор участника ЭДО: ${contractEscapeHtml(p.edoId)}`);
  if (p.bankAccount) lines.push(`Р/с: ${contractEscapeHtml(p.bankAccount)}`);
  if (p.bankName) lines.push(`Банк: ${contractEscapeHtml(p.bankName)}`);
  if (p.bankCorrAccount) lines.push(`К/с: ${contractEscapeHtml(p.bankCorrAccount)}`);
  if (p.bankBik) lines.push(`БИК: ${contractEscapeHtml(p.bankBik)}`);
  return `<div>${lines.join('<br>')}</div>`;
}

function contractTemplateSignColumnHtml(p, roleTitle) {
  const role = p.director ? (p.directorPosition || 'Генеральный директор') : 'Уполномоченное лицо';
  return `<div><div class="ttl">${contractEscapeHtml(roleTitle)}</div><span class="small">${contractEscapeHtml(p.name || '')}<br>${contractEscapeHtml(role)}<br>${contractEscapeHtml(p.directorShort || '________________')}</span></div>`;
}

function contractTemplateNoteHtml(ctx) {
  if (ctx.edo) {
    if (ctx.status === 'active') {
      return 'Договор подписан Сторонами УКЭП в системе ЭДО (отметка о подписании сформирована оператором ЭДО); бумажные экземпляры и печати не оформляются.';
    }
    return 'Договор направлен на согласование. Подписывается УКЭП в системе ЭДО (отметка о подписании формируется оператором ЭДО); бумажные экземпляры и печати не оформляются.';
  }
  if (ctx.status === 'active') {
    return 'Договор подписан Сторонами собственноручно; по одному экземпляру для каждой из Сторон.';
  }
  return 'Договор составлен в двух экземплярах, имеющих одинаковую юридическую силу, по одному для каждой из Сторон.';
}

function contractTemplateBlocksHtml(ctx) {
  return {
    req: `<div class="parties">${contractTemplateRequisiteColumnHtml(ctx.customer, 'Заказчик')}${contractTemplateRequisiteColumnHtml(ctx.carrier, 'Перевозчик')}</div>`,
    sign: `<div class="signs">${contractTemplateSignColumnHtml(ctx.customer, 'Заказчик')}${contractTemplateSignColumnHtml(ctx.carrier, 'Перевозчик')}</div>`,
    note: `<div class="note">${contractEscapeHtml(contractTemplateNoteHtml(ctx))}</div>`,
  };
}

function contractTemplateApplyVars(text, vars) {
  let out = String(text || '');
  const keys = Object.keys(vars || {}).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    const val = contractEscapeHtml(vars[k]);
    out = out.split(k).join(val);
  }
  return out;
}

function contractTemplateParagraphHtml(line, ctx) {
  const blocks = contractTemplateBlocksHtml(ctx);
  const blockMatch = /^\{\{block:(req|sign|note)\}\}$/.exec(String(line || '').trim());
  if (blockMatch) return blocks[blockMatch[1]] || '';
  let s = contractEscapeHtml(line);
  s = s.replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>');
  s = contractTemplateApplyVars(s, ctx.vars);
  return `<p>${s}</p>`;
}

function contractTemplateRenderBody(body, ctx) {
  const lines = String(body || '').split(/\r?\n/);
  const out = [];
  for (const raw of lines) {
    const line = String(raw || '').trim();
    if (!line) continue;
    if (/^#!\s+/.test(line)) {
      out.push(`<h2 class="req-head">${contractTemplateApplyVars(contractEscapeHtml(line.replace(/^#!\s+/, '')), ctx.vars)}</h2>`);
      continue;
    }
    if (/^#\s+/.test(line)) {
      out.push(`<h2>${contractTemplateApplyVars(contractEscapeHtml(line.replace(/^#\s+/, '')), ctx.vars)}</h2>`);
      continue;
    }
    out.push(contractTemplateParagraphHtml(line, ctx));
  }
  return out.join('\n');
}

function contractTemplateAssetBase() {
  try {
    if (typeof location !== 'undefined' && location && location.origin && location.origin !== 'null') return location.origin;
  } catch (_) {}
  return '';
}

function contractTemplateCss(opts) {
  const base = (opts && opts.assetBase != null) ? String(opts.assetBase) : contractTemplateAssetBase();
  const fontBase = `${base}/fonts/golos/`;
  return `@font-face{font-family:'Golos';src:url('${fontBase}GolosText-Regular.woff2') format('woff2');font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:'Golos';src:url('${fontBase}GolosText-Medium.woff2') format('woff2');font-weight:500;font-style:normal;font-display:swap}
@font-face{font-family:'Golos';src:url('${fontBase}GolosText-SemiBold.woff2') format('woff2');font-weight:600;font-style:normal;font-display:swap}
@font-face{font-family:'Golos';src:url('${fontBase}GolosText-Bold.woff2') format('woff2');font-weight:700;font-style:normal;font-display:swap}
@page{size:A4;margin:16mm 15mm 20mm 20mm}
.armada-ctr-doc{box-sizing:border-box;font-family:'Golos',Arial,sans-serif;font-size:10pt;line-height:1.32;color:#292B2D;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.armada-ctr-doc *{box-sizing:border-box}
.armada-ctr-doc .brand-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:2.5mm}
.armada-ctr-doc .brand-logo{height:11mm;width:auto;display:block}
.armada-ctr-doc .brand-tag{font-size:8pt;font-weight:600;letter-spacing:.08em;color:#6B6F73;text-transform:uppercase;white-space:nowrap}
.armada-ctr-doc .brand-req{font-size:7.5pt;color:#6B6F73;line-height:1.4;padding-bottom:3mm;border-bottom:0.6mm solid #E5242A;margin-bottom:5.5mm}
.armada-ctr-doc h1{font-size:15pt;font-weight:700;color:#17191A;text-align:center;margin:0 0 2mm;line-height:1.2}
.armada-ctr-doc .sub{display:flex;justify-content:space-between;font-size:10.5pt;font-weight:500;margin:0 0 5mm}
.armada-ctr-doc h2{font-size:10.5pt;font-weight:700;color:#17191A;margin:4mm 0 1.2mm}
.armada-ctr-doc h2.req-head{page-break-before:always;break-before:page;margin-top:0}
.armada-ctr-doc p{margin:1.9mm 0;text-align:justify}
.armada-ctr-doc .parties{display:flex;gap:18px;margin-top:3mm}
.armada-ctr-doc .parties > div{flex:1;font-size:9pt;line-height:1.4}
.armada-ctr-doc .parties .ttl{font-weight:700;color:#17191A;margin-bottom:1.2mm;font-size:9.5pt}
.armada-ctr-doc .signs{display:flex;gap:26px;margin-top:6mm;page-break-inside:avoid}
.armada-ctr-doc .signs > div{flex:1}
.armada-ctr-doc .signs .ttl{font-weight:700;color:#17191A;margin-bottom:2mm}
.armada-ctr-doc .small{font-size:9pt;color:#292B2D;line-height:1.45}
.armada-ctr-doc .note{margin-top:4mm;padding:3mm 3.5mm;background:#F4F4F2;border-left:0.8mm solid #E5242A;font-size:8.5pt;color:#292B2D;line-height:1.4}
.armada-ctr-doc .ctr-foot{margin-top:5mm;padding-top:2mm;border-top:0.3mm solid #E3E5E5;font-size:7pt;letter-spacing:.06em;text-transform:uppercase;color:#6B6F73;font-weight:600;display:flex;justify-content:space-between;gap:10px}
@media screen{
  .armada-ctr-doc{max-width:210mm;margin:0 auto;padding:16mm 15mm 18mm 20mm;box-shadow:0 6px 28px rgba(0,0,0,.16)}
}
@media print{
  .armada-ctr-doc{max-width:none;margin:0;padding:0;box-shadow:none}
  .sheet{max-width:none!important;padding:0!important;margin:0!important}
  .toolbar,.print-toolbar{display:none!important}
}`;
}

function contractTemplateLogoUrl(opts) {
  const base = (opts && opts.assetBase != null) ? String(opts.assetBase) : contractTemplateAssetBase();
  return `${base}/brand/armada-logo-horizontal-color.svg`;
}

function contractTemplateHeaderHtml(ctx, opts) {
  const brand = ctx.brand || {};
  const req = [
    brand.name,
    brand.inn ? `ИНН ${brand.inn}` : '',
    brand.kpp ? `КПП ${brand.kpp}` : '',
    brand.ogrn ? `ОГРН ${brand.ogrn}` : '',
    brand.address,
    brand.phone ? `тел. ${brand.phone}` : '',
  ].filter(Boolean).map(contractEscapeHtml).join(' · ');
  const logo = contractTemplateLogoUrl(opts);
  const title = `ДОГОВОР № ${contractEscapeHtml(ctx.vars['{{contract.number}}'])}<br>${contractEscapeHtml(ctx.vars['{{contract.subjectLine}}'])}`;
  const dateLong = ctx.vars['{{contract.dateLong}}'] || '';
  return `<div class="brand-bar">
  <img class="brand-logo" src="${contractEscapeHtml(logo)}" alt="АРМАДА">
  <div class="brand-tag">Перевозки и логистика</div>
</div>
<div class="brand-req">${req}</div>
<h1>${title}</h1>
<div class="sub"><span>${contractEscapeHtml(ctx.vars['{{contract.city}}'] || '')}</span><span>${contractEscapeHtml(dateLong)}</span></div>`;
}

function contractTemplateArticleHtml(ctx, body, opts) {
  const blocks = contractTemplateBlocksHtml(ctx);
  let content = contractTemplateRenderBody(body, ctx);
  if (!String(body || '').includes('{{block:req}}')) {
    if (!/Адреса и банковские реквизиты/i.test(String(body || ''))) {
      content += '<h2 class="req-head">9. Адреса и банковские реквизиты сторон</h2>';
    }
    content += blocks.req;
  }
  if (!String(body || '').includes('{{block:sign}}')) content += blocks.sign;
  if (!String(body || '').includes('{{block:note}}')) content += blocks.note;
  const brand = ctx.brand || {};
  const footLeft = 'Подготовлено в системе АРМАДА · Перевозки и логистика';
  const footRight = [brand.name, brand.inn ? `ИНН ${brand.inn}` : ''].filter(Boolean).join(' · ');
  const header = contractTemplateHeaderHtml(ctx, opts);
  return `<article class="armada-ctr-doc">
${header}
${content}
<div class="ctr-foot"><span>${contractEscapeHtml(footLeft)}</span><span>${contractEscapeHtml(footRight)}</span></div>
</article>`;
}

/** HTML для вставки в окно печати / превью (style + article). */
function renderContractTemplateHtml(contract, opts) {
  const o = opts || {};
  const sid = o.spaceId || (contract && contract.spaceId) || (typeof currentSpaceId === 'function' ? currentSpaceId() : null);
  const body = o.body != null ? String(o.body) : getContractTemplateBody(sid);
  const ctx = buildContractTemplateContext(contract, Object.assign({}, o, { spaceId: sid }));
  const css = contractTemplateCss(o);
  const article = contractTemplateArticleHtml(ctx, body, o);
  return `<style>${css}</style>${article}`;
}

/** Полный HTML-документ (для iframe-превью). */
function renderContractTemplateDocumentHtml(contract, opts) {
  const o = opts || {};
  const c = contract || {};
  const title = `Договор № ${c.contractNumber || 'б/н'}${c.contractDate ? ' от ' + contractDateRu(c.contractDate) : ''}`;
  const css = contractTemplateCss(o);
  const article = renderContractTemplateHtml(c, o);
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${contractEscapeHtml(title)}</title><style>@page{size:A4;margin:16mm 15mm 20mm 20mm}html,body{margin:0;padding:0;background:#E8E8E4}body{padding:0}</style></head><body>${article}</body></html>`;
}

function contractTemplatePrintTitle(contract) {
  const c = contract || {};
  const cp = typeof findCompanyById === 'function' ? findCompanyById(c.counterpartyId) : null;
  return `Договор № ${c.contractNumber || 'б/н'}${c.contractDate ? ' от ' + contractDateRu(c.contractDate) : ''}${cp && cp.name ? ' · ' + cp.name : ''}`;
}

/** Печать / PDF договора по шаблону (окно печати как у остальных документов). */
function openContractTemplatePrint(contract, opts) {
  const o = opts || {};
  const title = contractTemplatePrintTitle(contract);
  const bodyHtml = renderContractTemplateHtml(contract, o);
  if (typeof openPrintHtml === 'function') {
    openPrintHtml(title, bodyHtml);
    return true;
  }
  if (typeof openPrintDocumentHtml === 'function') {
    openPrintDocumentHtml(renderContractTemplateDocumentHtml(contract, o));
    return true;
  }
  const w = window.open('', '_blank');
  if (!w) { alert('Разрешите всплывающие окна, чтобы печатать документ'); return false; }
  w.document.open();
  w.document.write(renderContractTemplateDocumentHtml(contract, o));
  w.document.close();
  return true;
}
