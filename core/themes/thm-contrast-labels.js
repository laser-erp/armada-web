/* Функции тем (armadaContrastLabel, armadaButtonContrastLabel, mixHex) — перенесено без изменений (разделение >200 строк). */
function armadaContrastLabel(accent, surface) {
  var surf = surface || '#FFFFFF';
  var c = contrast(accent, surf);
  if (c >= 4.5) return { ok: true, text: 'читается' };
  if (c >= 3) return { ok: false, text: 'слабовато' };
  return { ok: false, text: 'плохо читается' };
}

/** Контраст текста на акцентной кнопке (как armadaOnColor в UI). */
function armadaButtonContrastLabel(accent) {
  var acc = String(accent || '#E01F26').trim();
  if (!/^#[0-9A-F]{6}$/i.test(acc)) acc = '#E01F26';
  var on = onColor(acc);
  var cOn = contrast(on, acc);
  if (cOn >= 4.5) return { ok: true, text: 'читается', onColor: on };
  var cW = contrast('#FFFFFF', acc);
  var cD = contrast('#17181B', acc);
  if (cW >= 4.5 || cD >= 4.5) {
    return { ok: true, text: 'читается', onColor: cW >= cD ? '#FFFFFF' : '#17181B' };
  }
  if (Math.max(cW, cD) >= 3) return { ok: false, text: 'слабовато', onColor: on };
  return { ok: false, text: 'плохо читается', onColor: on };
}

function mixHex(a, b, t) {
  var pa = parseInt(String(a || '#000000').replace('#', ''), 16);
  var pb = parseInt(String(b || '#ffffff').replace('#', ''), 16);
  var ar = (pa >> 16) & 255;
  var ag = (pa >> 8) & 255;
  var ab = pa & 255;
  var br = (pb >> 16) & 255;
  var bg = (pb >> 8) & 255;
  var bb = pb & 255;
  var u = Math.max(0, Math.min(1, Number(t) || 0));
  var r = Math.round(ar + (br - ar) * u);
  var g = Math.round(ag + (bg - ag) * u);
  var bl = Math.round(ab + (bb - ab) * u);
  return (
    '#' +
    [r, g, bl]
      .map(function (x) {
        return ('0' + x.toString(16)).slice(-2);
      })
      .join('')
      .toUpperCase()
  );
}
