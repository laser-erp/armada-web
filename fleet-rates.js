/* Тарифы ТС, график, cut-off, расчёт цены, риски (staging + prod-safe defaults). */
const OUTSIDE_KAD_TYPES = [
  'extra_delivery_hour',
  'km_both_ways',
  'km_one_way_x2',
  'fixed_surcharge',
  'separate_delivery',
];

const OUTSIDE_KAD_LABELS = {
  extra_delivery_hour: 'Добавить час подачи',
  km_both_ways: 'Километры в обе стороны',
  km_one_way_x2: 'Километры в одну сторону ×2',
  fixed_surcharge: 'Фиксированная доплата',
  separate_delivery: 'Доставка отдельно',
};

const DEFAULT_SPECIAL_DELIVERY_NOTE = 'Доставка от базы — по фактическому пробегу';

let _catalogTariffRules = null;

const SHIFT_CODES = ['3+1', '4+1', '5+1', '7+1', '8+1'];
const RATES_BY_TYPE_IDS = [
  'board',
  'tent',
  'furgon',
  'ref',
  'iso',
  'gazelle',
  'medium',
  'heavy',
  'manipulator',
  'tral',
  'avtokran',
];

const ORDER_PRICING_MODES = ['trip', 'hourly', 'shift'];

const URGENCY_TAG_LABELS = {
  urgent: 'Поздняя заявка (+30%)',
  very_urgent: 'Срочный заказ (+30%)',
  night: 'Ночная работа (+40%)',
  weekend: 'Работа в выходной (+25%)',
  holiday: 'Праздничный день (+75%)',
};

const RISK_LABELS = {
  low_rating: 'Низкий рейтинг',
  new_carrier: 'Новый перевозчик',
  few_orders: 'Мало заказов',
  long_delivery: 'Долгая подача',
  price_above_market: 'Цена выше рынка',
  cancellation_risk: 'Риск отмены',
  prepayment: 'Требуется предоплата',
};

const MARKET_SHIFT_KEYS = {
  cityShift3: { block: 'city', code: '3+1' },
  cityShift4: { block: 'city', code: '4+1' },
  cityShift5: { block: 'city', code: '5+1' },
  cityShift7: { block: 'city', code: '7+1' },
  shift3: { block: 'special', code: '3+1' },
  shift4: { block: 'special', code: '4+1' },
  shift5: { block: 'special', code: '5+1' },
  shift7: { block: 'special', code: '7+1' },
  shift8: { block: 'special', code: '8+1' },
};

globalThis.armadaFleetRates = {
  OUTSIDE_KAD_TYPES,
  OUTSIDE_KAD_LABELS,
  outsideKadLabel,
  setCatalogTariffRules,
  getCatalogTariffRules,
  catalogRecordToRatesEntry,
  globalRatesEntryForType,
  effectiveRatesByTypeEntry,
  companyTypeOverrideEntry,
  mergeRatesByTypeEntry,
  SHIFT_CODES,
  RATES_BY_TYPE_IDS,
  defaultRatesByTypeEntry,
  normalizeRatesByTypeEntry,
  normalizeCompanyRatesByType,
  buildCompanyRatesByTypeFromVehicles,
  shiftOptionAmount,
  shiftOptionIsMinimum,
  shiftOptionToCompanyFormat,
  orderCityShiftCode,
  shiftPackageHours,
  ORDER_PRICING_MODES,
  orderTripPrice,
  orderPricingMode,
  minimumPackageHoursFromBlock,
  hourlyMinimumConfigured,
  hourlyMinimumConfiguredForOrder,
  cityHourlyPriceFromRates,
  cityBaseForOrderPricing,
  tripLimitWarnings,
  shiftEffectiveHourlyRate,
  cityBasePriceFromHourlyAndShift,
  companyRatesEntry,
  resolveRatesForVehicle,
  ratesEntryToLegacyRates,
  carrierBaseForOrder,
  vehicleForOrderPricing,
  defaultRates,
  defaultSchedule,
  defaultLocation,
  defaultRating,
  defaultAcceptanceRules,
  defaultCancellationPolicy,
  normalizeVehicleRates,
  normalizeVehicleFleetMeta,
  normalizeCompanyPolicies,
  vehicleRateProfile,
  setShiftPrices,
  calculateOrderPrice,
  calculateDeliveryTime,
  assessCarrierRisks,
  buildCustomerQuoteVariants,
  checkExchangeConflict,
  findVehicleScheduleConflicts,
  sameVehicleOnOrder,
  orderScheduleStartMs,
  orderScheduleEndMs,
  scheduleIntervalsOverlap,
  promptExchangeConflict,
  cancellationPenaltyAmount,
  isAfterCutOff,
  urgencyTagsForOrder,
  surchargeLabelsFromTags,
  URGENCY_TAG_LABELS,
  marketRatesForBodyType,
  applyMarketRatesFromCatalog,
  patchRatesFromMarketData,
};
