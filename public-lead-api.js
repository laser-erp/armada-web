/* Публичные лиды (пилот, портал) — POST /public/leads без sync JWT */
(function (global) {
  function apiBase() {
    try {
      if (global.ARMADA_API_BASE) return String(global.ARMADA_API_BASE).replace(/\/$/, '');
    } catch (_e) {}
    var host = (global.location && global.location.hostname) || '';
    if (
      host.indexOf('staging.') === 0 ||
      host === 'app.armada.sx' ||
      host === 'localhost' ||
      host === '127.0.0.1'
    ) {
      return (global.location.origin || '') + '/armada-api';
    }
    return (global.location && global.location.origin ? global.location.origin : '') + '/armada-api';
  }

  function userMessage(data, status) {
    if (status === 429) return 'Слишком много запросов — попробуйте через час';
    var code = data && data.error;
    if (code === 'spam_rejected') return 'Не удалось отправить';
    if (data && data.message) return String(data.message);
    if (code === 'invalid_lead') return 'Заполните обязательные поля';
    return 'Не удалось сохранить на сервер';
  }

  /**
   * @param {object} lead — поля как для normalizeCustomerPortalLead
   * @param {{ honeypot?: string }} opts
   * @returns {Promise<{ok:boolean, id?:string, duplicate?:boolean, error?:string}>}
   */
  async function submitPublicCustomerLead(lead, opts) {
    opts = opts || {};
    var base = apiBase();
    if (!base) return { ok: false, error: 'API недоступен' };
    try {
      var res = await fetch(base + '/public/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ lead: lead, honeypot: opts.honeypot || '' }),
      });
      var data = await res.json().catch(function () {
        return {};
      });
      if (!res.ok || !data.ok) {
        return { ok: false, error: userMessage(data, res.status) };
      }
      return { ok: true, id: data.id, duplicate: !!data.duplicate };
    } catch (err) {
      console.warn('public lead submit', err);
      return { ok: false, error: 'Нет связи с сервером — заявка не сохранена' };
    }
  }

  global.submitPublicCustomerLead = submitPublicCustomerLead;
})(typeof window !== 'undefined' ? window : globalThis);
