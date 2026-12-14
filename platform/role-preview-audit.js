/* АРМАДА — журнал действий супера в режиме просмотра (фаза 5.4) */
(function (g) {
  async function armadaLogSuperPreviewAction(action, fields) {
    const act = String(action || '').trim();
    if (!act) return { ok: false, error: 'action_required' };
    const api = g.armadaRolePreviewApi;
    if (!api || typeof api.postJson !== 'function') return { ok: false, error: 'no_api' };
    const body = {
      action: act,
      spaceId: fields && fields.spaceId,
      orderId: fields && fields.orderId,
      detail: fields && fields.detail,
    };
    const res = await api.postJson('/platform/audit-log', body);
    return { ok: res.ok, status: res.status, data: res.data };
  }

  g.armadaLogSuperPreviewAction = armadaLogSuperPreviewAction;
})(typeof window !== 'undefined' ? window : globalThis);
