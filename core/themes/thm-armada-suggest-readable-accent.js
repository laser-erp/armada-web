/* Функции из themes.js (armadaSuggestReadableAccent, armadaColorsFromLogo, armadaCompressImageFile) — перенесено без изменений, фаза 7.4. Грузится ДО themes.js. */

function armadaSuggestReadableAccent(accent, surface) {
  var surf = surface || '#FFFFFF';
  var h = String(accent || '#E01F26').trim();
  if (!/^#[0-9A-F]{6}$/i.test(h)) h = '#E01F26';
  if (contrast(h, surf) >= 4.5) return h;
  var palette = ['#E01F26', '#157A4A', '#2F6FED', '#B4532A', '#0E9AAE', '#17181B', '#7C5CFF'];
  var best = null;
  var bestC = 0;
  palette.forEach(function (cand) {
    var c = contrast(cand, surf);
    if (c >= 4.5 && c > bestC) {
      best = cand;
      bestC = c;
    }
  });
  if (best) return best;
  var darkSurf = thLum(surf) > 0.55;
  for (var i = 0; i < 24; i++) {
    h = darkSurf ? mixHex(h, '#17181B', 0.1) : mixHex(h, '#FFFFFF', 0.12);
    if (contrast(h, surf) >= 4.5) return h;
  }
  return h;
}

function armadaColorsFromLogo(dataUrl, limit) {
  return new Promise(function (resolve) {
    if (!dataUrl) {
      resolve([]);
      return;
    }
    var img = new Image();
    img.onload = function () {
      try {
        var canvas = document.createElement('canvas');
        var w = 48;
        var h = 48;
        canvas.width = w;
        canvas.height = h;
        var ctx2 = canvas.getContext('2d');
        ctx2.drawImage(img, 0, 0, w, h);
        var data = ctx2.getImageData(0, 0, w, h).data;
        var freq = Object.create(null);
        for (var i = 0; i < data.length; i += 16) {
          var a = data[i + 3];
          if (a < 128) continue;
          var r = data[i];
          var g = data[i + 1];
          var b = data[i + 2];
          // фон и серые пиксели (чёрный, белый) — не фирменный цвет
          var mx = Math.max(r, g, b);
          var mn = Math.min(r, g, b);
          if (mx - mn < 40 && (mx < 60 || mn > 200)) continue;
          var key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
          freq[key] = (freq[key] || 0) + 1;
        }
        var keys = Object.keys(freq).sort(function (a, b) {
          return freq[b] - freq[a];
        });
        var out = [];
        keys.forEach(function (k) {
          if (out.length >= (limit || 5)) return;
          var r = ((k >> 8) & 15) << 4;
          var g = ((k >> 4) & 15) << 4;
          var b = (k & 15) << 4;
          var hex =
            '#' +
            [r, g, b]
              .map(function (x) {
                return ('0' + x.toString(16)).slice(-2);
              })
              .join('')
              .toUpperCase();
          if (out.indexOf(hex) < 0) out.push(hex);
        });
        resolve(out);
      } catch (e) {
        resolve([]);
      }
    };
    img.onerror = function () {
      resolve([]);
    };
    img.src = dataUrl;
  });
}

function armadaCompressImageFile(file, maxBytes) {
  maxBytes = maxBytes || 200 * 1024;
  return new Promise(function (resolve, reject) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) {
      reject(new Error('not_image'));
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxSide = 512;
        var minSide = 128;
        var w = img.width;
        var h = img.height;
        var longest = Math.max(w, h) || 1;
        var scale = longest < minSide ? minSide / longest : Math.min(1, maxSide / longest);
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx2 = canvas.getContext('2d');
        ctx2.drawImage(img, 0, 0, w, h);
        // PNG сохраняет прозрачный фон; JPEG без подложки делает его чёрным
        var png = canvas.toDataURL('image/png');
        if (armadaThemeLogoBytes(png) <= maxBytes) {
          resolve(png);
          return;
        }
        ctx2.globalCompositeOperation = 'destination-over';
        ctx2.fillStyle = '#FFFFFF';
        ctx2.fillRect(0, 0, w, h);
        ctx2.globalCompositeOperation = 'source-over';
        var q = 0.92;
        var dataUrl = canvas.toDataURL('image/jpeg', q);
        while (armadaThemeLogoBytes(dataUrl) > maxBytes && q > 0.35) {
          q -= 0.08;
          dataUrl = canvas.toDataURL('image/jpeg', q);
        }
        if (armadaThemeLogoBytes(dataUrl) > maxBytes) {
          reject(new Error('too_large'));
          return;
        }
        resolve(dataUrl);
      };
      img.onerror = function () {
        reject(new Error('decode'));
      };
      img.src = reader.result;
    };
    reader.onerror = function () {
      reject(new Error('read'));
    };
    reader.readAsDataURL(file);
  });
}
