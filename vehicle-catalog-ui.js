/* Справочник моделей PB catalogs → карточка ТС и форма «+ машина» */
const cache = {};

const CATALOG_GROUP_BODY = {
  board: 'board',
  tent: 'tent',
  furgon: 'van',
  van: 'van',
  ref: 'reefer',
  reefer: 'reefer',
  iso: 'iso',
  gazelle: 'gazelle',
  medium: 'medium',
  heavy: 'heavy',
  manipulator: 'manipulator',
  avtokran: 'avtokran',
  tral: 'tral',
  kmu: 'manipulator',
  crane: 'avtokran',
};

const ADD_FIELD_LOCKED_PLACEHOLDERS = {
  'own-veh-body': '—',
  'own-veh-pay': 'например 20',
  'own-veh-l': 'например 5,8',
  'own-veh-w': 'например 2,4',
  'own-veh-h': 'например 2,5',
  'own-veh-floor': 'например 1,2',
};

globalThis.armadaVehicleCatalog = {
  vehicleCatalogType,
  catalogTypeForBodyTypeId,
  loadCatalogRows,
  applyCatalogRecord,
  applyBenchmarkToVehicle,
  wireVehicleCatalogPicker,
  wireOwnVehicleAddForm,
  buildBenchmarkFromRecord,
};
