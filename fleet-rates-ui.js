/* UI: тарифы и график в карточке ТС, политики компании, котировки заказчика */
const FR = globalThis.armadaFleetRates;

if (FR) globalThis.armadaFleetRatesUi = {
  wireVehicleCard,
  wireCompanyPolicies,
  wireCompanyRatesByType,
  wireCatalogTariffRules,
  loadTariffRulesCatalog,
  renderCustomerQuoteBox,
  companyPoliciesHtml,
  companyRatesByTypeHtml,
};
