/* АРМАДА — допуск на линию: медосмотр, техконтроль, связь с ЕТО */


// Как на сервере (armada-api/src/shift-compliance.mjs): путевой лист создаётся при допуске — без 'waybill' он не доходил до таблицы смен (прогон 27.10 10:38)
const SHIFT_COMPLIANCE_KEYS=['preTripMedical','preTripTech','postTripMedical','postTripTech','lineAdmission','lineReleaseOdometer','etoDefectFixes','waybill'];
const shiftCompliancePushById=new Map();
