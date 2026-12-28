/* Web Share Target: файлы из шторки «Поделиться» (POST /a/share → кэш SW) отправляем в intake API. */
const ARMADA_SHARE_CACHE = 'armada-share-inbox-v1';
const ARMADA_SHARE_PREFIX = '/__armada_share__/';
let docIntakeShareBusy = false;

function docIntakeShareKeyUrl(key) {
  if (!key) return '';
  if (typeof key === 'string') return key;
  return String(key.url || '');
}

async function docIntakeShareProcess() {
  if (docIntakeShareBusy) return;
  if (typeof currentAdmin === 'undefined' || !currentAdmin) return;
  if (typeof caches === 'undefined' || typeof openAdminDocuments !== 'function') return;
  if (typeof docIntakeUpload !== 'function' || typeof docIntakeReadUpload !== 'function') return;
  docIntakeShareBusy = true;
  const errors = [];
  const items = [];
  try {
    const cache = await caches.open(ARMADA_SHARE_CACHE);
    const keys = (await cache.keys()).filter((key) => docIntakeShareKeyUrl(key).indexOf(ARMADA_SHARE_PREFIX) !== -1);
    if (!keys.length) return;
    openAdminDocuments();
    await new Promise((resolve) => setTimeout(resolve, 0));
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      let res;
      try { res = await cache.match(key); } catch (_) { res = null; }
      if (!res) continue;
      const blob = await res.blob();
      let name = 'document';
      try { name = decodeURIComponent(res.headers.get('X-File-Name') || 'document'); } catch (_) { /* имя не критично */ }
      const mime = blob.type || res.headers.get('Content-Type') || 'application/octet-stream';
      const file = new File([blob], name, { type: mime });
      docIntakeState.uploading = { name, index: i + 1, total: keys.length };
      if (typeof docIntakeRenderHome === 'function') docIntakeRenderHome();
      try {
        const upload = await docIntakeReadUpload(file);
        const data = await docIntakeUpload(upload);
        await cache.delete(key);
        if (data && data.item) items.push(data.item);
      } catch (err) {
        errors.push(`${name}: ${err && err.message ? err.message : 'не удалось отправить файл'}`);
      }
    }
  } catch (err) {
    errors.push(err && err.message ? err.message : 'не удалось принять файл из «Поделиться»');
  } finally {
    docIntakeShareBusy = false;
  }
  docIntakeState.uploading = null;
  if (typeof docIntakeRefresh === 'function') {
    try { await docIntakeRefresh(); } catch (_) { /* список покажем при следующем открытии */ }
  }
  if (errors.length) {
    docIntakeState.error = errors.join('; ');
    if (typeof docIntakeRenderHome === 'function') docIntakeRenderHome();
  }
  if (items.length && typeof docIntakeOpenDraft === 'function') docIntakeOpenDraft(items[items.length - 1]);
}

/* После логина (и авто-входа) забираем отложенный файл из «Поделиться». */
function docIntakeShareWrapRouteAdmin() {
  if (typeof window === 'undefined' || typeof window.routeAdminAfterLogin !== 'function') return false;
  const orig = window.routeAdminAfterLogin;
  if (orig.__docIntakeShareWrapped) return true;
  const wrapped = function (...args) {
    try { return orig.apply(this, args); }
    finally { try { docIntakeShareProcess(); } catch (err) { console.warn('docIntake share', err); } }
  };
  wrapped.__docIntakeShareWrapped = true;
  window.routeAdminAfterLogin = wrapped;
  return true;
}

if (typeof armadaLateWrap === 'function') armadaLateWrap(docIntakeShareWrapRouteAdmin);
else docIntakeShareWrapRouteAdmin();
window.addEventListener('load', () => {
  if (typeof currentAdmin !== 'undefined' && currentAdmin) {
    try { docIntakeShareProcess(); } catch (err) { console.warn('docIntake share', err); }
  }
});
