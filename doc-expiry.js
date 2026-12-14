/* АРМАДА — сроки документов водителей и ТС (ОСАГО, ДК, ТО, ВУ, медсправка) */
const DOC_EXPIRY_DEFAULT_WARN_DAYS = 30;
const DOC_EXPIRY_DEFAULT_URGENT_DAYS = 7;

const VEHICLE_DOC_EXPIRY_FIELDS = [
  { key: 'osagoValidUntil', label: 'ОСАГО' },
  { key: 'diagnosticCardValidUntil', label: 'Диагностическая карта' },
  { key: 'maintenanceValidUntil', label: 'ТО / техосмотр' }
];

const DRIVER_DOC_EXPIRY_FIELDS = [
  { key: 'licenseValidUntil', label: 'Водительское удостоверение' },
  { key: 'medicalCertValidUntil', label: 'Медсправка' }
];
