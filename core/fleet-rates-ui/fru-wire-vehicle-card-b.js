/* Вторая половина core/fleet-rates-ui/fru-wire-vehicle-card.js (пачка 37) — функции перенесены без изменений. Грузится сразу ПОСЛЕ fru-wire-vehicle-card.js. */

async function loadTariffRulesCatalog() {
  if (typeof fetchArmadaApi !== 'function' || typeof armadaApiJsonHeaders !== 'function') return [];
  if (typeof ensureArmadaApiToken === 'function') {
    try {
      await ensureArmadaApiToken({ pin: 'sync', meta: { role: 'sync' } });
    } catch (_) {}
  }
  const res = await fetchArmadaApi('/catalogs?type=tariffRules', { headers: armadaApiJsonHeaders() }, 60000);
  if (!res.ok) return [];
  const json = await res.json();
  const rows = Array.isArray(json.data) ? json.data : [];
  FR.setCatalogTariffRules(rows);
  return rows;
}

function catalogTariffRulesPanelHtml(rows) {
  const list = (rows || [])
    .map((rec) => {
      const d = rec.data || {};
      const vt = d.vehicleType || rec.group || '';
      const L = d.lengthM || {};
      const P = d.payloadTons || {};
      const city = (d.rates && d.rates.city) || {};
      return `<details class="fin-rule-row" style="margin:8px 0;border:1px solid var(--border,#ddd);border-radius:8px;padding:8px">
          <summary style="cursor:pointer;font-weight:600"><span class="chip">общее правило</span> ${fruEsc(rec.name || rec.code)}</summary>
          <p class="hint">Тип ${fruEsc(vt)} · длина ${fruEsc(L.min)}–${fruEsc(L.max)} м · до ${fruEsc(P.max)} т · город ${fruEsc(city.hourlyRate)} ₽/ч</p>
          <button type="button" class="secondary co-cat-rule-edit" data-rule-id="${fruEsc(rec.id)}" style="width:auto">Редактировать ₽/ч</button>
        </details>`;
    })
    .join('');
  return list || '<p class="hint">Правил пока нет.</p>';
}
