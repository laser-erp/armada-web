/* Закрытый / открытый кузов, макс. высота груза, лимит по ПП РФ № 2200. */
const ROAD_VEHICLE_MAX_HEIGHT_M = 4.0;
const ROAD_VEHICLE_MAX_HEIGHT_M_ROUTE_EXTENDED = 4.5;
const ROAD_VEHICLE_MAX_HEIGHT_NPA = {
  id: 'pp-2200-2020',
  title: 'ПП РФ от 21.12.2020 № 2200',
  appendix: 'прил. № 1',
  localFile: 'legal/npa/PP-2200-2020-12-21.pdf',
  consultantUrl: 'https://www.consultant.ru/document/cons_doc_LAW_371981/',
};

const CLOSED_BODY_TYPE_IDS = new Set([
  'tent',
  'van',
  'metal',
  'isotherm',
  'reefer',
  'reefer_multimode',
  'reefer_partition',
  'reefer_meat',
  'ref',
  'furgon',
  'iso',
  'tank',
]);

const OPEN_BODY_TYPE_IDS = new Set([
  'board',
  'platform',
  'tral',
  'lowbed',
  'lowbed_platform',
  'manipulator',
  'container_carrier',
  'open',
  'shalanda',
  'telescopic',
  'dump',
  'oversize',
  'beam_truck',
  'car_carrier',
  'timber',
  'crane_truck',
]);

const OPEN_DEFAULT_LOADING_FLOOR_M = {
  board: 1.2,
  platform: 1.0,
  tral: 0.95,
  lowbed: 0.85,
  lowbed_platform: 0.85,
  manipulator: 1.15,
  container_carrier: 1.25,
  open: 1.1,
  shalanda: 1.3,
  dump: 1.2,
  default: 1.2,
};

const CUSTOMER_OVERSIZE_HEIGHT_HINT =
  'Негабарит по высоте — нужен спецпропуск, логист свяжется';
const LOGIST_OVERSIZE_HEIGHT_WARN = 'Негабарит по высоте';

const FLEET_BODY_LENGTH_LABEL = 'Длина кузова внутри, м';
const FLEET_BODY_WIDTH_LABEL = 'Ширина кузова внутри, м';

const FLEET_LOADING_FLOOR_LABEL = 'Погрузочная высота, м';
const FLEET_LOADING_FLOOR_HINT = 'высота от земли до уровня пола кузова';

const api = {
  ROAD_VEHICLE_MAX_HEIGHT_M,
  ROAD_VEHICLE_MAX_HEIGHT_M_ROUTE_EXTENDED,
  ROAD_VEHICLE_MAX_HEIGHT_NPA,
  isClosedBodyTypeId,
  isOpenBodyTypeId,
  fleetBodyHeightMode,
  typicalLoadingFloorHeightM,
  vehicleMaxCargoHeightM,
  vehicleHeightMForPodbor,
  orderCargoHeightExceedsLegalLimit,
  orderCargoHeightExceedsVehicle,
  CUSTOMER_OVERSIZE_HEIGHT_HINT,
  LOGIST_OVERSIZE_HEIGHT_WARN,
  vehicleMissingHeightFieldKeys,
  applyBenchmarkLoadingFloor,
  fleetVehicleBodyHeightLabel,
  fleetVehicleBodyLengthLabel,
  fleetVehicleBodyWidthLabel,
  fleetVehicleBodyDimLabels,
  FLEET_BODY_LENGTH_LABEL,
  FLEET_BODY_WIDTH_LABEL,
  FLEET_LOADING_FLOOR_LABEL,
  FLEET_LOADING_FLOOR_HINT,
};
globalThis.armadaFleetBodyHeight = api;
if (typeof globalThis !== 'undefined') globalThis.armadaFleetBodyHeight = api;
