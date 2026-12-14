/**
 * SSE этап 1: живые события с armada-api (GET /events).
 * Включение: window.ARMADA_SSE_EVENTS === '1' (сервер: ARMADA_SSE_EVENTS=1).
 */
function armadaLiveEventsSseEnabled() {
  try {
    if (typeof window !== 'undefined' && window.ARMADA_SSE_EVENTS === '1') return true;
  } catch (_) {}
  return false;
}

let armadaLiveEventsSource = null;
let armadaLiveEventsRetryTimer = null;

function armadaLiveEventsStop() {
  if (armadaLiveEventsRetryTimer) {
    clearTimeout(armadaLiveEventsRetryTimer);
    armadaLiveEventsRetryTimer = null;
  }
  if (armadaLiveEventsSource) {
    try {
      armadaLiveEventsSource.close();
    } catch (_) {}
    armadaLiveEventsSource = null;
  }
}

function armadaLiveEventsScheduleRetry(ms) {
  if (armadaLiveEventsRetryTimer) return;
  armadaLiveEventsRetryTimer = setTimeout(() => {
    armadaLiveEventsRetryTimer = null;
    armadaLiveEventsStart();
  }, ms || 60000);
}

function armadaLiveEventsOnPayload(data) {
  if (!data || !data.events || !data.events.length) return;
  if (typeof pullRemoteUpdates !== 'function') return;
  const kinds = data.events.map((e) => e && e.type).filter(Boolean);
  const reason = kinds.length ? `sse:${kinds[0]}` : 'sse';
  pullRemoteUpdates(reason).catch(() => {});
}

function armadaLiveEventsStart() {
  if (!armadaLiveEventsSseEnabled()) return;
  if (typeof API_BASE === 'undefined' || !API_BASE) return;
  if (typeof armadaApiRoleToken !== 'function') return;
  const token = armadaApiRoleToken();
  if (!token || (typeof armadaApiTokenExpiredOrSoon === 'function' && armadaApiTokenExpiredOrSoon(token))) {
    return;
  }
  armadaLiveEventsStop();
  const url = `${API_BASE}/events?token=${encodeURIComponent(token)}`;
  const EvSrc = typeof window !== 'undefined' && window.EventSource ? window.EventSource : null;
  if (!EvSrc) {
    armadaLiveEventsScheduleRetry(45000);
    return;
  }
  try {
    armadaLiveEventsSource = new EvSrc(url);
  } catch (_) {
    armadaLiveEventsScheduleRetry(45000);
    return;
  }
  armadaLiveEventsSource.addEventListener('armada', (ev) => {
    try {
      const data = JSON.parse(ev.data || '{}');
      armadaLiveEventsOnPayload(data);
    } catch (_) {}
  });
  armadaLiveEventsSource.onerror = () => {
    armadaLiveEventsStop();
    armadaLiveEventsScheduleRetry(45000);
  };
}

if (typeof window !== 'undefined') {
  window.armadaLiveEventsStart = armadaLiveEventsStart;
  window.armadaLiveEventsStop = armadaLiveEventsStop;
  window.armadaLiveEventsSseEnabled = armadaLiveEventsSseEnabled;
}
