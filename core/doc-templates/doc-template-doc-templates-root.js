/* Функции из doc-templates.js (docTemplatesRoot, defaultDocTemplateBody, getDocTemplateRecord, getDocTemplateBody …) — перенесено без изменений, фаза 7.4. Грузится ДО doc-templates.js. */

function docTemplatesRoot() {
  if (!state.docTemplates || typeof state.docTemplates !== 'object') state.docTemplates = { spaces: {} };
  if (!state.docTemplates.spaces || typeof state.docTemplates.spaces !== 'object') state.docTemplates.spaces = {};
  return state.docTemplates;
}

function defaultDocTemplateBody(templateId) {
  // 17.12: договор перевозки — отдельный шаблон с блоками реквизитов/подписей (contracts.js)
  if (templateId === 'contract' && typeof defaultContractTemplateBody === 'function') return defaultContractTemplateBody();
  const bodies = {
    letter: `Исх. № _____ от {{today}}

Кому: {{customer.name}}

Уважаемые коллеги!

Текст письма…

С уважением,
{{carrier.name}}`,
    framework: `ДОГОВОР НА ОКАЗАНИЕ ТРАНСПОРТНО‑ЭКСПЕДИЦИОННЫХ УСЛУГ

Заказчик: {{customer.name}}, ИНН {{customer.inn}}
Перевозчик: {{carrier.name}}, ИНН {{carrier.inn}}

1. Предмет. Перевозчик оказывает услуги автомобильной перевозки по заявкам Заказчика.
2. Заявки оформляются в системе АРМАДА; условия конкретного рейса — в заявке / договоре‑заявке.
3. Оплата — по счёту Перевозчика в сроки, указанные в заявке.`,
    partner_framework: `ДОГОВОР О СОТРУДНИЧЕСТВЕ (РАМОЧНЫЙ)

Сторона 1: {{carrier.name}}, ИНН {{carrier.inn}}
Сторона 2: {{customer.name}}, ИНН {{customer.inn}}

1. Предмет. Стороны согласовали обмен транспортными заявками и доступ к данным парка (водители, ТС) в системе АРМАДА — в объёме, указанном при принятии запроса.
2. Конкретные рейсы оформляются заявками / договорами‑заявками в системе.
3. Подписание настоящего договора — на бумаге с печатью или через оператора ЭДО.`,
    application: `ЗАЯВКА НА ПЕРЕВОЗКУ № {{order.number}}
от {{order.date}}

Грузоотправитель: {{order.shipper}}
Заказчик: {{customer.name}}, ИНН {{customer.inn}}
Перевозчик: {{carrier.name}}, ИНН {{carrier.inn}}
Грузополучатель: {{order.consignee}}

{{order.cargo}}

Маршрут: {{order.route}}
Подача ТС: {{order.vehicleAt}}
{{order.vehicleReq}}

Водитель / ТС: {{order.driver}} · {{order.plate}}
Паспорт: {{order.driverPassport}} · ВУ: {{order.driverLicense}} · СТС: {{order.vehicleSts}}

{{order.payment}}`,
    transportApp: `ДОГОВОР‑ЗАЯВКА № {{order.number}}
от {{order.date}}

Грузоотправитель: {{order.shipper}}
Заказчик перевозки: {{customer.name}}, ИНН {{customer.inn}}
Перевозчик: {{carrier.name}}, ИНН {{carrier.inn}}
Грузополучатель: {{order.consignee}}

{{order.cargo}}

Маршрут: {{order.route}}
Подача: {{order.vehicleAt}}
{{order.vehicleReq}}

Водитель / ТС: {{order.driver}} · {{order.plate}}
Паспорт: {{order.driverPassport}} · ВУ: {{order.driverLicense}} · СТС: {{order.vehicleSts}}

{{order.payment}}

Стороны согласовали условия перевозки по данной заявке.`,
    act: `АКТ ВЫПОЛНЕННЫХ РАБОТ № {{order.number}}
от {{order.date}}

Заказчик: {{customer.name}}
Исполнитель: {{carrier.name}}

Выполнена перевозка по маршруту: {{order.route}}
Водитель / ТС: {{order.driver}} · {{order.plate}}
Стоимость работ: {{order.amount}}

Работы выполнены полностью, претензий стороны не имеют.`
  };
  return bodies[templateId] || '';
}

function getDocTemplateRecord(spaceId, templateId) {
  if (!spaceId || !templateId) return null;
  const sp = docTemplatesRoot().spaces[spaceId];
  if (!sp || typeof sp !== 'object') return null;
  const rec = sp[templateId];
  if (!rec || typeof rec !== 'object') return null;
  return rec;
}
