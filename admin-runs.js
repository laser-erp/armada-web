/** Ход работы (супер-админ): GET /runs/status.json, только чтение. */
let adminRunsPollTimer = null;
let adminRunsLastRuns = [];
let adminRunsFullRuns = [];
let adminRunsForceVisibleRunId = null;
let adminRunsLongPressTimer = null;
let adminRunsLongPressTarget = null;
let adminRunsLongPressStart = null;

const ADMIN_RUNS_MSK = 'Europe/Moscow';
const ADMIN_RUNS_LONG_PRESS_MS = 600;
const ADMIN_RUNS_LONG_PRESS_MOVE_PX = 10;
const ADMIN_RUNS_FILTER_KEY = 'adminRunsFilter';
const ADMIN_RUNS_TASKS_FILTER_KEY = 'adminRunsTasksFilter';
const ADMIN_RUNS_STALE_MS = 10 * 60 * 1000;
const ADMIN_RUNS_COLLAPSE_INTERRUPTED_KEY = 'adminRunsCollapseInterrupted';
const ADMIN_RUNS_NOW_FRESH_MS = 10 * 60 * 1000;
const ADMIN_RUNS_LIST_LIMIT = 50;

if (typeof globalThis !== 'undefined') {
  globalThis.__adminRunsBuildCopyText = adminRunsBuildCopyText;
  globalThis.__adminRunsProgress = adminRunsProgress;
  globalThis.__adminRunsSortRuns = adminRunsSortRuns;
  globalThis.__adminRunsLimitRunsForDisplay = adminRunsLimitRunsForDisplay;
  globalThis.__adminRunsFilterCounts = adminRunsFilterCounts;
  globalThis.__adminRunsFilterRun = adminRunsFilterRun;
  globalThis.__adminRunsHideDuringRecheck = adminRunsHideDuringRecheck;
  globalThis.__adminRunsScenarioKey = adminRunsScenarioKey;
  globalThis.__adminRunsStepsHtml = adminRunsStepsHtml;
}
