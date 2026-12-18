/* АРМАДА — продуктовые модули кабинета (собственник-водитель и др.).
 * Не SaaS BILLING_PLANS. Только чтение при загрузке; запись — супер в конструкторе. */
const SPACE_MODULE_IDS = ['orders_earnings', 'fuel', 'docs', 'counterparties', 'maintenance', 'exchange', 'branding', 'medical', 'mechanic', 'payroll'];
/** Модули «по подключению»: без явного включения — выключены (Евгений 28.10: «медосмотр первым» — если подключён модуль). */
const SPACE_MODULE_OPT_IN = ['medical', 'mechanic']; /* payroll — «ЗП и выплаты»: для ООО «Армада» включён по умолчанию (Евгений 18.12) */

const MODULE_FUNCTION_IDS = {
  docs: ['tn_print', 'etrn_flow', 'export_1c'],
};

const MODULE_FUNCTION_LABELS = {
  tn_print: 'Печать ТН',
  etrn_flow: 'ЭТрН T1–T4',
  export_1c: 'Выгрузка в 1С',
};
const OWNER_DRIVER_ROLE = 'owner_driver';

const SPACE_MODULE_LABELS = {
  orders_earnings: 'Заказы и заработок',
  fuel: 'Топливо',
  docs: 'Документы (накладные, ТН, ЭТрН)',
  counterparties: 'Контрагенты',
  maintenance: 'ТО и обслуживание',
  exchange: 'Биржа',
  branding: 'Оформление',
  medical: 'Медосмотр (смена ждёт медосмотр до выбора машины; отметка медика в допуске)',
  mechanic: 'Техконтроль механиком (отметка выпуска в допуске)',
  payroll: 'ЗП и выплаты водителям (способ оплаты, итоги за полмесяца, выплаты)',
};

const LEGACY_PRODUCT_TARIFF_IDS = { basic: 'owner_basic', medium: 'owner_medium', max: 'owner_max' };

const EXCHANGE_AUTO_TARIFF_IDS = new Set(['owner_medium', 'owner_max']);
const BRANDING_AUTO_TARIFF_IDS = new Set(['owner_max']);

const OWNER_SUBSCRIPTION_GRACE_MS = 3 * 86400000;
