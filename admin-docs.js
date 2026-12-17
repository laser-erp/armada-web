/* АРМАДА — раздел «Документы» в админке */
let adminDocsTab = 'buh';
let adminDocsRoleFilter = 'all';
let adminDocsFirmFilter = '';
let adminDocsSearch = '';
let adminDocsConstructorTpl = 'application';
let adminDocsConstructorOrderId = '';
let adminDocsContractId = '';

const ADMIN_LEGAL_PDF_SOON = true;

const ADMIN_LEGAL_DOCS = [
  { id: 'transport', n: 'Т', title: 'Заявка на транспорт (order.html)', meta: 'Условия и ПДн для клиента перевозки · не SaaS', href: 'legal-transport.html', htmlOnly: true },
  { id: 'full', n: '📦', title: 'Полный юридический пакет', meta: 'Все 7 документов одним PDF', href: 'legal-pdf/ARMADA_Legal_Package_Full.pdf', pdfSoon: true },
  { id: '01', n: '01', title: 'Публичная оферта SaaS', meta: 'Главный договор с клиентом сервиса', href: 'legal-pdf/01-public-offer.pdf', htmlHref: 'legal.html#offer', pdfSoon: true },
  { id: '02', n: '02', title: 'Политика конфиденциальности (152-ФЗ)', meta: 'Для сайта и портала заказчика', href: 'legal-pdf/02-privacy-policy.pdf', htmlHref: 'legal.html#privacy', pdfSoon: true },
  { id: '03', n: '03', title: 'Согласие на обработку ПДн', meta: 'Форма при регистрации заказчика', href: 'legal-pdf/03-pd-consent.pdf', pdfSoon: true },
  { id: '04', n: '04', title: 'Cookies / localStorage', meta: 'Техническое уведомление', href: 'legal-pdf/04-cookie-notice.pdf', pdfSoon: true },
  { id: '05', n: '05', title: 'Комиссия биржи', meta: 'Дополнение к оферте', href: 'legal-pdf/05-exchange-agency.pdf', pdfSoon: true },
  { id: '06', n: '06', title: 'Соглашение о пилоте', meta: 'Шаблон для партнёра-перевозчика', href: 'legal-pdf/06-pilot-agreement.pdf', pdfSoon: true },
  { id: '07', n: '07', title: 'Поручение на обработку ПДн', meta: 'SaaS / 152-ФЗ', href: 'legal-pdf/07-pd-processing-order.pdf', pdfSoon: true },
  { id: 'kp', n: 'КП', title: 'Коммерческое предложение', meta: 'Не юридический договор · для рассылки', href: 'legal-pdf/ARMADA_Commercial_Proposal.pdf', pdfSoon: true }
];
if (typeof window !== 'undefined') window.__armadaSetAdminDocsTab = setAdminDocumentsTab;
