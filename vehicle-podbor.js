/* Подбор ТС: тоннаж, сортировка — общая логика (браузер + node-тесты). */

const vpApi = {
  orderCargoItemsTotalKg,
  orderEffectivePayloadTons,
  orderVehicleWeightUnknown: vpOrderVehicleWeightUnknown,
  orderForVehicleFitCheck: vpOrderForVehicleFitCheck,
  vehicleFitsOrderCore,
  sortFleetVehiclesByClosestPayload: vpSortFleetVehiclesByClosestPayload,
  fleetVehiclesMatchingOrder: vpFleetVehiclesMatchingOrder,
  parseCargoWeightKg,
  parsePublicCargoWeightKg: vpParsePublicCargoWeightKg,
  parseCargoDimM,
  validateOrderCargoDimsValues,
  validateOrderCargoWeight,
};
globalThis.armadaVehiclePodbor = vpApi;
if (typeof globalThis !== 'undefined') globalThis.armadaVehiclePodbor = vpApi;
