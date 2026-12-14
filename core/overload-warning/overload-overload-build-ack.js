/* Функции из cabinets/shared/overload-warning.js (overloadBuildAck, overloadCurrentAdminWho, overloadPartnerGuard, overloadOwnerAckModal …) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/shared/overload-warning.js. */

/** Запись для заказа: кто, когда, вес груза и грузоподъёмность. */
function overloadBuildAck(info, who, extra) {
  return Object.assign({
    by: (who && (who.id || who.name)) || '',
    byName: (who && who.name) || '',
    at: new Date().toISOString(),
    cargoTons: info.cargoTons,
    payloadTons: info.capacityTons,
    level: 1,
    pct: info.exceedPct != null ? Math.round(info.exceedPct * 10) / 10 : null,
    role: 'owner_driver',
  }, extra || {});
}

function overloadCurrentAdminWho() {
  const a = typeof currentAdmin !== 'undefined' ? currentAdmin : null;
  return a ? { id: a.id, name: a.name || a.phone || '' } : { id: '', name: '' };
}

/** Партнёр (машина другой фирмы): уровень 1 — не блокируем, предупреждение логисту и overloadAck {partner:true}; уровень 2 — запрет. null — перегруза нет. */
function overloadPartnerGuard(order, veh) {
  const info = orderOverloadCheck(order, veh);
  if (!info.overloaded) return null;
  if (info.level === 2) {
    overloadShowModal(info);
    return { ok: false, message: info.text, overload: info, overloadShown: true };
  }
  overloadShowModal(info, { warn: true });
  return { ok: true, overloadAck: overloadBuildAck(info, overloadCurrentAdminWho(), { role: 'logist', partner: true }) };
}

/** Окно частника (перегруз по СТС, уровень 1): текст, применимые штрафы, галочка. Promise<boolean>: true — взять под ответственность. */
function overloadOwnerAckModal(info) {
  if (typeof document === 'undefined' || !info || !info.overloaded) return Promise.resolve(false);
  let el = document.getElementById('overload-owner-ack-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'overload-owner-ack-overlay';
    el.className = 'armada-confirm-overlay';
    el.style.zIndex = '10000';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="armada-confirm-panel" role="alertdialog" aria-modal="true" style="max-width:760px;max-height:88vh;overflow:auto"><h3 class="armada-confirm-title">Перегруз: взять заказ под свою ответственность?</h3><p class="error" style="margin:0 0 6px">${overloadEsc(info.text)}</p>${info.levelText ? `<p class="error" style="margin:0 0 6px">${overloadEsc(info.levelText)}</p>` : ''}${info.hint ? `<p class="meta" style="margin:0 0 6px">${overloadEsc(info.hint)}</p>` : ''}<ul class="meta" style="padding-left:1.1rem"><li>Попросите заказчика уменьшить вес.</li><li>Разделите груз на 2 рейса.</li></ul><details open><summary>Штрафы и ссылки</summary>${overloadFinesHtml({ level: 1 })}</details><label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0"><input type="checkbox" id="overload-owner-ack-check" /><span>${overloadEsc(OVERLOAD_ACK_LABEL)}</span></label><div class="armada-confirm-actions"><button type="button" class="secondary" id="overload-owner-ack-cancel">Отмена</button><button type="button" class="primary" id="overload-owner-ack-ok" disabled>Взять под свою ответственность</button></div></div>`;
  el.hidden = false;
  return new Promise((resolve) => {
    const chk = document.getElementById('overload-owner-ack-check');
    const ok = document.getElementById('overload-owner-ack-ok');
    const cancel = document.getElementById('overload-owner-ack-cancel');
    const done = (v) => { el.hidden = true; el.onclick = null; resolve(v); };
    if (chk) chk.onchange = () => { if (ok) ok.disabled = !chk.checked; };
    if (ok) ok.onclick = () => { if (chk && chk.checked) done(true); };
    if (cancel) cancel.onclick = () => done(false);
    el.onclick = (e) => { if (e.target === el) done(false); };
  });
}

/** Частник берёт заказ: без перегруза → {ok:true}; уровень 1 — окно, при согласии {ok:true, overloadAck}; уровень 2 (тяжеловесное) — запрет, окно блокировки. */
async function overloadOwnerClaimGuard(order, veh, who) {
  const info = orderOverloadCheck(order, veh);
  if (!info.overloaded) return { ok: true };
  if (info.level === 2) { // тяжеловесное — запрет для всех
    overloadShowModal(info);
    return { ok: false, overload: info, overloadShown: true };
  }
  const accepted = await overloadOwnerAckModal(info);
  if (!accepted) return { ok: false };
  return { ok: true, overloadAck: overloadBuildAck(info, who) };
}
