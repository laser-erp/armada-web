/* Логист · Парк — вид «Лента дня» (/a). Фаза 7.4 (09.11): общая обёртка снята без изменения логики; g. → globalThis.; fr/orderScheduleStartMs/orderScheduleEndMs → dayTl… (совпадали с именами в других файлах). */
const DAY_START_H = 6;
const DAY_END_H = 22;
const ADMIN_DAY_TIMELINE_FALLBACK_HOURS = 3;
const STORAGE_KEY = 'armada_admin_day_timeline_ymd_v1';
const MSK_TZ_OFFSET = '+03:00';

let dayTlNowTimer = null;

const DAY_TL_DRAG_LONG_PRESS_MS = 450;
const DAY_TL_DRAG_MOVE_PX = 8;
const DAY_TL_SNAP_MINUTES = 15;
const DAY_TL_UNDO_MS = 60000;
let dayTlUndoTimer = null;

globalThis.adminDayTimelineSelectedYmd = adminDayTimelineSelectedYmd;
globalThis.adminDayTimelineTodayYmd = adminDayTimelineTodayYmd;
globalThis.adminDayTimelineOrderDayYmd = adminDayTimelineOrderDayYmd;
globalThis.adminDayTimelineDayWindowMs = dayWindowMs;
globalThis.adminDayTimelineOrderIsCancelled = adminDayTimelineOrderIsCancelled;
globalThis.adminDayTimelineNowPct = adminDayTimelineNowPct;
globalThis.adminDayTimelineScrollToNow = adminDayTimelineScrollToNow;
globalThis.setAdminDayTimelineYmd = setAdminDayTimelineYmd;
globalThis.adminDayTimelineOrdersPool = adminDayTimelineOrdersPool;
globalThis.adminDayTimelineBarEndMs = adminDayTimelineBarEndMs;
globalThis.renderAdminDayTimelineBoard = renderAdminDayTimelineBoard;
globalThis.wireAdminDayTimeline = wireAdminDayTimeline;
globalThis.disposeAdminDayTimeline = disposeAdminDayTimeline;
globalThis.adminDayTimelineVehicleFreeFromMs = adminDayTimelineVehicleFreeFromMs;
globalThis.adminDayTimelineFreeLabel = adminDayTimelineFreeLabel;
globalThis.adminDayTimelineOverlapSegments = adminDayTimelineOverlapSegments;
globalThis.adminDayTimelineFitsHint = adminDayTimelineFitsHint;
globalThis.ADMIN_DAY_TIMELINE_FALLBACK_HOURS = ADMIN_DAY_TIMELINE_FALLBACK_HOURS;
globalThis._adminDayTimelineDayStartH = DAY_START_H;
globalThis._adminDayTimelineDayEndH = DAY_END_H;
globalThis.adminDayTimelineOrderDraggable = adminDayTimelineOrderDraggable;
globalThis.adminDayTimelineSnapMs = adminDayTimelineSnapMs;
globalThis.adminDayTimelineMsFromTrackClientX = adminDayTimelineMsFromTrackClientX;
globalThis.adminDayTimelineMoveOverlapMinutes = adminDayTimelineMoveOverlapMinutes;
globalThis.DAY_TL_SNAP_MINUTES = DAY_TL_SNAP_MINUTES;
globalThis.adminDayTimelineOrderHeadLabel = adminDayTimelineOrderHeadLabel;
