/* АРМАДА — шаблоны документов на бланке (по spaceId) */
const DOC_TEMPLATE_CATALOG = [
  { id: 'letter', title: 'Письмо (бланк)', group: 'letters', hint: 'Исходящее на фирменном бланке' },
  { id: 'contract', title: 'Договор перевозки грузов', group: 'contracts', hint: 'Фирменный стиль АРМАДА: реквизиты сторон, оплата, срок, ЭДО' },
  { id: 'framework', title: 'Рамочный договор', group: 'buh', hint: 'Между заказчиком и перевозчиком' },
  { id: 'partner_framework', title: 'Договор с партнёром', group: 'buh', hint: 'Сотрудничество между кабинетами АРМАДА' },
  { id: 'application', title: 'Заявка на перевозку', group: 'buh', hint: 'По конкретной заявке' },
  { id: 'transportApp', title: 'Договор‑заявка', group: 'buh', hint: 'Между заказчиком и перевозчиком по рейсу' },
  { id: 'act', title: 'Акт выполненных работ', group: 'buh', hint: 'После закрытия заявки' }
];

const DOC_TEMPLATE_VAR_GROUPS = [
  {
    title: 'Наша фирма (перевозчик)',
    vars: [
      { key: '{{carrier.name}}', label: 'Название', hint: 'ООО/ИП из «Справочники → Наша фирма»' },
      { key: '{{carrier.inn}}', label: 'ИНН', hint: 'ИНН вашей компании' },
      { key: '{{carrier.address}}', label: 'Юр. адрес', hint: 'Адрес из карточки фирмы' }
    ]
  },
  {
    title: 'Заказчик',
    vars: [
      { key: '{{customer.name}}', label: 'Название', hint: 'Компания-заказчик из заявки' },
      { key: '{{customer.inn}}', label: 'ИНН', hint: 'ИНН заказчика из справочника' }
    ]
  },
  {
    title: 'Заявка',
    vars: [
      { key: '{{order.number}}', label: 'Номер заявки', hint: 'Порядковый № за день (как в списке заказов)' },
      { key: '{{order.date}}', label: 'Дата заявки', hint: 'Дата создания заявки' },
      { key: '{{order.amount}}', label: 'Сумма', hint: 'Ставка для заказчика, ₽' },
      { key: '{{order.payment}}', label: 'Оплата', hint: 'Текст про срок и способ оплаты' }
    ]
  },
  {
    title: 'Маршрут и груз',
    vars: [
      { key: '{{order.route}}', label: 'Маршрут', hint: 'Подача → выгрузка одной строкой' },
      { key: '{{order.vehicleAt}}', label: 'Подача ТС', hint: 'Дата и время подачи машины' },
      { key: '{{order.shipper}}', label: 'Грузоотправитель', hint: 'Кто отдаёт груз (если не заказчик)' },
      { key: '{{order.consignee}}', label: 'Грузополучатель', hint: 'Кто принимает груз на выгрузке' },
      { key: '{{order.cargo}}', label: 'Груз', hint: 'Описание, вес, объём, температура' },
      { key: '{{order.vehicleReq}}', label: 'Требования к ТС', hint: 'Тоннаж, тип кузова, габариты' }
    ]
  },
  {
    title: 'Водитель и автомобиль',
    vars: [
      { key: '{{order.driver}}', label: 'Водитель', hint: 'ФИО из заявки' },
      { key: '{{order.plate}}', label: 'Госномер', hint: 'Номер ТС на рейсе' },
      { key: '{{order.driverPassport}}', label: 'Паспорт', hint: 'Из карточки водителя, если заполнен' },
      { key: '{{order.driverLicense}}', label: 'Водительское удостоверение', hint: 'Серия и номер ВУ' },
      { key: '{{order.vehicleSts}}', label: 'СТС', hint: 'Свидетельство о регистрации ТС' }
    ]
  },
  {
    title: 'Прочее',
    vars: [
      { key: '{{today}}', label: 'Сегодня', hint: 'Текущая дата в момент печати' }
    ]
  }
];

/** Плоский список для совместимости. */
const DOC_TEMPLATE_VARS = DOC_TEMPLATE_VAR_GROUPS.flatMap(g => g.vars);
