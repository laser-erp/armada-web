/* Функции из cabinets/shared/overload-warning.js (overloadEsc, overloadFmtTons, overloadOrderCargoTons, overloadVehicleCapacityTons …) — перенесено без изменений, фаза 7.4. Грузится ДО cabinets/shared/overload-warning.js. */

function overloadEsc(s) {
  return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** 3.3 → «3,3»; 5 → «5». */
function overloadFmtTons(n) {
  return String(Math.round(Number(n) * 1000) / 1000).replace('.', ',');
}

/** Вес груза заявки, т: как в подборе (reqPayloadTons / cargoWeightKg / позиции груза). null — неизвестен. */
function overloadOrderCargoTons(order) {
  if (!order) return null;
  const pod = typeof globalThis !== 'undefined' ? globalThis.armadaVehiclePodbor : null;
  if (pod && typeof pod.orderEffectivePayloadTons === 'function') {
    const t = pod.orderEffectivePayloadTons(order);
    return t > 0 ? t : null;
  }
  const t = +order.reqPayloadTons;
  return t > 0 ? t : null;
}

/** Грузоподъёмность, т: у машины (payloadTons — по СТС или введена). Машины нет в state (заказчик, водитель) — снимок заявки transportApp. null — неизвестна. */
function overloadVehicleCapacityTons(order, veh) {
  if (veh) {
    const own = +veh.payloadTons;
    return own > 0 ? own : null;
  }
  const snap = order && order.transportApp && +order.transportApp.vehiclePayloadTons;
  return snap > 0 ? snap : null;
}

/** 12.5 → «12,5». */
function overloadFmtPct(p) {
  return String(Math.round(Number(p) * 10) / 10).replace('.', ',');
}

/** Какая часть КоАП 12.21.1 (ред. 209-ФЗ) применима к собственнику при превышении допустимой массы на pct %. */
function overloadHeavyClause(pct) {
  if (pct > 50) return 'КоАП 12.21.1 ч.6 — 600 000 ₽ собственнику';
  if (pct > 20) return 'КоАП 12.21.1 ч.5 — 450 000 ₽ собственнику';
  if (pct > 10) return 'КоАП 12.21.1 ч.4 — 300 000 ₽ собственнику';
  return 'до 10 % включительно ч.2–3 ст.12.21.1 утратили силу, штрафа по ней нет';
}

/** Масса без нагрузки машины, т (СТС п. G); null — неизвестна. */
function overloadVehicleCurbTons(veh) {
  const kg = veh && +veh.stsCurbMassKg;
  return kg > 0 ? kg / 1000 : null;
}

/**
 * Уровни: 1 — «перегруз по СТС» (груз > грузоподъёмности, масса G + груз в пределах ПП № 2060, Прил.3 для числа осей);
 * 2 — «тяжеловесное» (G + груз > допустимой массы по ПП № 2060). Нет G или числа осей — уровень 2 определить нельзя → уровень 1 + hint.
 * Нагрузку на ось не считаем (нет распределения по осям) — не сделано.
 * @returns {{overloaded:boolean, level:1|2|null, cargoTons:number|null, capacityTons:number|null, curbTons:number|null, axles:number|null, maxMassTons:number|null, actualMassTons:number|null, hint:string, levelText:string, text:string}}
 */
function orderOverloadCheck(order, veh) {
  const cargoTons = overloadOrderCargoTons(order);
  const capacityTons = overloadVehicleCapacityTons(order, veh);
  const overloaded = cargoTons != null && capacityTons != null && cargoTons > capacityTons + 1e-9;
  const curbTons = overloadVehicleCurbTons(veh);
  const axles = veh && Number.isInteger(+veh.axles) && +veh.axles > 0 ? +veh.axles : null;
  const maxMassTons = axles != null ? (OVERLOAD_PP2060_MAX_MASS_BY_AXLES[axles] || (axles >= 5 ? OVERLOAD_PP2060_MAX_MASS_5PLUS : null)) : null;
  const known = curbTons != null && maxMassTons != null;
  const actualMassTons = known ? Math.round((curbTons + cargoTons) * 1000) / 1000 : null;
  // превышение допустимой массы по ПП 2060 до 10 % включительно — не запрет, а уровень 1 (решение Евгения 02.11); больше 10 % — уровень 2
  const heavy = overloaded && known && actualMassTons > maxMassTons + 1e-9;
  const pctRaw = heavy ? Math.round(((actualMassTons - maxMassTons) / maxMassTons * 100) * 1e6) / 1e6 : null;
  const within10 = heavy && pctRaw <= 10;
  const level = !overloaded ? null : (heavy && !within10 ? 2 : 1);
  let hint = '';
  let levelText = '';
  if (level === 1 && !known) {
    hint = OVERLOAD_HINT_HEAVY;
  }
  let exceedPct = null;
  let fineClause = '';
  if (heavy) {
    exceedPct = pctRaw;
    fineClause = overloadHeavyClause(exceedPct);
  }
  if (within10) {
    levelText = `Превышение допустимой массы на ${overloadFmtPct(exceedPct)} % — тяжеловесное ТС; штрафа по ст.12.21.1 нет (ч.2–3 утратили силу).`;
  } else if (level === 2) {
    levelText = `Тяжеловесное ТС: фактическая масса ${overloadFmtTons(actualMassTons)} т (без нагрузки ${overloadFmtTons(curbTons)} т + груз ${overloadFmtTons(cargoTons)} т) больше допустимой ${overloadFmtTons(maxMassTons)} т по ПП № 2060 (Прил.3) для ${axles} осей. Превышение допустимой массы на ${overloadFmtPct(exceedPct)} %: ${fineClause}.`;
  }
  const base = `Вес груза ${overloadFmtTons(cargoTons)} т больше грузоподъёмности машины ${overloadFmtTons(capacityTons)} т (по СТС: РММ − масса без нагрузки). Это перегруз: ПДД п.23.1, КоАП ст.12.21 ч.1.`;
  const text = !overloaded ? '' : level === 2
    ? `${base} Если превышены допустимая масса или нагрузка на ось по ПП № 2060, применяется ст.12.21.1. Штрафы указаны ниже.`
    : `${base} Штрафы указаны ниже.`;
  return { overloaded, level, cargoTons, capacityTons, curbTons, axles, maxMassTons, actualMassTons, exceedPct, fineClause, hint, levelText, text };
}

function overloadLinksHtml(links) {
  return (links || []).map((u) => `<a href="${overloadEsc(u)}" target="_blank" rel="noopener noreferrer">${overloadEsc(u)}</a>`).join('<br>');
}

/** Таблица штрафов (общий html). opts.level===1 — только применимое при перегрузе по СТС; иначе полная (тяжеловесное). */
function overloadFinesHtml(opts) {
  const td = 'style="border:1px solid var(--border,#ccc);padding:4px 6px;vertical-align:top"';
  const l1 = !!(opts && opts.level === 1);
  const list = l1 ? OVERLOAD_FINE_ROWS_L1 : OVERLOAD_FINE_ROWS;
  const rows = list.map((r) => `<tr><td ${td}>${overloadEsc(r.who)}</td><td ${td}>${overloadEsc(r.norm)}</td><td ${td}>${overloadEsc(r.fine)}</td><td ${td}>${overloadLinksHtml(r.links)}</td></tr>`).join('');
  const notes = l1 ? '' : OVERLOAD_NOTES.map((n) => `<li>${overloadEsc(n.text)}${n.links.length ? '<br>' + overloadLinksHtml(n.links) : ''}</li>`).join('');
  return `<div class="overload-fines" style="overflow-x:auto"><table style="border-collapse:collapse;font-size:.78rem;width:100%"><thead><tr><th ${td}>Участник</th><th ${td}>Норма</th><th ${td}>Штраф</th><th ${td}>Ссылка</th></tr></thead><tbody>${rows}</tbody></table>${notes ? `<ul class="meta" style="font-size:.78rem;padding-left:1.1rem">${notes}</ul>` : ''}</div>`;
}

/** Предупреждение (текст + таблица в раскрывающемся блоке) — для карточек заказчика и водителя. */
function overloadWarningHtml(info, opts) {
  if (!info || !info.overloaded) return '';
  const open = opts && opts.open ? ' open' : '';
  return `<div class="overload-warning" style="margin:6px 0;padding:8px 10px;border:1px solid var(--danger,#c62828);border-radius:8px"><p class="error" style="margin:0 0 6px">${overloadEsc(info.text)}</p>${info.levelText ? `<p class="error" style="margin:0 0 6px">${overloadEsc(info.levelText)}</p>` : ''}${info.hint ? `<p class="meta" style="margin:0 0 6px">${overloadEsc(info.hint)}</p>` : ''}<details${open}><summary>Штрафы и ссылки</summary>${overloadFinesHtml({ level: info.level })}</details></div>`;
}

/** Машина заявки из state (по vehicleId, затем по госномеру). */
function overloadVehicleOfOrder(order) {
  if (!order || typeof state === 'undefined' || !Array.isArray(state.vehicles)) return null;
  const id = String(order.vehicleId || order.carrierVehicleId || '').trim();
  if (id) {
    const byId = state.vehicles.find((v) => v && String(v.id) === id);
    if (byId) return byId;
  }
  const plate = String(order.vehiclePlate || '').replace(/\s/g, '').toLowerCase();
  if (!plate) return null;
  return state.vehicles.find((v) => v && String(v.plate || '').replace(/\s/g, '').toLowerCase() === plate) || null;
}

/** Блок предупреждения в заявке (заказчик, водитель): пусто, если вес или грузоподъёмность неизвестны или перегруза нет. */
function orderOverloadWarningHtml(order) {
  if (!order || order.cancelledAt || order.closedAt) return '';
  if (!String(order.vehiclePlate || '').trim()) return '';
  return overloadWarningHtml(orderOverloadCheck(order, overloadVehicleOfOrder(order))) + overloadAckNoteHtml(order);
}

/** Пометка: частник принял перегруз под свою ответственность (заказчик, логист). */
function overloadAckNoteHtml(order) {
  const ack = order && order.overloadAck;
  if (!ack || !ack.at) return '';
  const d = new Date(ack.at);
  const when = isNaN(d.getTime()) ? '' : ` (${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()})`;
  const who = ack.byName ? `, ${ack.byName}` : '';
  const txt = ack.partner ? `⚠ Перегруз по СТС — машина партнёра, назначено логистом${who}${when}`
    : ack.role === 'logist' ? `⚠ Перегруз по СТС — подтверждён логистом${who}${when}`
    : '⚠ Перегруз — принят водителем под свою ответственность' + when;
  return `<p class="meta overload-ack-note" style="margin:4px 0;font-weight:600">${overloadEsc(txt)}</p>`;
}

/** Настройка кабинета (space.overloadLogistMode): «Перегруз по СТС при назначении своих машин»: 'block' (по умолчанию) — запрещать; 'confirm' — разрешать с подтверждением логиста. */
function overloadLogistMode() {
  try {
    const sid = typeof currentAdmin !== 'undefined' && currentAdmin && currentAdmin.spaceId;
    const sp = sid && typeof findSpaceById === 'function' ? findSpaceById(sid) : null;
    return sp && sp.overloadLogistMode === 'confirm' ? 'confirm' : 'block';
  } catch (e) { return 'block'; }
}

/** Окно для логиста: текст, таблица штрафов, ссылки (закрывается кнопкой). opts.warn — не блокировка, а предупреждение (партнёр, уровень 1). */
function overloadShowModal(info, opts) {
  if (typeof document === 'undefined' || !info || !info.overloaded) return;
  let el = document.getElementById('overload-warning-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'overload-warning-overlay';
    el.className = 'armada-confirm-overlay';
    el.style.zIndex = '10000';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="armada-confirm-panel" role="alertdialog" aria-modal="true" style="max-width:760px;max-height:88vh;overflow:auto"><h3 class="armada-confirm-title">${opts && opts.warn ? 'Внимание: перегруз по СТС (машина партнёра назначена)' : info.level === 2 ? 'Назначение заблокировано: тяжеловесное ТС' : 'Назначение заблокировано: перегруз'}</h3>${overloadWarningHtml(info, { open: true })}<div class="armada-confirm-actions"><button type="button" class="primary" id="overload-warning-ok">Понятно</button></div></div>`;
  el.hidden = false;
  const close = () => { el.hidden = true; };
  const ok = document.getElementById('overload-warning-ok');
  if (ok) ok.onclick = close;
  el.onclick = (e) => { if (e.target === el) close(); };
}

/**
 * Ручное назначение своей машины логистом: перегруз → не назначаем. null — можно; иначе результат {ok:false,…} для вызывающего.
 * Уровень 1 при настройке кабинета «разрешать с подтверждением»: окно с галочкой (как у частника); после согласия вызывается opts.retry(ack).
 * Уровень 2 (тяжеловесное) — запрет всегда. opts.ack — подтверждение уже получено.
 */
function overloadAssignGuard(order, veh, opts) {
  const info = orderOverloadCheck(order, veh);
  if (!info.overloaded) return null;
  if (info.level === 1 && overloadLogistMode() === 'confirm') {
    if (opts && opts.ack) return null;
    if (opts && typeof opts.retry === 'function') {
      overloadOwnerAckModal(info).then((accepted) => {
        if (accepted) opts.retry(overloadBuildAck(info, overloadCurrentAdminWho(), { role: 'logist' }));
      });
      return { ok: false, message: info.text, overload: info, overloadShown: true, overloadPending: true };
    }
  }
  overloadShowModal(info);
  return { ok: false, message: info.text, overload: info, overloadShown: true };
}
