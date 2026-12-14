/** Сценарии тестового мира во вкладке «Планы» — цепочки и статусы из /runs/status.json */
let adminPlansScenariosCache = null;

if (typeof globalThis !== 'undefined') {
  globalThis.__plansScenarioRenderChainsHtml = plansScenarioRenderChainsHtml;
  globalThis.__plansScenarioResolveStep = plansScenarioResolveStep;
  globalThis.__plansScenarioLatestRuns = plansScenarioLatestRuns;
  globalThis.__plansScenarioCountByParticipant = plansScenarioCountByParticipant;
  globalThis.__plansScenarioUiFromRunStatus = plansScenarioUiFromRunStatus;
}
