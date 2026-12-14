/* АРМАДА — API просмотра роли супера (фаза 5.2) */
(function (g) {
  const SUPER_JWT_KEY = 'armada_role_preview_super_jwt';

  function apiBase() {
    return typeof API_BASE === 'string' ? API_BASE : '';
  }

  function authHeaders() {
    const h = { 'Content-Type': 'application/json' };
    const t = typeof armadaApiRoleToken === 'function' ? armadaApiRoleToken() : '';
    if (t) h.Authorization = 'Bearer ' + t;
    return h;
  }

  async function postJson(path, body) {
    const base = apiBase();
    if (!base) return { ok: false, status: 0, data: {} };
    const res = await fetch(base + path, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(function () {
      return {};
    });
    return { ok: res.ok, status: res.status, data };
  }

  function rememberSuperJwt() {
    try {
      const t = typeof armadaApiRoleToken === 'function' ? armadaApiRoleToken() : '';
      if (t) sessionStorage.setItem(SUPER_JWT_KEY, t);
    } catch (_) {}
  }

  function restoreSuperJwt() {
    try {
      return sessionStorage.getItem(SUPER_JWT_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function clearSuperJwt() {
    try {
      sessionStorage.removeItem(SUPER_JWT_KEY);
    } catch (_) {}
  }

  async function impersonateRoleView(spaceId, staffRole) {
    return postJson('/auth/impersonate-role', { spaceId, staffRole: staffRole || 'logist' });
  }

  async function impersonateExit() {
    return postJson('/auth/impersonate-exit', {});
  }

  g.armadaRolePreviewApi = {
    SUPER_JWT_KEY,
    rememberSuperJwt,
    restoreSuperJwt,
    clearSuperJwt,
    impersonateRoleView,
    impersonateExit,
    postJson,
  };
})(typeof window !== 'undefined' ? window : globalThis);
