/* Клиент приёма документов: загрузка, список, файл, черновик, расход. */
function docIntakeSpaceId() {
  try {
    if (typeof adminDocsSpaceId === 'function') {
      const s = adminDocsSpaceId();
      if (s) return String(s);
    }
  } catch (_) {}
  try {
    if (typeof isSuperAdmin === 'function' && isSuperAdmin()
      && typeof adminDocsFirmFilter !== 'undefined' && adminDocsFirmFilter && adminDocsFirmFilter !== 'all') {
      return String(adminDocsFirmFilter);
    }
  } catch (_) {}
  try {
    if (typeof currentSpaceId === 'function') {
      const s = currentSpaceId();
      if (s) return String(s);
    }
  } catch (_) {}
  try {
    if (typeof state !== 'undefined' && state && state.currentAdmin && state.currentAdmin.spaceId) {
      return String(state.currentAdmin.spaceId);
    }
  } catch (_) {}
  return '';
}

function docIntakeHeaders() {
  if (typeof armadaApiJsonHeaders === 'function') return armadaApiJsonHeaders();
  return { Accept: 'application/json', 'Content-Type': 'application/json' };
}

function docIntakeGetHeaders(accept) {
  const h = docIntakeHeaders();
  const out = { Accept: accept || 'application/json' };
  if (h.Authorization) out.Authorization = h.Authorization;
  return out;
}

function docIntakeDateRu(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

function docIntakeDateIso(value) {
  const s = String(value || '').trim();
  const ru = /^(\d{1,2})[./](\d{1,2})[./](20\d{2})$/.exec(s);
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  const y = ru ? Number(ru[3]) : iso ? Number(iso[1]) : 0;
  const m = ru ? Number(ru[2]) : iso ? Number(iso[2]) : 0;
  const d = ru ? Number(ru[1]) : iso ? Number(iso[3]) : 0;
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

async function docIntakeJson(path, init, timeoutMs) {
  if (typeof fetchArmadaApi !== 'function') throw new Error('API не настроен');
  const res = await fetchArmadaApi(path, init, timeoutMs || 60000);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.error || ('HTTP ' + res.status));
  return data;
}

async function docIntakeList(spaceOverride) {
  const spaceId = spaceOverride != null ? String(spaceOverride || '') : docIntakeSpaceId();
  if (!spaceId) throw new Error('Не выбран кабинет');
  return docIntakeJson(`/doc-intake?spaceId=${encodeURIComponent(spaceId)}&limit=50`, { headers: docIntakeGetHeaders() }, 30000);
}

async function docIntakeUpload(payload) {
  const spaceId = docIntakeSpaceId();
  if (!spaceId) throw new Error('Не выбран кабинет');
  return docIntakeJson('/doc-intake', {
    method: 'POST',
    headers: docIntakeHeaders(),
    body: JSON.stringify({ spaceId, fileName: payload.fileName, mime: payload.mime, dataUrl: payload.dataUrl }),
  }, 180000);
}

async function docIntakePatch(id, patch) {
  const spaceId = docIntakeSpaceId();
  return docIntakeJson(`/doc-intake/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: docIntakeHeaders(),
    body: JSON.stringify({ spaceId, ...patch }),
  }, 30000);
}

async function docIntakeRecognize(id) {
  const spaceId = docIntakeSpaceId();
  return docIntakeJson(`/doc-intake/${encodeURIComponent(id)}/recognize`, {
    method: 'POST',
    headers: docIntakeHeaders(),
    body: JSON.stringify({ spaceId }),
  }, 180000);
}

async function docIntakeCreateExpense(id, payload) {
  const spaceId = docIntakeSpaceId();
  return docIntakeJson(`/doc-intake/${encodeURIComponent(id)}/expense`, {
    method: 'POST',
    headers: docIntakeHeaders(),
    body: JSON.stringify({ spaceId, ...payload }),
  }, 60000);
}

async function docIntakeFileBlob(item) {
  const spaceId = docIntakeSpaceId();
  if (typeof fetchArmadaApi !== 'function') throw new Error('API не настроен');
  const res = await fetchArmadaApi(`/doc-intake/${encodeURIComponent(item.id)}/file?spaceId=${encodeURIComponent(spaceId)}`, {
    headers: docIntakeGetHeaders('*/*'),
  }, 60000);
  if (!res.ok) throw new Error('Файл не найден');
  return res.blob();
}

function docIntakeReadAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

async function docIntakeReadUpload(file) {
  const name = String(file && file.name || 'document').slice(0, 200);
  const stype = String(file && file.type || '').toLowerCase();
  if (stype.startsWith('image/')) {
    if (typeof compressDocPhotoFile === 'function') {
      const compressed = await compressDocPhotoFile(file, 600);
      if (compressed) return { fileName: name, mime: 'image/jpeg', dataUrl: compressed };
    }
    if (file.size > 6 * 1024 * 1024) throw new Error('Фото больше 6 МБ — сделайте кадр ближе или обрежьте');
    const dataUrl = await docIntakeReadAsDataUrl(file);
    return { fileName: name, mime: stype || 'image/jpeg', dataUrl };
  }
  if (file.size > 6 * 1024 * 1024) throw new Error('Файл больше 6 МБ — сожмите или загрузите меньший файл');
  const dataUrl = await docIntakeReadAsDataUrl(file);
  return { fileName: name, mime: stype || 'application/octet-stream', dataUrl };
}

async function docIntakeDelete(id) {
  const spaceId = docIntakeSpaceId();
  return docIntakeJson(`/doc-intake/${encodeURIComponent(id)}?spaceId=${encodeURIComponent(spaceId)}`, {
    method: 'DELETE',
    headers: docIntakeGetHeaders(),
  }, 30000);
}
