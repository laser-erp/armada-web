/* АРМАДА — планы разработки (только супер-админ) */
const ADMIN_PLAN_ITEMS = [
  { id: 'scenarios', file: '', title: 'Сценарии', short: 'Цепочки тестового мира' },
  { id: 'index', file: 'README.md', title: 'Обзор', short: 'Индекс планов' },
  { id: 'admin', file: 'ADMIN_PLAN.md', title: 'Админ', short: 'Кабинет /a' },
  { id: 'driver', file: 'DRIVER_PLAN.md', title: 'Водитель', short: 'Вход /v' },
  { id: 'customer', file: 'CUSTOMER_PLAN.md', title: 'Заказчик', short: 'Портал /z' },
  { id: 'billing', file: 'BILLING_SUBSCRIPTION_PLAN.md', title: 'Биллинг SaaS', short: 'Счета · подписка · активация' },
  { id: 'platform', file: 'PLATFORM_PLAN.md', title: 'Платформа', short: 'Супер-админ' },
  { id: 'documents', file: 'DOCUMENTS_PLAN.md', title: 'Документы', short: 'Юр. · бух. · письма' },
  { id: 'marketing', file: 'MARKETING_PLAN.md', title: 'Маркетинг', short: 'TG · VK · MAX · воронка · контент' }
];
let adminPlansActiveId = 'index';
let adminPlansCache = {};
